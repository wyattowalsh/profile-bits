"""Offline release archive and atomic promotion tests."""

import importlib.util
import json
import os
import re
import shutil
import subprocess
import tarfile
import tempfile
import unittest
import zipfile
from datetime import UTC, datetime, timedelta
from io import BytesIO
from pathlib import Path
from unittest.mock import patch

SCRIPTS = Path(__file__).resolve().parent
RELEASE = "refs/heads/release/v1"
TAG = "refs/tags/v1"
REPOSITORY = "fixture/profile-bits"
SPEC = importlib.util.spec_from_file_location(
    "release_artifact", SCRIPTS / "release-artifact.py"
)
artifact = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(artifact)


class WorkflowPolicyTests(unittest.TestCase):
    def test_release_requires_every_unconditional_ci_job(self):
        content = (SCRIPTS.parent / artifact.CI).read_text()
        jobs = re.split(r"^  ([\w-]+):\n", content.split("\njobs:\n", 1)[1], flags=re.M)
        required = set()
        for job_id, body in zip(jobs[1::2], jobs[2::2], strict=True):
            name = re.search(r"^    name: ([^\n]+)", body, re.M)
            condition = re.search(r"^    if: ([^\n]+)", body, re.M)
            if condition:
                self.assertIn("github.event_name == 'workflow_dispatch'", condition[1])
                continue
            required.add(name[1] if name else job_id)
        self.assertIn("offline consumer smoke", required)
        self.assertEqual(required, artifact.CI_JOBS)

    def test_external_workflow_actions_are_pinned_to_commits(self):
        for name in ("ci", "check-dist", "release", "secrets"):
            path = SCRIPTS.parent / ".github" / "workflows" / f"{name}.yml"
            for action in re.findall(r"^\s*uses:\s+([^\s#]+)", path.read_text(), re.M):
                if not action.startswith("./"):
                    self.assertRegex(action, r"@[a-f\d]{40}$")


class ReleaseTests(unittest.TestCase):
    def setUp(self):
        workspace = tempfile.TemporaryDirectory(prefix="profile-bits-release-test-")
        self.addCleanup(workspace.cleanup)
        self.work = Path(workspace.name)
        self.repo = self.work / "source"
        self.repo.mkdir()
        self.env = {
            **os.environ,
            "GIT_CONFIG_NOSYSTEM": "1",
            "GIT_CONFIG_GLOBAL": "/dev/null",
        }
        self.git("init", "-b", "main")
        self.git("config", "user.name", "Release Fixture")
        self.git("config", "user.email", "release@example.invalid")
        (self.repo / "action").mkdir()
        for path in artifact.ROOT_FILES.values():
            (self.repo / path).write_bytes(f"{path}\n".encode())
        self.git("add", "action.yml", "LICENSE", "action/README.md")
        self.git("commit", "-m", "Fixture main")
        self.source = self.git("rev-parse", "HEAD").stdout.strip()
        self.origin = self.work / "origin.git"
        self.git("init", "--bare", str(self.origin))
        self.git("remote", "add", "origin", str(self.origin))
        self.git("push", "origin", "HEAD:refs/heads/main")

    def command(self, *args, check=True):
        return subprocess.run(
            args,
            cwd=self.repo,
            env=self.env,
            check=check,
            capture_output=True,
            text=True,
        )

    def git(self, *args, **options):
        return self.command("git", *args, **options)

    def publisher(self, *args, **options):
        return self.command(
            "bash", str(self.repo / "scripts/publish-action-tree.sh"), *args, **options
        )

    def promote(self, command, *args, **options):
        return self.command(
            "bash",
            str(SCRIPTS / "promote-action-tree.sh"),
            command,
            self.source,
            *args,
            **options,
        )

    def orphan(self, label):
        tree = self.git("rev-parse", "HEAD^{tree}").stdout.strip()
        return self.git("commit-tree", tree, "-m", label).stdout.strip()

    def ref(self, ref):
        return self.git(
            f"--git-dir={self.origin}", "rev-parse", "--verify", ref, check=False
        ).stdout.strip()

    def ref_pair(self):
        return self.ref(RELEASE), self.ref(TAG)

    def test_stages_then_assembles_parentless_tree_with_raw_bytes_and_mode(self):
        (self.repo / "scripts").mkdir()
        shutil.copyfile(
            SCRIPTS / "publish-action-tree.sh",
            self.repo / "scripts/publish-action-tree.sh",
        )
        dist = self.repo / "dist"
        dist.mkdir()
        executable = dist / "index.js"
        executable.write_bytes(b"raw bytes\r\n")
        executable.chmod(0o755)
        self.git("config", "core.filemode", "false")
        self.git("config", "core.autocrlf", "true")
        staged = self.work / "staged"

        self.publisher("--stage-tree", str(staged))
        orphan = self.publisher("--commit-tree", str(staged)).stdout.strip()

        self.assertEqual(
            self.git("rev-list", "--parents", "-1", orphan).stdout.strip(), orphan
        )
        self.assertEqual(
            self.git("ls-tree", "--name-only", orphan).stdout.split(),
            ["LICENSE", "README.md", "action.yml", "dist"],
        )
        self.assertTrue(
            self.git("ls-tree", orphan, "dist/index.js").stdout.startswith(
                "100755 blob "
            )
        )
        blob = subprocess.check_output(
            ["git", "cat-file", "blob", f"{orphan}:dist/index.js"],
            cwd=self.repo,
            env=self.env,
        )
        self.assertEqual(blob, b"raw bytes\r\n")
        self.assertEqual(self.git("rev-parse", "HEAD").stdout.strip(), self.source)
        self.assertNotEqual(
            self.git("show-ref", "--verify", RELEASE, check=False).returncode, 0
        )

    def test_atomically_creates_and_replaces_both_refs(self):
        first, second = self.orphan("first"), self.orphan("second")
        self.assertEqual(
            self.promote("snapshot").stdout, "release_branch=\nrelease_tag=\n"
        )
        self.promote("promote", first, "", "")
        self.assertEqual(self.ref_pair(), (first, first))
        self.promote("promote", second, first, first)
        self.assertEqual(self.ref_pair(), (second, second))
        self.assertEqual(self.ref("refs/heads/main"), self.source)

    def test_stale_pair_is_rejected(self):
        first, second = self.orphan("first"), self.orphan("second")
        self.promote("promote", first, "", "")
        result = self.promote("promote", second, "", "", check=False)
        self.assertIn("changed after verification", result.stderr)
        self.assertEqual(self.ref_pair(), (first, first))

    def test_split_pair_is_rejected(self):
        first, second = self.orphan("first"), self.orphan("second")
        self.git("push", "origin", f"{first}:{RELEASE}", f"{second}:{TAG}")
        result = self.promote("promote", second, first, second, check=False)
        self.assertIn("are split", result.stderr)
        self.assertEqual(self.ref_pair(), (first, second))

    def test_rejected_tag_leaves_both_refs_unmodified(self):
        first, second = self.orphan("first"), self.orphan("second")
        self.promote("promote", first, "", "")
        hook = self.origin / "hooks/update"
        hook.write_text('#!/bin/sh\n[ "$1" != refs/tags/v1 ]\n')
        hook.chmod(0o755)
        result = self.promote("promote", second, first, first, check=False)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("hook declined", result.stderr)
        self.assertEqual(self.ref_pair(), (first, first))

    def test_remote_without_atomic_support_leaves_both_refs_unmodified(self):
        self.git(
            f"--git-dir={self.origin}", "config", "receive.advertiseAtomic", "false"
        )
        result = self.promote("promote", self.orphan("new orphan"), "", "", check=False)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("does not support --atomic", result.stderr)
        self.assertEqual(self.ref_pair(), ("", ""))

    def test_main_drift_and_main_candidate_are_rejected(self):
        orphan = self.orphan("first")
        result = self.promote("promote", self.source, "", "", check=False)
        self.assertIn("at main SHA", result.stderr)
        self.git("commit", "--allow-empty", "-m", "Advance fixture main")
        child = self.git("rev-parse", "HEAD").stdout.strip()
        result = self.promote("promote", child, "", "", check=False)
        self.assertIn("must have no parent", result.stderr)
        self.git("push", "origin", "HEAD:refs/heads/main")
        result = self.promote("promote", orphan, "", "", check=False)
        self.assertIn("main differs", result.stderr)
        self.assertEqual(self.ref_pair(), ("", ""))

    def release_tar(self, extra=None):
        output = BytesIO()
        with tarfile.open(
            fileobj=output, mode="w", format=tarfile.USTAR_FORMAT
        ) as archive:
            for path, source_name in artifact.ROOT_FILES.items():
                archive.add(self.repo / source_name, arcname=path)
            directory = tarfile.TarInfo("dist")
            directory.type = tarfile.DIRTYPE
            archive.addfile(directory)
            index = tarfile.TarInfo("dist/index.js")
            index.mode = 0o755
            index.size = 3
            archive.addfile(index, BytesIO(b"js\n"))
            if extra:
                archive.addfile(extra, BytesIO(b"x") if extra.size else None)
        return output.getvalue()

    def unpack(self, data):
        previous = Path.cwd()
        try:
            os.chdir(self.repo)
            return artifact.unpack_tree(data, self.source, self.work / "unpacked")
        finally:
            os.chdir(previous)

    def test_unpacks_exact_source_with_stable_content_manifest(self):
        manifest, dist_bytes = self.unpack(self.release_tar())
        self.assertEqual(dist_bytes, 3)
        self.assertEqual(
            [entry["path"] for entry in manifest],
            ["LICENSE", "README.md", "action.yml", "dist/index.js"],
        )
        self.assertEqual(
            manifest[-1],
            {
                "path": "dist/index.js",
                "mode": "100755",
                "bytes": 3,
                "sha256": artifact.sha256(b"js\n"),
            },
        )
        self.assertEqual(
            (self.work / "unpacked/dist/index.js").stat().st_mode & 0o777, 0o755
        )

    def test_rejects_unsafe_and_duplicate_tar_entries(self):
        path_or_link = [
            tarfile.TarInfo("../unexpected"),
            tarfile.TarInfo("dist/index.js"),
            tarfile.TarInfo("/unexpected"),
            tarfile.TarInfo("dist/health"),
        ]
        path_or_link[-1].type = tarfile.SYMTYPE
        path_or_link[-1].linkname = "../action.yml"
        for info in path_or_link:
            with self.subTest(info=info.name):
                with self.assertRaises(ValueError):
                    self.unpack(self.release_tar(info))
                self.assertFalse((self.work / "unpacked").exists())
        with self.assertRaisesRegex(ValueError, "end marker"):
            self.unpack(self.release_tar() + self.release_tar())
        self.assertFalse((self.work / "unpacked").exists())

    def release_zip(self, provenance_changes=None, extra_entry=False):
        archive = self.release_tar()
        provenance = {
            "version": 1,
            "repository": REPOSITORY,
            "workflow": artifact.CHECK_DIST,
            "job": "check-dist",
            "source_sha": self.source,
            "run_id": "14",
            "run_attempt": "2",
            "archive_sha256": artifact.sha256(archive),
        }
        provenance.update(provenance_changes or {})
        output = BytesIO()
        with zipfile.ZipFile(output, "w") as zipped:
            zipped.writestr("release.tar", archive)
            zipped.writestr("provenance.json", json.dumps(provenance))
            if extra_entry:
                zipped.writestr("unexpected", "bytes")
        return output.getvalue()

    def test_binds_zip_tar_and_provenance_identity(self):
        def read(data, digest=None):
            return artifact.read_artifact(
                data,
                digest or f"sha256:{artifact.sha256(data)}",
                REPOSITORY,
                self.source,
                "14",
                "2",
            )

        archive, provenance = read(self.release_zip())
        self.assertEqual(artifact.sha256(archive), provenance["archive_sha256"])
        with self.assertRaisesRegex(ValueError, "artifact digest mismatch"):
            read(self.release_zip(), f"sha256:{'0' * 64}")
        with self.assertRaisesRegex(ValueError, "tar digest mismatch"):
            read(self.release_zip({"archive_sha256": "0" * 64}))
        with self.assertRaisesRegex(ValueError, "provenance mismatch"):
            read(self.release_zip({"run_attempt": "1"}))
        with self.assertRaisesRegex(ValueError, "unexpected artifact ZIP entries"):
            read(self.release_zip(extra_entry=True))

    def test_binds_github_selected_artifact_to_trusted_push_and_attempt(self):
        repo = {"id": 35, "full_name": REPOSITORY}
        run = {
            "id": 14,
            "run_attempt": 2,
            "repository": repo,
            "head_repository": repo,
            "event": "push",
            "head_branch": "main",
            "path": f"{artifact.CHECK_DIST}@main",
            "head_sha": self.source,
            "workflow_id": 73,
            "status": "completed",
            "conclusion": "success",
        }
        job = {
            "name": "check-dist",
            "run_id": 14,
            "head_sha": self.source,
            "status": "completed",
            "conclusion": "success",
        }
        selected = {
            "id": 39,
            "expired": False,
            "expires_at": (datetime.now(UTC) + timedelta(days=1)).isoformat(),
            "name": f"profile-bits-action-{self.source}-14-2",
            "workflow_run": {
                "id": 14,
                "repository_id": 35,
                "head_repository_id": 35,
                "head_branch": "main",
                "head_sha": self.source,
            },
        }
        responses = {
            "runs/14": run,
            "workflows/check-dist.yml": {"path": artifact.CHECK_DIST, "id": 73},
            "runs/14/attempts/2/jobs": {"total_count": 1, "jobs": [job]},
            "runs/14/artifacts": {"total_count": 1, "artifacts": [selected]},
        }
        with patch.object(
            artifact, "metadata", side_effect=lambda _, path, **kw: responses[path]
        ):
            self.assertEqual(
                artifact.find_artifact(REPOSITORY, self.source, "14", "2"), selected
            )
            selected["expired"] = True
            with self.assertRaisesRegex(ValueError, "expiration"):
                artifact.find_artifact(REPOSITORY, self.source, "14", "2")
            run["event"] = "pull_request"
            with self.assertRaisesRegex(ValueError, "exact main push"):
                artifact.find_artifact(REPOSITORY, self.source, "14", "2")


if __name__ == "__main__":
    unittest.main()
