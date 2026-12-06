// web-desk/newq — 실 DB 읽기(2026-12-06 · 찬종 "있는 정답 업데이트 해야하는거 아님?")
//   ★ 실 서버는 2026-11-30 부터 서버 노트북(ssh quizdojang)이다. 작업 PC 의 5434(quizweb)는 11-30 16:05 에 멈춘 사본이라
//     조각 125~149(12-02)의 '있는 정답'에 그 뒤 실은 카드(G126~G128)가 빠졌다 → 읽기는 늘 실 DB 를 ssh 로(읽기만).
import { execFileSync } from 'node:child_process';

export const psql = (sql) =>
  execFileSync('ssh', ['quizdojang', "sudo -u postgres psql -p 5434 -d quizweb -At -F $'\\x1f'"], {
    input: sql, encoding: 'utf8', maxBuffer: 1 << 28,
  }).trim().replaceAll('\x1f', '\t');
