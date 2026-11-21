#!/usr/bin/env bash
# Produce a local orphan `release/v1` commit: action.yml, dist/**, LICENSE,
# slim action README. dist/ stays gitignored on main.
#
# Never checkout this working tree. Never tag. Never push.
# Floating @v1 MUST point at the orphan release/v1 commit only — do not
# create a `v1` tag at main.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

PACK_CMD=(
  node --experimental-strip-types --disable-warning=ExperimentalWarning
  scripts/package-action.mts
)
SIZE_CMD=(
  node --experimental-strip-types --disable-warning=ExperimentalWarning
  scripts/check-action-size.mts
)

USAGE="Usage: publish-action-tree [--dry-run | --stage-tree DIR | --commit-tree DIR]

Pack the GitHub Action (scripts/package-action.mts), size-check dist/,
then create a local orphan commit on refs/heads/release/v1 with:

  action.yml
  dist/**
  LICENSE
  README.md  (from action/README.md)

  --dry-run   print the plan; do not pack, write refs, tag, or push
  --stage-tree DIR   copy an already checked dist/ and source files into an empty directory
  --commit-tree DIR  print the orphan commit for an assembled tree; do not write refs
  -h, --help  show this help

Never git checkout the current worktree. Never tag v1 at main. Never push.
Floating @v1 points at the orphan release/v1 commit only.
"

require_sources() {
  if [[ ! -f action.yml || ! -f LICENSE || ! -f action/README.md ]]; then
    printf 'missing action.yml, LICENSE, or action/README.md\n' >&2
    exit 1
  fi
  if [[ ! -d .git && ! -f .git ]]; then
    printf 'not a git repository\n' >&2
    exit 1
  fi
}

print_plan() {
  cat <<EOF
Would pack: ${PACK_CMD[*]}
Would size-check: ${SIZE_CMD[*]}
Would copy: action.yml, LICENSE, action/README.md -> README.md, dist/**
Would git write-tree + commit-tree (orphan, no parent)
Would git update-ref refs/heads/release/v1 <commit>
Would NOT checkout, tag, or push
Never tag v1 at main. Floating @v1 points at orphan release/v1 only.
EOF
}

require_plain_tree() {
  local root="$1" unsafe
  if [[ ! -d "$root" || -L "$root" ]]; then
    printf 'expected a regular directory: %s\n' "$root" >&2
    return 1
  fi
  unsafe="$(find "$root" ! -type d ! -type f -print -quit)"
  if [[ -n "$unsafe" ]]; then
    printf 'release tree contains a link or special file\n' >&2
    return 1
  fi
}

stage_tree() {
  local workdir="$1" source
  require_sources
  require_plain_tree "$ROOT/dist"
  if [[ ! -f "$ROOT/dist/index.js" ]]; then
    printf 'dist/index.js missing after pack\n' >&2
    return 1
  fi
  if [[ ! -e "$workdir" && ! -L "$workdir" ]]; then
    mkdir "$workdir"
  fi
  if [[ ! -d "$workdir" || -L "$workdir" ||
    -n "$(find "$workdir" -mindepth 1 -maxdepth 1 -print -quit)" ]]; then
    printf 'stage destination must be an empty directory\n' >&2
    return 1
  fi
  for source in action.yml LICENSE action/README.md; do
    if [[ -L "$ROOT/$source" ]]; then
      printf 'source files must be regular files\n' >&2
      return 1
    fi
  done
  cp -p "$ROOT/action.yml" "$workdir/action.yml"
  cp -p "$ROOT/LICENSE" "$workdir/LICENSE"
  cp -p "$ROOT/action/README.md" "$workdir/README.md"
  cp -pR "$ROOT/dist" "$workdir/dist"
}

commit_tree() (
  local workdir="$1" indexdir tree expected actual path mode oid
  require_plain_tree "$workdir"
  if [[ ! -d "$workdir/dist" ]]; then
    printf 'orphan tree missing dist/\n' >&2
    return 1
  fi
  for path in action.yml LICENSE README.md dist/index.js; do
    if [[ ! -f "$workdir/$path" ]]; then
      printf 'orphan tree missing %s\n' "$path" >&2
      return 1
    fi
  done

  expected="$(printf '%s\n' LICENSE README.md action.yml dist)"
  actual="$(find "$workdir" -mindepth 1 -maxdepth 1 -exec basename {} \; | LC_ALL=C sort)"
  if [[ "$actual" != "$expected" ]]; then
    printf 'orphan tree has unexpected top-level paths\n' >&2
    return 1
  fi

  indexdir="$(mktemp -d "${TMPDIR:-/tmp}/profile-bits-release-index.XXXXXX")"
  trap 'rm -rf "$indexdir"' EXIT
  export GIT_INDEX_FILE="$indexdir/index"
  export GIT_AUTHOR_NAME="${GIT_AUTHOR_NAME:-profile-bits}"
  export GIT_AUTHOR_EMAIL="${GIT_AUTHOR_EMAIL:-profile-bits@users.noreply.github.com}"
  export GIT_COMMITTER_NAME="${GIT_COMMITTER_NAME:-$GIT_AUTHOR_NAME}"
  export GIT_COMMITTER_EMAIL="${GIT_COMMITTER_EMAIL:-$GIT_AUTHOR_EMAIL}"

  # Explicit blob and index operations preserve the verified bytes and mode
  # without clean filters, ignore rules, or the caller's index.
  find "$workdir" -type f -print0 | while IFS= read -r -d '' path; do
    oid="$(git hash-object -w --no-filters -- "$path")"
    mode=100644
    if [[ -n "$(find "$path" -perm -100 -print -quit)" ]]; then
      mode=100755
    fi
    printf '%s %s\t%s\0' "$mode" "$oid" "${path#"$workdir"/}"
  done | git update-index -z --index-info
  tree="$(git write-tree)"

  git -c commit.gpgSign=false commit-tree "$tree" -m "$(
    cat <<'EOF'
Publish slim Action tree for release/v1.

Orphan tree: action.yml, dist/**, LICENSE, README.md.
Never tag v1 at main. Floating @v1 points at this branch only.
EOF
  )"
)

case "${1:-}" in
  -h | --help)
    printf '%s' "$USAGE"
    exit 0
    ;;
  --dry-run)
    [[ "$#" -eq 1 ]] || exit 2
    require_sources
    print_plan
    exit 0
    ;;
  --stage-tree | --commit-tree)
    [[ "$#" -eq 2 && "$2" == /* ]] || {
      printf 'expected one absolute tree directory\n' >&2
      exit 2
    }
    if [[ "$1" == "--stage-tree" ]]; then
      stage_tree "${2%/}"
    else
      commit_tree "${2%/}"
    fi
    exit 0
    ;;
  "")
    [[ "$#" -eq 0 ]] || exit 2
    ;;
  *)
    printf '%s' "$USAGE" >&2
    exit 2
    ;;
esac

require_sources
HEAD_REF="$(git symbolic-ref -q HEAD || true)"
if [[ "$HEAD_REF" == "refs/heads/release/v1" ]]; then
  printf 'refusing to update refs/heads/release/v1 while it is the current branch\n' >&2
  exit 1
fi

"${PACK_CMD[@]}"
"${SIZE_CMD[@]}"
WORKDIR="$(mktemp -d "${TMPDIR:-/tmp}/profile-bits-release-v1.XXXXXX")"
trap 'rm -rf "$WORKDIR"' EXIT
stage_tree "$WORKDIR"
COMMIT="$(commit_tree "$WORKDIR")"
git update-ref refs/heads/release/v1 "$COMMIT"
printf 'Updated refs/heads/release/v1 -> %s\n' "$COMMIT"
