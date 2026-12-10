#!/usr/bin/env bash
set -euo pipefail
umask 077
export PATH=/usr/sbin:/usr/bin:/sbin:/bin

fail() { printf 'Release receiver: %s\n' "$*" >&2; exit 1; }
[[ $EUID -eq 0 ]] || fail 'root is required on the VPS'
[[ ${SSH_ORIGINAL_COMMAND:-} =~ ^deploy\ ([0-9a-f]{40})$ ]] || fail 'only deploy <commit-sha> is accepted'
revision=${BASH_REMATCH[1]}
signers=/etc/sanco/release-allowed-signers
[[ -f "$signers" && ! -L "$signers" && "$(stat -c '%u:%a' "$signers")" == 0:600 ]] || fail 'release signer file must be owned by root and mode 0600'
root=/root/sanco
[[ -d "$root" && ! -L "$root" && "$(stat -c '%u:%a' "$root")" == 0:700 ]] || fail '/root/sanco must be owned by root and mode 0700'
mkdir -p -- "$root/.deploy"
scratch=$(mktemp -d -- "$root/.deploy/receive.XXXXXX")
trap 'rm -rf -- "$scratch"' EXIT

# The SSH transport key alone must not be able to submit unsigned root code.
# Read a bounded signature header, then a bounded compressed archive.
IFS= read -r -n 4097 header || fail 'signature missing'
[[ ${#header} -le 4096 && "$header" =~ ^[A-Za-z0-9+/]+={0,2}$ ]] || fail 'invalid signature header'
printf '%s' "$header" | base64 --decode > "$scratch/release.sig"
head -c 2097153 > "$scratch/release.tar.gz"
[[ "$(stat -c '%s' "$scratch/release.tar.gz")" -le 2097152 ]] || fail 'upload exceeds 2 MiB'
ssh-keygen -Y verify -f "$signers" -I sanco-release -n sanco-release -s "$scratch/release.sig" < "$scratch/release.tar.gz" >/dev/null ||
  fail 'release signature verification failed'

mkdir -- "$scratch/bundle"
tar --no-same-owner --no-same-permissions -xzf "$scratch/release.tar.gz" -C "$scratch/bundle"
[[ "$(cat "$scratch/bundle/release-commit")" == "$revision" ]] || fail 'signed commit does not match the request'
incoming="$root/.deploy/incoming.${scratch##*.}"
mv -- "$scratch/bundle" "$incoming"
bash "$incoming/deploy-vps.sh" deploy "$root" "$revision" "$incoming"
