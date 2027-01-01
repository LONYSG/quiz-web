// =============================================================================
// ★ R185 — 본게임의 라이어 코드(엔진 · 손발 · 귀 · 머리 · 0.1초 시계)를 DB · 소켓 없이 이 프로세스에서 그대로 돌린다
//   시험 화면(tmp/liar-bot/play)과 되돌려 돌리기(scripts/r185-replay.mjs)가 같이 쓴다. 도담을 흉내 낸 코드는 여기 없다 — server/src 를 그때그때 묶는다.
//   바꿔 끼우는 것: DB(빈 답) · 소켓 내보내기(hook.emit) · 판 끝(hook.finish) · 기록(hook.trace)
// =============================================================================
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const STUB = {
  'db/pool.js': 'export const query=async()=>({rows:[]});export const getPool=()=>{throw new Error("시험: DB 없음")};export const closePool=async()=>{};',
  'db/liar.js': 'const no=async()=>{};export const insertLiarRound=no,recordLiarExperience=no,insertBotLiarRound=no;',
  'rooms/emit.js': 'const h=()=>globalThis.__liarReal;export const emitRoom=(room,e,p)=>h()?.emit?.(room,e,p);export const emitRoomPerPlayer=(room,e,p)=>h()?.emit?.(room,e,p);export const emitToPlayer=()=>{};export const emitToSocket=()=>{};',
  'game/question.js': 'export const broadcastPlayers=()=>{};export const finishGame=(room,why)=>{room.game?.liar?.bot?.end();room.state="GAME_RESULT";globalThis.__liarReal?.finish?.(room,why)};',
  'bot/trace.js': 'export const trace=(room,what,data={})=>globalThis.__liarReal?.trace?.(room,what,data);',
};
const ENTRY = `export * as eng from './server/src/liar/engine.ts';
export { LIAR_BOT } from './server/src/liar/bot.ts';
export { EAR } from './server/src/bot/ear.ts';
export { sceneFor } from './server/src/liar/news.ts';
export { makeLiarDodam } from './server/src/liar/mind.ts';
export { setBotBrain } from './server/src/bot/brain.ts';
export { makeApi } from './server/src/bot/claude.ts';
export { setMoneyForTest, moneyNow, usdOf } from './server/src/bot/money.ts';
export { setBotSettingsForTest } from './server/src/bot/settings.ts';
export { makeTopicSet } from './server/src/db/topics.ts';
export { config } from './server/src/config.ts';
export { createRoomObject, registerRoom, unregisterRoom, addPlayer } from './server/src/rooms/registry.ts';
export { postChat } from './server/src/rooms/post.ts';
export * as shared from '@quiz/shared';`;

/** src = 묶을 저장소(다른 커밋의 작업 폴더도 된다) */
export async function loadReal(out, src = ROOT) {
  const { build } = createRequire(path.join(ROOT, 'package.json'))('esbuild');
  mkdirSync(path.dirname(out), { recursive: true });
  await build({
    stdin: { contents: ENTRY, resolveDir: src, loader: 'ts' }, bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'warning',
    alias: { '@quiz/shared': path.join(src, 'shared/src/index.ts') }, nodePaths: [path.join(ROOT, 'node_modules')],
    banner: { js: `import{createRequire as __cr}from'node:module';const require=__cr(${JSON.stringify(pathToFileURL(path.join(ROOT, 'package.json')).href)});` },
    plugins: [{ name: 'stub', setup(b) {
      b.onResolve({ filter: /\.js$/ }, (a) => { const f = path.resolve(a.resolveDir, a.path).replaceAll('\\', '/'), k = Object.keys(STUB).find((s) => f.endsWith(`/server/src/${s}`)); return k ? { path: k, namespace: 'stub' } : null; });
      b.onLoad({ filter: /.*/, namespace: 'stub' }, (a) => ({ contents: STUB[a.path], loader: 'js' }));
    } }],
  });
  return import(`${pathToFileURL(out).href}?t=${Date.now()}`);
}
export const readKey = () => (readFileSync(path.join(ROOT, '.env'), 'utf8').match(/^QUIZ_ANTHROPIC_API_KEY=(.*)$/m)?.[1] ?? '').trim().replace(/^["']|["']$/g, '');

const TOPICS = path.join(ROOT, 'data/minigame/topics');
export const liarStore = (R) => ({ sets: readdirSync(TOPICS).filter((f) => /^liar-.*\.json$/.test(f)).map((f) => JSON.parse(readFileSync(path.join(TOPICS, f), 'utf8'))).filter((j) => j.status === 'verified' && !j.optIn).map((j) => R.makeTopicSet({ topic: j.topic, nameKo: j.nameKo, kind: j.kind, liar: j.liar }, j.items)), loadedAt: 0 });

/** API 를 감싸 건넨 글 · 받은 글 · 토큰을 같이 본다(내용은 바꾸지 않는다) */
export function watchApi(api, onCall) {
  // ★ R187 — 생각 세기를 바꾼 대화는 beta 길로 간다
  for (const at of [api.client.messages, api.client.beta?.messages].filter(Boolean)) {
  const real = at.stream.bind(at);
  at.stream = (body, o) => {
    const t0 = Date.now(), s = real(body, o), c = body.messages.at(-1).content;
    const base = { model: body.model, at: t0, system: body.system[0].text, given: typeof c === 'string' ? c : c.map((x) => x.text ?? '(그림)').join('\n') };
    let use = {};
    s.on('streamEvent', (e) => { if (e.type === 'message_start') use = e.message.usage; if (e.type === 'message_delta') use = { ...use, output_tokens: e.usage.output_tokens }; });
    s.on('finalMessage', (m) => onCall({ ...base, ms: Date.now() - t0, end: m.stop_reason, use, got: m.content.filter((x) => x.type === 'text').map((x) => x.text).join('') }));
    for (const e of ['abort', 'error']) s.on(e, () => onCall({ ...base, ms: Date.now() - t0, end: e, use, got: '' }));
    return s;
  };
  }
  return api;
}

/** 라이어 방 하나 — 사람 이름이 곧 계정 번호다 */
export function openRoom(R, { names, settings, voice, order = '' }) {
  const id = `real${Math.random().toString(36).slice(2, 8)}`, room = R.createRoomObject(id, '시험', names[0]);
  R.registerRoom(room);
  for (const n of names) R.addPlayer(room, n, n, `s-${n}`);
  room.settings = { ...room.settings, mode: 'liar', liarMode: 'basic', liarLaps: 1, minigameRounds: 3, ...settings };
  room.bot = { name: R.shared.BOT_NAME, colorIndex: names.length, joinOrder: room.nextJoinOrder++ };
  room.game = { gameId: null, botOrder: order || null, botVoice: voice, liar: null, draw: null };
  return room;
}
/** 사람의 채팅 한 줄 — socket chat.send 와 같은 차례(규칙 → 채팅 → 도담) */
export function say(R, room, who, x) {
  const gate = room.state === 'LIAR' ? R.eng.liarChatGate(room, who, x) : { ok: true };
  if (!gate.ok || gate.consumed) return gate;
  R.postChat(room, room.players.get(who), x);
  room.game?.liar?.bot?.hear(who, x);
  return gate;
}
export const save = (file, o) => writeFileSync(file, typeof o === 'string' ? o : JSON.stringify(o, null, 1));
