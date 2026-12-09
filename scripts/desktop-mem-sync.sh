#!/bin/bash
# desktop-mem-sync.sh — 설계 창(작업 노트북)의 기억 폴더를 데스크탑으로 한 방향 복사한다(2026-12-09).
#   까닭: 작업 창(Main · Gen · Verify)은 데스크탑에서 돌고, 설계는 노트북에서 한다. 예전에는 한 PC 라 같은 기억 폴더를 같이 읽었다.
#   · 기준은 노트북이다. 데스크탑에만 있는 메모(작업 창이 적은 r1xx-run.md 등)는 지우지 않고, 그 목록 줄은 MEMORY.md 끝에 붙인다.
#   · 데스크탑의 작업 창이 노트북 메모와 같은 이름의 파일을 고치면 다음 복사 때 덮인다(작업 창은 제 메모만 쓴다).
set -e
M="$HOME/.claude/projects/C--work-quiz-web/memory"
D="C:/Users/PCJ/.claude/projects/C--work-quiz-web/memory"
T=$(mktemp -d)
scp -q -o BatchMode=yes "desktop:$D/MEMORY.md" "$T/desk-index.md" < /dev/null || : > "$T/desk-index.md"
cp "$M"/*.md "$T/" && rm -f "$T/desk-index.md.bak"
# 데스크탑 목록에서 노트북에 없는 파일을 가리키는 줄만 붙인다
grep -oE '^- \[[^]]*\]\(([^)]+)\).*$' "$T/desk-index.md" | while IFS= read -r line; do
  f=$(printf '%s' "$line" | sed -E 's/^- \[[^]]*\]\(([^)]+)\).*$/\1/')
  [ -f "$M/$f" ] || printf '%s\n' "$line" >> "$T/MEMORY.md"
done
rm -f "$T/desk-index.md"
scp -q -o BatchMode=yes "$T"/*.md "desktop:$D/" < /dev/null
echo "기억 복사: $(ls "$T" | wc -l)개 → 데스크탑"
rm -rf "$T"
