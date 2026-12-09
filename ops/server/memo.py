#!/usr/bin/env python3
"""복붙용 메모장 — 한 쪽 · 글 한 덩이 (2026-12-09 · 찬종 "노트북에서 데스크탑 메모장 왔다갔다하기 귀찮다").

· 127.0.0.1 에서만 듣는다. 밖에서는 Cloudflare 터널의 길 규칙(/etc/cloudflared/config.yml 의 path)이 넘겨 준다.
· 들어오는 길 둘(둘 다 서버의 환경 파일에만 있고 저장소에는 없다):
  ① MEMO_PASS — memo.quizdojang.com 의 뿌리(/). 처음에 암호를 한 번 넣으면 그 브라우저는 쿠키로 기억한다. 다섯 번 틀리면 1분 막는다.
  ② MEMO_PATH — 짐작할 수 없는 긴 길(암호 없이 · 옮기는 동안만 남겨 둔 옛 길 · 비우면 닫힌다).
  그 밖의 길은 전부 404.
· 저장 = 파일 하나(MEMO_FILE). 마지막에 저장한 쪽이 이긴다. 비밀번호 · 비밀값은 여기 적지 않는다.
"""
import hashlib
import hmac
import json
import os
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

BASE = os.environ.get("MEMO_PATH", "").rstrip("/")  # 예: /memo-0123abcd… (비면 옛 길 닫힘)
PASS = os.environ.get("MEMO_PASS", "")  # 비면 뿌리 길 닫힘
COOKIE = hmac.new(PASS.encode(), b"quizdojang-memo-cookie-v1", hashlib.sha256).hexdigest() if PASS else ""
LOCK = threading.Lock()
FAILS = []  # 틀린 시각들(초)

LOGIN = """<!doctype html>
<html lang="ko"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>메모</title>
<style>
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;font-family:'Malgun Gothic',system-ui,sans-serif;background:#fff8f0;color:#3a3156}
form{background:#fff;border:1.5px solid #e6dcf7;border-radius:20px;padding:15px;display:flex;gap:8px;align-items:center}
input{font:inherit;font-size:15px;padding:9px 12px;border-radius:12px;border:1.5px solid #e6dcf7;background:#f7f3ff;color:#3a3156;width:11em}
button{font:inherit;font-size:15px;font-weight:700;padding:8px 16px;border-radius:999px;border:1.5px solid #704aff;background:#704aff;color:#fff;cursor:pointer}
p{position:fixed;top:calc(50% + 44px);left:0;right:0;text-align:center;font-size:13.6px;font-weight:700;color:#db1038;margin:0}
</style></head><body>
<form method="post" action="/login"><input name="p" type="password" placeholder="암호" autofocus autocomplete="current-password"><button>열기</button></form>
<p>__MSG__</p>
</body></html>
"""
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
  try{const r=await fetch(api,{cache:'no-store'});if(r.status===401){location.reload();return}const j=await r.json();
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
        self.send_header("Content-Security-Policy", "default-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; frame-ancestors 'none'; form-action 'self'")
        self.end_headers()
        self.wfile.write(body)

    def path_only(self):
        return self.path.split("?", 1)[0].rstrip("/")

    def authed(self):
        if not PASS:
            return False
        for part in self.headers.get("Cookie", "").split(";"):
            k, _, v = part.strip().partition("=")
            if k == "memo" and hmac.compare_digest(v, COOKIE):
                return True
        return False

    def where(self):
        """이 요청이 어느 길인가: 'page' · 'data' · 'login' · None(404). 옛 긴 길은 암호 없이, 뿌리 길은 쿠키가 있어야."""
        p = self.path_only()
        if BASE and p == BASE:
            return "page"
        if BASE and p == BASE + "/data":
            return "data"
        if PASS and p in ("", "/data", "/login"):
            if p == "/login":
                return "login"
            if not self.authed():
                return "need"
            return "page" if p == "" else "data"
        return None

    def login_page(self, msg="", code=200):
        self.send(code, "text/html; charset=utf-8", LOGIN.replace("__MSG__", msg).encode())

    def do_GET(self):
        w = self.where()
        if w == "page":
            return self.send(200, "text/html; charset=utf-8", PAGE.encode())
        if w == "data":
            text, ver = read()
            return self.send(200, "application/json; charset=utf-8", json.dumps({"text": text, "ver": ver}).encode())
        if w == "need":
            if self.path_only() == "":
                return self.login_page()
            return self.send(401, "text/plain; charset=utf-8", b"login")
        if w == "login":
            self.send_response(303)
            self.send_header("Location", "/")
            self.send_header("Content-Length", "0")
            self.end_headers()
            return
        self.send(404, "text/plain; charset=utf-8", b"not found")

    def do_login(self):
        try:
            n = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            n = -1
        if n < 0 or n > 2000:
            return self.send(413, "text/plain; charset=utf-8", b"too large")
        from urllib.parse import parse_qs
        got = parse_qs(self.rfile.read(n).decode("utf-8", "replace")).get("p", [""])[0]
        now = time.time()
        with LOCK:
            FAILS[:] = [t for t in FAILS if now - t < 60]
            if len(FAILS) >= 5:
                return self.login_page("여러 번 틀렸습니다. 1분 뒤에 다시 해 주세요.", 429)
            ok = hmac.compare_digest(got.encode(), PASS.encode())
            if not ok:
                FAILS.append(now)
        if not ok:
            time.sleep(0.5)
            return self.login_page("암호가 다릅니다.", 401)
        self.send_response(303)
        self.send_header("Location", "/")
        self.send_header("Set-Cookie", "memo=" + COOKIE + "; Path=/; Max-Age=31536000; Secure; HttpOnly; SameSite=Strict")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_POST(self):
        w = self.where()
        if w == "login":
            return self.do_login()
        if w == "need":
            return self.send(401, "text/plain; charset=utf-8", b"login")
        if w != "data":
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
