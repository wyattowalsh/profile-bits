#!/usr/bin/env bash
set -euo pipefail

MAIN_REF=refs/heads/main
RELEASE_REF=refs/heads/release/v1
TAG_REF=refs/tags/v1

fail() {
  printf '%s\n' "$1" >&2
  exit 1
}

is_oid() {
  [[ "$1" =~ ^[0-9a-f]{40}$ ]]
}

read_remote_refs() {
  local remote_refs
  remote_refs="$(git ls-remote --refs origin "$MAIN_REF" "$RELEASE_REF" "$TAG_REF")"
  remote_main="$(awk -v ref="$MAIN_REF" '$2 == ref {print $1}' <<< "$remote_refs")"
  remote_branch="$(awk -v ref="$RELEASE_REF" '$2 == ref {print $1}' <<< "$remote_refs")"
  remote_tag="$(awk -v ref="$TAG_REF" '$2 == ref {print $1}' <<< "$remote_refs")"
}

require_release_state() {
  local expected_main="$1"
  [[ "$remote_main" == "$expected_main" ]] || fail "current main differs from expected source"
  [[ "$remote_branch" == "$remote_tag" ]] || fail "release/v1 and v1 are split"
  if [[ -n "$remote_branch" ]]; then
    is_oid "$remote_branch" || fail "invalid release ref OID"
    [[ "$remote_branch" != "$remote_main" ]] || fail "release refs point at main"
  fi
}

command="${1:-}"
source_sha="${2:-}"
is_oid "$source_sha" || fail "expected a full lowercase main SHA"

case "$command" in
  snapshot)
    [[ "$#" -eq 2 ]] || fail "usage: promote-action-tree.sh snapshot SOURCE_SHA"
    read_remote_refs
    require_release_state "$source_sha"
    printf 'release_branch=%s\nrelease_tag=%s\n' "$remote_branch" "$remote_tag"
    ;;
  promote)
    [[ "$#" -eq 5 ]] || fail "usage: promote-action-tree.sh promote SOURCE_SHA ORPHAN_SHA BRANCH_LEASE TAG_LEASE"
    orphan_sha="$3"
    branch_lease="$4"
    tag_lease="$5"
    is_oid "$orphan_sha" || fail "expected a full lowercase orphan SHA"
    [[ "$orphan_sha" != "$source_sha" ]] || fail "refusing to tag v1 at main SHA"
    [[ "$(git --no-replace-objects cat-file -t "$orphan_sha")" == "commit" ]] ||
      fail "release object is not a commit"
    git --no-replace-objects cat-file commit "$orphan_sha" |
      awk '!message && /^parent / { parent = 1 } /^$/ { message = 1 } END { exit parent }' ||
      fail "release commit must have no parent"

    read_remote_refs
    require_release_state "$source_sha"
    [[ "$remote_branch" == "$branch_lease" && "$remote_tag" == "$tag_lease" ]] ||
      fail "release refs changed after verification"

    git push --atomic --no-follow-tags --recurse-submodules=no \
      --force-with-lease="$RELEASE_REF:$branch_lease" \
      --force-with-lease="$TAG_REF:$tag_lease" \
      origin "$orphan_sha:$RELEASE_REF" "$orphan_sha:$TAG_REF"

    read_remote_refs
    [[ "$remote_branch" == "$orphan_sha" && "$remote_tag" == "$orphan_sha" ]] ||
      fail "release refs do not both resolve to the orphan after push"
    printf 'Verified %s and %s at %s (source %s)\n' "$RELEASE_REF" "$TAG_REF" "$orphan_sha" "$source_sha"
    ;;
  *)
    fail "expected snapshot or promote"
    ;;
esac
