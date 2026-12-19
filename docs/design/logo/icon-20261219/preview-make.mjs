import { writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const G = '<defs><linearGradient id="qd" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8a6bff"/><stop offset="1" stop-color="#ff7eb3"/></linearGradient></defs>';
const Q = '<circle cx="236" cy="236" r="74" fill="none" stroke="#fff" stroke-width="42"/><line x1="286" y1="286" x2="322" y2="322" stroke="#fff" stroke-width="36" stroke-linecap="round"/><circle cx="338" cy="338" r="32" fill="#fff"/>';
const LOGO = (sw) => `<g transform="rotate(-6 256 256)"><rect x="66" y="66" width="380" height="380" rx="118" fill="url(#qd)"/><rect x="100" y="100" width="312" height="312" rx="88" fill="none" stroke="#fff" stroke-width="${sw}"/>${Q}</g>`;
const svg = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${G}${inner}</svg>`;
const sc = (k, inner, cx = 256, cy = 256) => `<g transform="translate(${cx} ${cy}) scale(${k}) translate(${-cx} ${-cy})">${inner}</g>`;
const icons = {
  now: { name: '지금', app: svg(LOGO(12)), bg: null, tab: svg(LOGO(20)) },
  A: { name: '안 A — 바탕을 꽉 채우고 Q 만 크게', app: svg(`<rect width="512" height="512" fill="url(#qd)"/>${sc(1.3, `<g transform="translate(-6 -6)">${Q}</g>`)}`), bg: 'full', tab: svg(sc(1.2, LOGO(22))) },
  B: { name: '안 B — 바탕을 꽉 채우고 흰 테두리 + Q', app: svg(`<rect width="512" height="512" fill="url(#qd)"/>${sc(1.06, `<g transform="rotate(-6 256 256)"><rect x="100" y="100" width="312" height="312" rx="88" fill="none" stroke="#fff" stroke-width="14"/>${Q}</g>`)}`), bg: 'full', tab: svg(sc(1.2, LOGO(22))) },
  C: { name: '안 C — 흰 바탕에 지금 로고를 크게', app: svg(`<rect width="512" height="512" fill="#fff"/>${sc(1.12, LOGO(12))}`), bg: 'full', tab: svg(sc(1.2, LOGO(22))) },
};
const uri = (s) => 'data:image/svg+xml;base64,' + Buffer.from(s).toString('base64');
for (const [k, v] of Object.entries(icons)) { writeFileSync(`app-${k}.svg`, v.app); writeFileSync(`tab-${k}.svg`, v.tab); }
const ios = (v, s) => `<div style="width:${s}px;height:${s}px;border-radius:${s * 0.225}px;overflow:hidden;background:${v.bg ? '#fff' : '#000'}"><img src="${uri(v.app)}" width="${s}" height="${s}"></div>`;
const and = (v, s) => v.bg
  ? `<div style="width:${s}px;height:${s}px;border-radius:50%;overflow:hidden"><img src="${uri(v.app)}" width="${s}" height="${s}"></div>`
  : `<div style="width:${s}px;height:${s}px;border-radius:50%;overflow:hidden;background:#fff;display:flex;align-items:center;justify-content:center"><img src="${uri(v.app)}" width="${s * 0.7}" height="${s * 0.7}"></div>`;
const tab = (v, dark) => `<div style="display:flex;align-items:center;gap:8px;padding:8px 14px;border-radius:10px 10px 0 0;background:${dark ? '#35363a' : '#fff'};color:${dark ? '#e8eaed' : '#202124'};font:13px 'Malgun Gothic';width:200px"><img src="${uri(v.tab)}" width="16" height="16">퀴즈도장</div>`;
const bm = (v) => `<div style="display:flex;flex-direction:column;align-items:center;gap:6px;font:12px 'Malgun Gothic';color:#fff"><div style="width:48px;height:48px;border-radius:50%;background:#3c4043;display:flex;align-items:center;justify-content:center"><img src="${uri(v.tab)}" width="24" height="24"></div>퀴즈도장</div>`;
const cell = (t, h) => `<div style="display:flex;flex-direction:column;gap:10px;align-items:flex-start"><div style="font:13px 'Malgun Gothic';color:#9aa0b4">${t}</div><div style="display:flex;gap:16px;align-items:flex-end">${h}</div></div>`;
const wall = 'background:linear-gradient(135deg,#2b3a67,#6b4f9a 60%,#c96a8f);padding:14px;border-radius:14px;display:flex;gap:16px;align-items:flex-end';
const row = (v) => `<div style="margin-bottom:26px"><div style="font:700 22px 'Malgun Gothic';color:#fff;margin-bottom:12px">${v.name}</div><div style="display:flex;gap:44px;align-items:flex-end">
${cell('아이폰 홈 화면 (크게 · 실제 크기)', `<div style="${wall}">${ios(v, 120)}${ios(v, 60)}</div>`)}
${cell('안드로이드 홈 화면 (크게 · 실제 크기)', `<div style="${wall}">${and(v, 120)}${and(v, 54)}</div>`)}
${cell('PC 탭 (밝게 · 어둡게)', `<div style="display:flex;gap:10px;background:#dee1e6;padding:8px 8px 0;border-radius:8px">${tab(v, false)}${tab(v, true)}</div>`)}
${cell('크롬 새 탭 바로가기 · 탭 아이콘 확대', `<div style="background:#202124;padding:12px 18px;border-radius:10px">${bm(v)}</div><img src="${uri(v.tab)}" width="96" height="96" style="background:#fff;border-radius:8px">`)}
</div></div>`;
writeFileSync('sheet.html', `<!doctype html><html><body style="margin:0;background:#16171d;padding:28px;width:1400px">${Object.values(icons).map(row).join('')}</body></html>`);
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--window-size=1456,1010', '--screenshot=' + process.cwd() + '/icon-sheet.png', 'file:///' + process.cwd().split(String.fromCharCode(92)).join('/') + '/sheet.html']);
console.log('ok');
