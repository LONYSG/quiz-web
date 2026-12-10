#!/bin/bash
# mem-sync.sh push|pull — 설계 창의 기억 폴더를 서버 PC(늘 켜져 있음)에 두고 두 PC 가 주고받는다 (2026-12-10).
#   까닭: 설계 창은 데스크탑에서 돈다(찬종 12-10). 노트북은 데스크탑을 못 쓸 때의 비상용 설계 창이다
#         ("유사시에 정상화를 위해 백업 느낌으로"). 데스크탑이 꺼져 있어도 노트북이 최신 기억을 받을 수 있어야 한다.
#   push : 이 PC 의 기억(*.md) → 서버 PC ~/quiz-web-memory/   — 설계 창이 기억을 고친 턴 끝에(지금 설계를 하는 PC 에서만)
#   pull : 서버 PC → 이 PC 의 기억                            — 설계를 넘겨받는 PC 에서 맨 먼저(이 PC 것은 memory.bak-<때> 로 남긴다)
#   · 기억은 공개 저장소(git)에 올리지 않는다. 파일을 지우는 일은 옮기지 않는다(덮어쓰기만).
#   · 서버 이름은 두 PC 모두 ssh 설정의 quizdojang.
set -e
M="$HOME/.claude/projects/C--work-quiz-web/memory"
R="quiz-web-memory"
H="${MEM_HOST:-quizdojang}"
case "$1" in
  push)
    ssh -o BatchMode=yes -o ConnectTimeout=15 "$H" "mkdir -p $R" < /dev/null
    scp -q -o BatchMode=yes "$M"/*.md "$H:$R/" < /dev/null
    ssh -o BatchMode=yes "$H" "echo \"$(date '+%Y-%m-%d %H:%M') $(hostname)\" > $R/.pushed; ls $R/*.md | wc -l" < /dev/null | sed 's/^/기억 올림(개): /'
    ;;
  pull)
    who=$(ssh -o BatchMode=yes -o ConnectTimeout=15 "$H" "cat $R/.pushed" < /dev/null)
    cp -r "$M" "$M.bak-$(date +%Y%m%d-%H%M%S)"
    scp -q -o BatchMode=yes "$H:$R/*.md" "$M/" < /dev/null
    echo "기억 받음: $(ls "$M"/*.md | wc -l)개 · 서버에 마지막으로 올린 것 = $who"
    ;;
  *) echo "사용: scripts/mem-sync.sh push|pull"; exit 1 ;;
esac
