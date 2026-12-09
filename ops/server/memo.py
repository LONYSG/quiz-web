#!/usr/bin/env python3
"""복붙용 메모장 — 한 쪽 · 글 한 덩이 (2026-12-09 · 찬종 "노트북에서 데스크탑 메모장 왔다갔다하기 귀찮다").

· 127.0.0.1 에서만 듣는다. 밖에서는 Cloudflare 터널의 길 규칙(/etc/cloudflared/config.yml 의 path)이 넘겨 준다.
· 주소가 곧 열쇠다: MEMO_PATH(짐작할 수 없는 긴 글 · 서버의 환경 파일에만 있고 저장소에는 없다) 밖의 길은 전부 404.
· 저장 = 파일 하나(MEMO_FILE). 마지막에 저장한 쪽이 이긴다. 비밀번호 · 비밀값은 여기 적지 않는다.
"""
import json
import os
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

BASE = os.environ["MEMO_PATH"].rstrip("/")  # 예: /memo-0123abcd…
FILE = os.environ.get("MEMO_FILE", "/var/lib/quizdojang-memo/memo.txt")
PORT = int(os.environ.get("MEMO_PORT", "4030"))
MAX = 300_000

PAGE = """<!doctype html>
<html lang="ko"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>메모</title>
<style>
html,body{height:100%;margin:0}
body{display:flex;flex-direction:column;font-family:'Malgun Gothic',system-ui,sans-serif;background:#fff8f0;color:#3a3156}
header{display:flex;align-items:center;gap:12px;padding:8px 12px;border-bottom:1.5px solid #e6dcf7;background:#fff}
header b{font-size:15px}
#st{font-size:13px;color:#746793;margin-left:auto}
button{font:inherit;font-size:13px;font-weight:700;padding:6px 14px;border-radius:999px;border:1.5px solid #e6dcf7;background:#f7f3ff;color:#3a3156;cursor:pointer}
textarea{flex:1;border:0;outline:0;resize:none;padding:14px;font:14px/1.6 Consolas,'D2Coding','Malgun Gothic',monospace;background:#fff;color:#2a2244;tab-size:2;white-space:pre;overflow:auto}
</style></head><body>
<header><b>메모</b><button id="wrap" type="button">줄 바꿈 켜기</button><button id="all" type="button">전체 복사</button><span id="st">불러오는 중</span></header>
<textarea id="t" spellcheck="false" autocomplete="off"></textarea>
<script>
const t=document.getElementById('t'),st=document.getElementById('st');
let ver=0,dirty=false,timer=null,saving=false;
const api=location.pathname.replace(/\\/$/,'')+'/data';
const say=s=>{st.textContent=s};
async function load(first){
  if(dirty||saving)return;
  try{const r=await fetch(api,{cache:'no-store'});const j=await r.json();
    if(dirty||saving)return;
    if(first||j.ver!==ver){const a=t.selectionStart,b=t.selectionEnd,sc=t.scrollTop;t.value=j.text;ver=j.ver;if(!first){t.selectionStart=a;t.selectionEnd=b;t.scrollTop=sc}}
    say('저장됨')}catch(e){say('연결 안 됨')}
}
async function save(){
  saving=true;const body=t.value;say('저장 중');
  try{const r=await fetch(api,{method:'POST',headers:{'content-type':'text/plain;charset=utf-8'},body});
    if(!r.ok)throw 0;const j=await r.json();ver=j.ver;if(t.value===body){dirty=false;say('저장됨')}else{timer=setTimeout(save,400)}
  }catch(e){say('저장 실패 — 다시 시도 중');timer=setTimeout(save,2000)}
  saving=false;
}
t.addEventListener('input',()=>{dirty=true;say('고치는 중');clearTimeout(timer);timer=setTimeout(save,600)});
document.getElementById('all').onclick=async()=>{try{await navigator.clipboard.writeText(t.value);say('전체 복사함')}catch(e){t.select();document.execCommand('copy');say('전체 복사함')}};
document.getElementById('wrap').onclick=e=>{const on=t.style.whiteSpace!=='pre-wrap';t.style.whiteSpace=on?'pre-wrap':'pre';e.target.textContent=on?'줄 바꿈 끄기':'줄 바꿈 켜기'};
load(true);setInterval(()=>load(false),3000);
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
</script></body></html>
"""


def read():
    try:
        with open(FILE, encoding="utf-8") as f:
            text = f.read()
        return text, int(os.stat(FILE).st_mtime_ns // 1_000_000)
    except FileNotFoundError:
        return "", 0


class H(BaseHTTPRequestHandler):
    server_version = "memo"
    sys_version = ""

    def log_message(self, *a):  # 주소(열쇠)를 기록에 남기지 않는다
        pass

    def send(self, code, ctype, body: bytes):
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Robots-Tag", "noindex, nofollow")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy", "default-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; frame-ancestors 'none'")
        self.end_headers()
        self.wfile.write(body)

    def path_only(self):
        return self.path.split("?", 1)[0].rstrip("/")

    def do_GET(self):
        p = self.path_only()
        if p == BASE:
            return self.send(200, "text/html; charset=utf-8", PAGE.encode())
        if p == BASE + "/data":
            text, ver = read()
            return self.send(200, "application/json; charset=utf-8", json.dumps({"text": text, "ver": ver}).encode())
        self.send(404, "text/plain; charset=utf-8", b"not found")

    def do_POST(self):
        if self.path_only() != BASE + "/data":
            return self.send(404, "text/plain; charset=utf-8", b"not found")
        try:
            n = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            n = -1
        if n < 0 or n > MAX:
            return self.send(413, "text/plain; charset=utf-8", b"too large")
        try:
            text = self.rfile.read(n).decode("utf-8")
        except UnicodeDecodeError:
            return self.send(400, "text/plain; charset=utf-8", b"bad text")
        tmp = FILE + ".tmp"
        with open(tmp, "w", encoding="utf-8", newline="") as f:
            f.write(text)
        os.replace(tmp, FILE)
        time.sleep(0.002)
        self.send(200, "application/json; charset=utf-8", json.dumps({"ver": read()[1]}).encode())


if __name__ == "__main__":
    os.makedirs(os.path.dirname(FILE), exist_ok=True)
    ThreadingHTTPServer(("127.0.0.1", PORT), H).serve_forever()
