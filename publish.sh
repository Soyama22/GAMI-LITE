#!/usr/bin/env bash
# Menyusun situs dari docs/ + berkas unduhan, lalu menerbitkannya ke cabang gh-pages.
# Pakai: ./publish.sh          terbitkan
#        ./publish.sh DIR      susun saja ke DIR (untuk dilihat lokal)
set -euo pipefail
cd "$(dirname "$0")"
susun() { cp -r docs/. firmware schematic pcb "$1"/; touch "$1/.nojekyll"; }
if [ $# -gt 0 ]; then mkdir -p "$1"; susun "$1"; echo "Tersusun di $1"; exit; fi
[ -z "$(git status --porcelain)" ] || { echo "Commit dulu perubahannya."; exit 1; }
T=$(mktemp -d); trap 'git worktree remove --force "$T"' EXIT
git fetch -q origin
if git rev-parse -q --verify origin/gh-pages >/dev/null; then
  git worktree add -q --detach "$T" origin/gh-pages; git -C "$T" rm -rqf . >/dev/null
else
  git worktree add -q --detach "$T"; git -C "$T" checkout -q --orphan situs-sementara; git -C "$T" rm -rqf . >/dev/null
fi
susun "$T"
git -C "$T" add -A
if git -C "$T" diff --cached --quiet; then echo "Situs sudah sama, tidak ada yang diterbitkan."; exit; fi
git -C "$T" commit -qm "Terbitkan situs dari $(git rev-parse --short HEAD)"
git -C "$T" push -q origin HEAD:gh-pages
echo "Terbit: https://soyama22.github.io/GAMI-LITE/"
