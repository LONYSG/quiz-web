// =============================================================================
// ★★★ R180 — 가짜 Claude API 서버(돈 0): 도담의 머리를 진짜 SDK · 진짜 흘려 받기 길로 시험한다
//   const api = await fakeClaude((body, n) => 답) → { url, calls, close }
//   답 = { lines: [JSON 또는 글…], stop?, chunk?(조각 글자 수), delayMs?, firstMs?, usage?, dropAfter?(조각 수 뒤 끊음), hang?(첫 답 뒤 멈춤) }
//      | { status, type, message, headers? }   (오류 답)
//   calls = 받은 요청 본문 그대로(앞을 고쳤는지 · 캐시 표시 · 열쇠 머리말을 본다)
// =============================================================================
import http from 'node:http';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function fakeClaude(answer, port = 0) {
  const calls = [];
  const srv = http.createServer(async (req, res) => {
    let s = '';
    for await (const d of req) s += d;
    const body = JSON.parse(s || '{}');
    const n = calls.push({ url: req.url, key: req.headers['x-api-key'], auth: req.headers.authorization, beta: req.headers['anthropic-beta'], body });
    const a = (await answer(body, n)) ?? { lines: [{ t: 'none' }] };
    if (a.status) {
      res.writeHead(a.status, { 'content-type': 'application/json', ...(a.headers ?? {}) });
      return res.end(JSON.stringify({ type: 'error', error: { type: a.type ?? 'api_error', message: a.message ?? 'fake', details: a.details }, request_id: 'req_fake' }));
    }
    let gone = false;
    res.on('close', () => (gone = true));
    if (a.firstMs) await sleep(a.firstMs);
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    const ev = (type, o) => !gone && res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...o })}\n\n`);
    const u = { input_tokens: 100, output_tokens: 1, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, ...(a.usage ?? {}) };
    ev('message_start', { message: { id: `msg_${n}`, type: 'message', role: 'assistant', model: body.model, content: [], stop_reason: null, stop_sequence: null, usage: u } });
    ev('content_block_start', { index: 0, content_block: { type: 'thinking', thinking: '', signature: '' } });
    ev('content_block_delta', { index: 0, delta: { type: 'signature_delta', signature: `sig${n}` } });
    ev('content_block_stop', { index: 0 });
    ev('content_block_start', { index: 1, content_block: { type: 'text', text: '' } });
    const text = (a.lines ?? []).map((l) => (typeof l === 'string' ? l : JSON.stringify(l))).join('\n');
    const size = a.chunk ?? 17;
    for (let i = 0, k = 0; i < text.length && !gone; i += size, k += 1) {
      if (a.dropAfter !== undefined && k >= a.dropAfter) return void setTimeout(() => res.destroy(), 80); // 보낸 조각은 가게
      ev('content_block_delta', { index: 1, delta: { type: 'text_delta', text: text.slice(i, i + size) } });
      if (a.delayMs) await sleep(a.delayMs);
    }
    if (a.hang) {
      while (!gone) await sleep(50);
      return;
    }
    ev('content_block_stop', { index: 1 });
    ev('message_delta', { delta: { stop_reason: a.stop ?? 'end_turn', stop_sequence: null }, usage: { ...u, output_tokens: a.usage?.output_tokens ?? text.length } });
    ev('message_stop', {});
    res.end();
  });
  // ★ R183 — 이 PC 는 임시 포트를 1024 부터 준다. fetch 가 막는 포트(6666 · 10080 …)를 받으면 "AI connection" 으로 가끔 떨어졌다 → 다시 받는다
  const BAD = new Set([1719, 1720, 1723, 2049, 3659, 4045, 4190, 5060, 5061, 6000, 6566, 6665, 6666, 6667, 6668, 6669, 6679, 6697, 10080]);
  for (;;) {
    await new Promise((r) => srv.listen(port, '127.0.0.1', r));
    if (port || !BAD.has(srv.address().port)) break;
    await new Promise((r) => srv.close(r));
  }
  return { url: `http://127.0.0.1:${srv.address().port}`, calls, close: () => (srv.closeAllConnections(), new Promise((r) => srv.close(r))) };
}
