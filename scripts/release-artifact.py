"""Verify the Check dist artifact and extract only the approved release tree."""

import argparse
import hashlib
import json
import re
import stat
import subprocess
import sys
import tarfile
import zipfile
from contextlib import ExitStack, suppress
from datetime import UTC, datetime
from io import BytesIO
from os.path import samestat
from pathlib import Path
from select import select
from tempfile import TemporaryDirectory
from time import monotonic
from urllib.parse import urlencode

CHECK_DIST = ".github/workflows/check-dist.yml"
CI = ".github/workflows/ci.yml"
SECRETS = ".github/workflows/secrets.yml"
CI_JOBS = {
    "lint",
    "test",
    "docs build",
    "demo smoke",
    "offline consumer smoke",
}
ROOT_FILES = {
    "action.yml": "action.yml",
    "LICENSE": "LICENSE",
    "README.md": "action/README.md",
}
DIST_LIMIT = 12_582_912
# Bound archive headers and decompression in addition to the dist byte budget.
ARCHIVE_LIMIT = 5 * DIST_LIMIT
METADATA_LIMIT = 8 * 1024 * 1024
REQUEST_TIMEOUT_SECONDS = 60
SHA = re.compile(r"[0-9a-f]{40}")
DIGEST = re.compile(r"[0-9a-f]{64}")
DECIMAL = re.compile(r"[1-9][0-9]*")


def require(condition, message):
    if not condition:
        raise ValueError(message)


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def bounded_command_output(command, max_bytes, timeout):
    deadline = monotonic() + timeout
    data = bytearray()
    with subprocess.Popen(
        command, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE
    ) as process:
        try:
            while True:
                remaining = deadline - monotonic()
                if remaining <= 0 or not select([process.stdout], [], [], remaining)[0]:
                    raise TimeoutError("GitHub response exceeded its deadline")
                chunk = process.stdout.read1(min(65536, max_bytes + 1 - len(data)))
                if not chunk:
                    break
                data.extend(chunk)
                require(
                    len(data) <= max_bytes, "GitHub response exceeds its byte limit"
                )
            try:
                status = process.wait(timeout=max(0, deadline - monotonic()))
            except subprocess.TimeoutExpired as error:
                raise TimeoutError("GitHub response exceeded its deadline") from error
            if status != 0:
                raise subprocess.CalledProcessError(status, command)
        finally:
            if process.poll() is None:
                process.kill()
    return data


def api(repository, path, *, max_bytes=METADATA_LIMIT, **filters):
    endpoint = f"repos/{repository}/actions/{path}"
    if filters:
        endpoint += "?" + urlencode(filters)
    return bounded_command_output(
        ["gh", "api", "--hostname", "github.com", "--method", "GET", endpoint],
        max_bytes,
        REQUEST_TIMEOUT_SECONDS,
    )


def metadata(repository, path, **filters):
    return json.loads(api(repository, path, **filters))


def workflow_id(repository, path):
    workflow = metadata(repository, f"workflows/{Path(path).name}")
    require(workflow.get("path") == path, f"unexpected workflow identity for {path}")
    return workflow["id"]


def trusted_main_run(run, repository, source, path, identifier):
    return (
        (run.get("repository") or {}).get("full_name") == repository
        and (run.get("head_repository") or {}).get("full_name") == repository
        and run.get("event") == "push"
        and run.get("head_branch") == "main"
        and run.get("head_sha") == source
        and run.get("workflow_id") == identifier
        and run.get("path") in (path, f"{path}@main", f"{path}@refs/heads/main")
    )


def require_jobs(repository, run, expected, *, exact_attempt=False):
    identifier, attempt = run["id"], run["run_attempt"]
    require(
        run.get("status") == "completed" and run.get("conclusion") == "success",
        f"workflow run {identifier} attempt {attempt} did not succeed",
    )
    if exact_attempt:
        result = metadata(
            repository, f"runs/{identifier}/attempts/{attempt}/jobs", per_page=100
        )
    else:
        # CI may rerun only failed jobs. Retain successful jobs for the same SHA.
        result = metadata(
            repository, f"runs/{identifier}/jobs", filter="latest", per_page=100
        )
    jobs = result["jobs"]
    require(result["total_count"] == len(jobs), "workflow job results are incomplete")
    for name in sorted(expected):
        matches = [job for job in jobs if job.get("name") == name]
        require(
            len(matches) == 1
            and matches[0].get("run_id") == identifier
            and matches[0].get("head_sha") == run["head_sha"]
            and matches[0].get("status") == "completed"
            and matches[0].get("conclusion") == "success",
            f"required job {name} did not succeed for the exact run",
        )


def require_check(repository, source, path, jobs):
    identifier = workflow_id(repository, path)
    result = metadata(
        repository,
        f"workflows/{identifier}/runs",
        branch="main",
        event="push",
        head_sha=source,
        per_page=100,
    )
    require(
        result["total_count"] == len(result["workflow_runs"]),
        "workflow run results are incomplete",
    )
    runs = [
        run
        for run in result["workflow_runs"]
        if trusted_main_run(run, repository, source, path, identifier)
    ]
    require(runs, f"no trusted main run for {path} at the requested SHA")
    run = max(runs, key=lambda candidate: candidate["id"])
    require_jobs(repository, run, jobs)
    return f"{run['id']}/{run['run_attempt']}"


def find_artifact(repository, source, identifier, attempt):
    run = metadata(repository, f"runs/{identifier}")
    require(
        trusted_main_run(
            run, repository, source, CHECK_DIST, workflow_id(repository, CHECK_DIST)
        )
        and str(run.get("id")) == identifier
        and str(run.get("run_attempt")) == attempt,
        "Check dist run is not the selected repository's exact main push and attempt",
    )
    require_jobs(repository, run, {"check-dist"}, exact_attempt=True)
    name = f"profile-bits-action-{source}-{identifier}-{attempt}"
    artifacts = metadata(
        repository, f"runs/{identifier}/artifacts", name=name, per_page=100
    )
    require(
        artifacts["total_count"] == len(artifacts["artifacts"]) == 1,
        "expected exactly one artifact for this Check dist attempt",
    )
    artifact = artifacts["artifacts"][0]
    run_details = artifact.get("workflow_run") or {}
    require(
        artifact.get("name") == name
        and artifact.get("expired") is False
        and DECIMAL.fullmatch(str(artifact.get("id"))) is not None
        and str(run_details.get("id")) == identifier
        and run_details.get("repository_id") == run["repository"]["id"]
        and run_details.get("head_repository_id") == run["head_repository"]["id"]
        and run_details.get("head_branch") == "main"
        and run_details.get("head_sha") == source,
        "artifact identity, expiration, or producer does not match the Check dist run",
    )
    expires_at = datetime.fromisoformat(artifact["expires_at"])
    require(expires_at > datetime.now(UTC), "artifact expired before verification")
    size = artifact.get("size_in_bytes")
    require(
        type(size) is int and 0 < size <= ARCHIVE_LIMIT,
        "artifact ZIP size is outside its download budget",
    )
    return artifact


def read_artifact(data, digest, repository, source, identifier, attempt):
    require(len(data) <= ARCHIVE_LIMIT, "artifact ZIP is too large")
    require(digest == f"sha256:{sha256(data)}", "GitHub artifact digest mismatch")
    with zipfile.ZipFile(BytesIO(data)) as archive:
        entries = archive.infolist()
        require(
            len(entries) == 2
            and {entry.filename for entry in entries}
            == {"release.tar", "provenance.json"},
            "unexpected artifact ZIP entries",
        )
        for entry in entries:
            require(
                stat.S_IFMT(entry.external_attr >> 16) in (0, stat.S_IFREG)
                and 0 < entry.file_size <= ARCHIVE_LIMIT,
                "unsafe artifact ZIP entry",
            )
        require(
            archive.getinfo("provenance.json").file_size <= 64 * 1024,
            "artifact provenance is too large",
        )
        provenance = json.loads(archive.read("provenance.json"))
        expected = {
            "version": 1,
            "repository": repository,
            "workflow": CHECK_DIST,
            "job": "check-dist",
            "source_sha": source,
            "run_id": identifier,
            "run_attempt": attempt,
        }
        require(
            all(
                provenance.get(key) == value and type(provenance[key]) is type(value)
                for key, value in expected.items()
            ),
            "artifact provenance mismatch",
        )
        data = archive.read("release.tar")
    require(
        provenance.get("archive_sha256") == sha256(data), "release tar digest mismatch"
    )
    return data, provenance


def require_safe_path(name):
    parts = name.split("/")
    require(
        not any(
            part in ("", ".", "..")
            or part.casefold() == ".git"
            or any(ord(char) < 32 or ord(char) == 127 or char in "\\:" for char in part)
            for part in parts
        ),
        "unsafe release tar path",
    )
    require(name in ROOT_FILES or parts[0] == "dist", "unexpected release tar path")


def source_file(source, path):
    full_path = ROOT_FILES[path]
    mode = subprocess.check_output(["git", "ls-tree", source, "--", full_path]).split()[
        0
    ]
    require(mode in (b"100644", b"100755"), f"expected source file {full_path}")
    data = subprocess.check_output(["git", "cat-file", "blob", f"{source}:{full_path}"])
    return mode.decode(), data


def unpack_tree(
    data, source, destination, *, expected_sizes=None, manifest_digest=None
):
    require(len(data) <= ARCHIVE_LIMIT, "release tar is too large")
    with tarfile.open(fileobj=BytesIO(data), mode="r:") as archive:
        files, directories = {}, set()
        for entry in archive:
            name = entry.name
            require_safe_path(name)
            require(
                name not in files and name not in directories,
                "duplicate release tar entry",
            )
            require(entry.mode & ~0o777 == 0, "invalid release tar mode")
            if entry.type == tarfile.DIRTYPE:
                require(
                    name.split("/")[0] == "dist" and entry.size == 0,
                    "unexpected release directory",
                )
                directories.add(name)
            else:
                require(
                    entry.type in (tarfile.REGTYPE, tarfile.AREGTYPE)
                    and not entry.issparse()
                    and entry.size >= 0
                    and name != "dist",
                    "unsafe release tar entry type",
                )
                files[name] = entry
        require(
            len(data) % tarfile.BLOCKSIZE == 0
            and len(data) - archive.offset >= 2 * tarfile.BLOCKSIZE
            and not any(data[archive.offset :]),
            "invalid release tar end marker",
        )
        required = ROOT_FILES.keys() | {"dist/index.js"}
        require(
            required <= files.keys() and "dist" in directories,
            "missing release tree entry",
        )
        require(
            all(
                str(Path(name).parent) in directories
                for name in files.keys() | directories
                if "/" in name
            ),
            "release tree directory is missing or is a file",
        )
        dist_bytes = sum(
            entry.size for name, entry in files.items() if name.startswith("dist/")
        )
        require(
            0 < dist_bytes <= DIST_LIMIT and files["dist/index.js"].size > 0,
            "release dist exceeds byte budget or index.js is empty",
        )
        if expected_sizes is not None:
            tree_bytes = sum(entry.size for entry in files.values())
            require(
                all(type(size) is int for size in expected_sizes)
                and expected_sizes == (dist_bytes, tree_bytes),
                "release tree sizes do not match provenance",
            )

        require(
            not destination.exists() and not destination.is_symlink(),
            "release tree destination already exists",
        )
        with TemporaryDirectory(
            dir=destination.parent, prefix=".release-tree-"
        ) as scratch:
            tree = Path(scratch) / "tree"
            tree.mkdir()
            for name in sorted(directories):
                (tree / name).mkdir()
            manifest = []
            for name, entry in sorted(files.items()):
                contents = archive.extractfile(entry).read()
                require(len(contents) == entry.size, "truncated release archive entry")
                mode = "100755" if entry.mode & 0o100 else "100644"
                if name in ROOT_FILES:
                    require(
                        (mode, contents) == source_file(source, name),
                        f"release root file {name} does not match exact source",
                    )
                target = tree / name
                with target.open("xb") as output:
                    output.write(contents)
                target.chmod(0o755 if mode == "100755" else 0o644)
                manifest.append(
                    {
                        "path": name,
                        "mode": mode,
                        "bytes": len(contents),
                        "sha256": sha256(contents),
                    }
                )
            if manifest_digest is not None:
                require(
                    manifest_digest == sha256(manifest_bytes(manifest)),
                    "verified manifest digest mismatch",
                )
            tree.rename(destination)
    return manifest, dist_bytes


def manifest_bytes(manifest):
    return (json.dumps(manifest, separators=(",", ":")) + "\n").encode()


def unlink_staged_receipt(receipt, staged):
    with suppress(FileNotFoundError):
        installed = receipt.lstat()
        if stat.S_ISREG(installed.st_mode) and samestat(installed, staged.lstat()):
            receipt.unlink()


def verify(args):
    tar_path = args.directory / "release.tar"
    manifest_path = args.directory / "manifest.json"
    tree_path = args.directory / "tree"
    require(
        not any(
            path.exists() or path.is_symlink() for path in (tar_path, manifest_path)
        ),
        "release receipt destination already exists",
    )
    require(
        not tree_path.exists() and not tree_path.is_symlink(),
        "release tree destination already exists",
    )
    artifact = find_artifact(args.repository, args.source, args.run, args.attempt)
    identifier = artifact["id"]
    digest = artifact.get("digest", "")
    require(
        re.fullmatch(r"sha256:[0-9a-f]{64}", digest),
        "GitHub artifact digest is missing",
    )
    ci = require_check(args.repository, args.source, CI, CI_JOBS)
    secrets = require_check(args.repository, args.source, SECRETS, {"gitleaks"})
    archive, provenance = read_artifact(
        api(args.repository, f"artifacts/{identifier}/zip", max_bytes=ARCHIVE_LIMIT),
        digest,
        args.repository,
        args.source,
        args.run,
        args.attempt,
    )
    with TemporaryDirectory(dir=args.directory, prefix=".release-verify-") as scratch:
        staging = Path(scratch)
        tree = staging / tree_path.name
        manifest, dist_bytes = unpack_tree(
            archive,
            args.source,
            tree,
            expected_sizes=(provenance["dist_bytes"], provenance["tree_bytes"]),
        )
        tree_bytes = sum(entry["bytes"] for entry in manifest)
        manifest_data = manifest_bytes(manifest)
        (staging / tar_path.name).write_bytes(archive)
        (staging / manifest_path.name).write_bytes(manifest_data)

        # Expose complete receipts exclusively and publish the ready tree last.
        with ExitStack() as rollback:
            for receipt in (tar_path, manifest_path):
                staged = staging / receipt.name
                receipt.hardlink_to(staged)
                rollback.callback(unlink_staged_receipt, receipt, staged)
            require(
                not tree_path.exists() and not tree_path.is_symlink(),
                "release tree destination already exists",
            )
            tree.rename(tree_path)
            rollback.pop_all()
    print(
        f"Verified source {args.source} with CI {ci}, Secrets {secrets}, "
        f"Check dist {args.run}/{args.attempt}, artifact {identifier} ({digest}), "
        f"dist {dist_bytes} bytes, tree {tree_bytes} bytes",
        file=sys.stderr,
    )
    print(f"producer_artifact={identifier}\nproducer_digest={digest}")
    print(
        f"archive_sha256={provenance['archive_sha256']}\nmanifest_sha256={sha256(manifest_data)}"
    )


def unpack(args):
    with args.tar.open("rb") as archive:
        data = archive.read(ARCHIVE_LIMIT + 1)
    require(len(data) <= ARCHIVE_LIMIT, "release tar is too large")
    require(args.archive_sha256 == sha256(data), "verified release tar digest mismatch")
    unpack_tree(data, args.source, args.directory, manifest_digest=args.manifest_sha256)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    read = commands.add_parser("verify")
    read.add_argument("repository")
    read.add_argument("source")
    read.add_argument("run")
    read.add_argument("attempt")
    read.add_argument("directory", type=Path)
    write = commands.add_parser("unpack")
    write.add_argument("source")
    write.add_argument("tar", type=Path)
    write.add_argument("archive_sha256")
    write.add_argument("manifest_sha256")
    write.add_argument("directory", type=Path)
    args = parser.parse_args()
    try:
        require(SHA.fullmatch(args.source), "source must be a full lowercase Git SHA")
        if args.command == "verify":
            require(
                re.fullmatch(r"[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+", args.repository),
                "invalid repository identity",
            )
            require(
                DECIMAL.fullmatch(args.run) and DECIMAL.fullmatch(args.attempt),
                "run ID and attempt must be positive decimal numbers",
            )
            verify(args)
        else:
            require(
                DIGEST.fullmatch(args.archive_sha256)
                and DIGEST.fullmatch(args.manifest_sha256),
                "expected release tar and manifest SHA-256",
            )
            unpack(args)
    except (
        ValueError,
        KeyError,
        TypeError,
        IndexError,
        OSError,
        tarfile.TarError,
        zipfile.BadZipFile,
        subprocess.CalledProcessError,
    ) as error:
        print(f"release verification failed: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
