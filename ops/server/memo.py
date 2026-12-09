#!/usr/bin/env python3
"""복붙용 메모장 — 한 쪽 · 글 한 덩이 (2026-12-09 · 찬종 "노트북에서 데스크탑 메모장 왔다갔다하기 귀찮다").

· 127.0.0.1 에서만 듣는다. 밖에서는 Cloudflare 터널의 길 규칙(/etc/cloudflared/config.yml 의 path)이 넘겨 준다.
· 들어오는 길 둘(둘 다 서버의 환경 파일에만 있고 저장소에는 없다):
  ① 암호 — memo.quizdojang.com 의 뿌리(/). 처음에 암호를 한 번 넣으면 그 브라우저는 쿠키로 기억한다. 다섯 번 틀리면 1분 막는다.
     암호는 찬종이 쪽의 [암호 바꾸기]로 직접 정한다 → 글 옆 pass.json 에 소금 친 해시로만 남는다(원문은 어디에도 없다 · 바꾸면 다른 브라우저는 다시 넣어야 한다).
     아직 한 번도 안 정했으면 환경 파일의 MEMO_PASS(처음 한 번용)가 암호다.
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
from urllib.parse import quote, unquote
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

BASE = os.environ.get("MEMO_PATH", "").rstrip("/")  # 예: /memo-0123abcd… (비면 옛 길 닫힘)
FILE = os.environ.get("MEMO_FILE", "/var/lib/quizdojang-memo/memo.txt")
PASS = os.environ.get("MEMO_PASS", "")  # 비면 뿌리 길 닫힘
FONT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "font.woff2")  # Pretendard Variable(사이트와 같은 글꼴 · 없으면 맑은 고딕)
PASSFILE = os.path.join(os.path.dirname(FILE), "pass.json")


def pass_state():
    try:
        with open(PASSFILE, encoding="utf-8") as f:
            return json.load(f)
    except (FileNotFoundError, ValueError):
        return None


def pass_on():
    return bool(pass_state() or PASS)


def pass_hash(pw, salt):
    return hashlib.pbkdf2_hmac("sha256", pw.encode("utf-8"), bytes.fromhex(salt), 200_000).hex()


def pass_ok(pw):
    st = pass_state()
    if st:
        return hmac.compare_digest(pass_hash(pw, st["salt"]), st["hash"])
    return bool(PASS) and hmac.compare_digest(pw.encode("utf-8"), PASS.encode("utf-8"))


def cookie_now():
    st = pass_state()
    key = bytes.fromhex(st["secret"]) if st else PASS.encode("utf-8")
    return hmac.new(key, b"quizdojang-memo-cookie-v1", hashlib.sha256).hexdigest() if (st or PASS) else ""


def pass_set(pw):
    salt = os.urandom(16).hex()
    st = {"salt": salt, "hash": pass_hash(pw, salt), "secret": os.urandom(32).hex()}
    tmp = PASSFILE + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(st, f)
    os.chmod(tmp, 0o600)
    os.replace(tmp, PASSFILE)


COOKIE_ATTR = "; Path=/; Max-Age=31536000; Secure; HttpOnly; SameSite=Strict"
LOCK = threading.Lock()
FAILS = []  # 틀린 시각들(초)

LOGIN = """<!doctype html>
<html lang="ko"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>메모</title>
<style>
@font-face{font-family:'Pretendard Variable';font-weight:45 920;font-display:swap;src:url('/font.woff2') format('woff2-variations')}
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;font-family:'Pretendard Variable','Malgun Gothic',system-ui,sans-serif;background:#fff8f0;color:#3a3156}
form{background:#fff;border:1.5px solid #e6dcf7;border-radius:20px;padding:15px;display:flex;gap:8px;align-items:center}
input{font:inherit;font-size:15px;padding:9px 12px;border-radius:12px;border:1.5px solid #e6dcf7;background:#f7f3ff;color:#3a3156;width:11em}
button{font:inherit;font-size:15px;font-weight:700;padding:8px 16px;border-radius:999px;border:1.5px solid #704aff;background:#704aff;color:#fff;cursor:pointer}
p{position:fixed;top:calc(50% + 44px);left:0;right:0;text-align:center;font-size:13.6px;font-weight:700;color:#db1038;margin:0}
</style></head><body>
<form method="post" action="/login"><input name="p" type="password" placeholder="암호" autofocus autocomplete="current-password"><button>열기</button></form>
<p>__MSG__</p>
</body></html>
"""
PORT = int(os.environ.get("MEMO_PORT", "4030"))
MAX = 300_000
FILES = os.path.join(os.path.dirname(FILE), "files")  # 붙인 파일(사진 등) — 지우면 그 자리에서 없어진다
FILE_MAX = 50 * 1024 * 1024  # 파일 하나
TOTAL_MAX = 500 * 1024 * 1024  # 전부 합쳐
TYPES = {"jpg": "image/jpeg", "jpeg": "image/jpeg", "png": "image/png", "gif": "image/gif", "webp": "image/webp",
         "pdf": "application/pdf", "txt": "text/plain; charset=utf-8", "log": "text/plain; charset=utf-8", "mp4": "video/mp4"}
IMG = ("jpg", "jpeg", "png", "gif", "webp")

PAGE = """<!doctype html>
<html lang="ko"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>메모</title>
<style>
@font-face{font-family:'Pretendard Variable';font-weight:45 920;font-style:normal;font-display:swap;src:url('/font.woff2') format('woff2-variations')}
html,body{height:100%;margin:0;overflow:hidden}
body{display:flex;flex-direction:column;font-family:'Pretendard Variable','Pretendard','Apple SD Gothic Neo','Malgun Gothic',system-ui,sans-serif;background:#fff8f0;color:#3a3156}
header{display:flex;align-items:center;gap:8px;padding:10px 16px;border-bottom:1.5px solid #e6dcf7;background:#fff;min-width:0}
header b{font-size:17px;font-weight:800;letter-spacing:-.01em;margin-right:4px}
#st{font-size:13.6px;font-weight:600;color:#746793;margin-left:auto;white-space:nowrap}
button{font:inherit;font-size:13.6px;font-weight:700;padding:6px 14px;border-radius:999px;border:1.5px solid #e6dcf7;background:#f7f3ff;color:#3a3156;cursor:pointer;white-space:nowrap}
main{flex:1;min-height:0;display:flex;justify-content:center;padding:14px 12px 12px}
textarea{flex:1;min-width:0;box-sizing:border-box;border:1.5px solid #e6dcf7;border-radius:20px;outline:0;resize:none;padding:20px 22px;font-family:inherit;font-size:16px;font-weight:500;line-height:1.75;letter-spacing:-.005em;background:#fff;color:#2a2244;tab-size:2;white-space:pre-wrap;overflow-wrap:anywhere;word-break:keep-all;overflow-x:hidden;overflow-y:auto;box-shadow:0 2px 0 rgba(138,107,255,.08),0 10px 26px rgba(90,64,160,.09)}
textarea:focus{border-color:#b9a6ff}
header{flex-wrap:wrap}
#fs{padding:10px 12px 0;max-height:34vh;overflow-y:auto;overflow-x:hidden}
#fl{display:flex;flex-wrap:wrap;gap:8px}
#fu{display:block;margin:6px 4px 0;font-size:12.5px;font-weight:600;color:#746793}
.f{display:flex;align-items:center;gap:8px;max-width:100%;min-width:0;box-sizing:border-box;padding:6px 6px 6px 8px;border:1.5px solid #e6dcf7;border-radius:12px;background:#fff}
.f a{display:flex;align-items:center;gap:8px;min-width:0;color:inherit;text-decoration:none}
.f img,.f i{flex:0 0 auto;width:44px;height:44px;border-radius:8px;object-fit:cover;background:#f7f3ff}
.f i{display:flex;align-items:center;justify-content:center;font-style:normal;font-size:11.5px;font-weight:800;color:#746793;text-transform:uppercase}
.f span{min-width:0;display:flex;flex-direction:column;line-height:1.35}
.f b{font-size:13.6px;font-weight:700;max-width:16em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.f small{font-size:12px;font-weight:600;color:#746793}
.f button{flex:0 0 auto;width:32px;height:32px;padding:0;border-radius:50%;font-size:14px;line-height:1}
.f button:hover{border-color:#db1038;color:#db1038}
body.drag textarea{border-color:#704aff;border-style:dashed}
@media (max-width:520px){main{padding:8px}textarea{padding:14px;font-size:15px;border-radius:14px}header{padding:8px 10px}}
dialog{border:1.5px solid #e6dcf7;border-radius:20px;padding:15px;color:#3a3156}
dialog::backdrop{background:rgba(20,16,40,.45)}
dialog form{display:flex;flex-direction:column;gap:12px;width:15em}
dialog input{font:inherit;font-size:15px;padding:9px 12px;border-radius:12px;border:1.5px solid #e6dcf7;background:#f7f3ff;color:#3a3156}
dialog div{display:flex;gap:8px}dialog div button{flex:1;font-size:15px;padding:8px 16px}
#po{background:#704aff;border-color:#704aff;color:#fff}
#pm{font-size:13.6px;font-weight:700;color:#db1038;min-height:1.4em}
</style></head><body>
<header><b>메모</b><button id="up" type="button">파일 올리기</button><input id="fi" type="file" multiple hidden><button id="all" type="button">전체 복사</button><button id="pw" type="button">암호 바꾸기</button><span id="st">불러오는 중</span></header>
<section id="fs" hidden><div id="fl"></div><span id="fu"></span></section>
<main><textarea id="t" spellcheck="false" autocomplete="off"></textarea></main>
<dialog id="dlg"><form id="pf" method="dialog"><b>암호 바꾸기</b>
<input id="p1" type="password" placeholder="새 암호" autocomplete="new-password">
<input id="p2" type="password" placeholder="한 번 더" autocomplete="new-password">
<span id="pm"></span>
<div><button type="button" id="pc">취소</button><button type="submit" id="po">바꾸기</button></div></form></dialog>
<script>
const t=document.getElementById('t'),st=document.getElementById('st');
let ver=0,dirty=false,timer=null,saving=false;
const base=location.pathname.replace(/\\/$/,''),api=base+'/data';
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
const dlg=document.getElementById('dlg'),p1=document.getElementById('p1'),p2=document.getElementById('p2'),pm=document.getElementById('pm');
document.getElementById('pw').onclick=()=>{p1.value=p2.value='';pm.textContent='';dlg.showModal();p1.focus()};
document.getElementById('pc').onclick=()=>dlg.close();
document.getElementById('pf').addEventListener('submit',async e=>{e.preventDefault();
  if(p1.value!==p2.value){pm.textContent='두 칸이 다릅니다.';return}
  try{const r=await fetch(api.replace(/data$/,'pass'),{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({new:p1.value})});const j=await r.json();
    if(!r.ok){pm.textContent=j.error||'바꾸지 못했습니다.';return}
    dlg.close();say('암호를 바꿨습니다')}catch(x){pm.textContent='연결 안 됨'}});
const fs=document.getElementById('fs'),fl=document.getElementById('fl'),fu=document.getElementById('fu'),fi=document.getElementById('fi');
const mb=n=>n<1024*1024?Math.max(1,Math.round(n/1024))+'KB':(n/1048576).toFixed(1)+'MB';
let fkey='';
function draw(j){
  const key=JSON.stringify(j.files.map(f=>f.name));
  fu.textContent='파일 '+j.files.length+'개 · '+mb(j.total)+' / '+mb(j.max)+' (하나 '+mb(j.one)+'까지 · ✕ 를 누르면 바로 지워집니다)';
  fs.hidden=!j.files.length;
  if(key===fkey)return;fkey=key;fl.textContent='';
  for(const f of j.files){
    const d=document.createElement('div');d.className='f';
    const a=document.createElement('a');a.href=base+'/f/'+encodeURIComponent(f.name);a.target='_blank';a.rel='noopener';
    let th;if(f.img){th=document.createElement('img');th.src=a.href;th.alt='';th.loading='lazy'}else{th=document.createElement('i');th.textContent=(f.label.includes('.')?f.label.split('.').pop():'파일').slice(0,4)}
    const sp=document.createElement('span'),b=document.createElement('b'),sm=document.createElement('small');b.textContent=f.label;b.title=f.label;sm.textContent=mb(f.size);sp.append(b,sm);a.append(th,sp);
    const x=document.createElement('button');x.type='button';x.textContent='✕';x.title='지우기';x.setAttribute('aria-label',f.label+' 지우기');
    x.onclick=async()=>{x.disabled=true;try{const r=await fetch(base+'/del',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:f.name})});draw(await r.json());say('지웠습니다')}catch(e){x.disabled=false;say('지우지 못했습니다')}};
    d.append(a,x);fl.append(d);
  }
}
async function files(){try{const r=await fetch(base+'/files',{cache:'no-store'});if(r.ok)draw(await r.json())}catch(e){}}
async function upload(list){
  const arr=[...list];let i=0;
  for(const f of arr){i++;say('올리는 중 '+i+'/'+arr.length);
    try{const r=await fetch(base+'/upload',{method:'POST',headers:{'x-name':encodeURIComponent(f.name||('붙여넣기-'+Date.now()+'.png'))},body:f});const j=await r.json();
      if(!r.ok){say(j.error||'올리지 못했습니다');return}draw(j)}catch(e){say('올리지 못했습니다(연결)');return}}
  say('올렸습니다');
}
document.getElementById('up').onclick=()=>fi.click();
fi.onchange=()=>{if(fi.files.length)upload(fi.files);fi.value=''};
t.addEventListener('paste',e=>{const fsx=e.clipboardData&&e.clipboardData.files;if(fsx&&fsx.length){e.preventDefault();upload(fsx)}});
let dragN=0;
addEventListener('dragenter',e=>{if(e.dataTransfer&&[...e.dataTransfer.types].includes('Files')){dragN++;document.body.classList.add('drag')}});
addEventListener('dragleave',()=>{dragN=Math.max(0,dragN-1);if(!dragN)document.body.classList.remove('drag')});
addEventListener('dragover',e=>{if(e.dataTransfer&&[...e.dataTransfer.types].includes('Files'))e.preventDefault()});
addEventListener('drop',e=>{if(e.dataTransfer&&e.dataTransfer.files.length){e.preventDefault();dragN=0;document.body.classList.remove('drag');upload(e.dataTransfer.files)}});
load(true);setInterval(()=>load(false),3000);files();setInterval(files,4000);
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
</script></body></html>
"""


def ext_of(name):
    return name.rsplit(".", 1)[-1].lower() if "." in name else ""


def file_list():
    out, total = [], 0
    try:
        names = os.listdir(FILES)
    except FileNotFoundError:
        names = []
    for n in names:
        if n.endswith(".part"):
            continue
        st = os.stat(os.path.join(FILES, n))
        total += st.st_size
        out.append({"name": n, "label": n.split("_", 1)[1] if "_" in n else n, "size": st.st_size, "at": int(st.st_mtime), "img": ext_of(n) in IMG})
    out.sort(key=lambda x: (x["at"], x["name"]))
    return {"files": out, "total": total, "max": TOTAL_MAX, "one": FILE_MAX}


def safe_name(raw):
    keep = "".join(c if (c.isalnum() or c in ".-()") else "_" for c in raw.strip())
    keep = keep.strip("._") or "file"
    if len(keep) > 80:
        e = ext_of(keep)
        keep = keep[:70] + ("." + e if e and len(e) <= 5 else "")
    return keep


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
        self.send_header("Content-Security-Policy", "default-src 'self'; font-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; frame-ancestors 'none'; form-action 'self'")
        self.end_headers()
        self.wfile.write(body)

    def path_only(self):
        return self.path.split("?", 1)[0].rstrip("/")

    def authed(self):
        want = cookie_now()
        if not want:
            return False
        for part in self.headers.get("Cookie", "").split(";"):
            k, _, v = part.strip().partition("=")
            if k == "memo" and hmac.compare_digest(v, want):
                return True
        return False

    def where(self):
        """이 요청이 어느 길인가: 'page' · 'data' · 'pass' · 'files' · 'upload' · 'del' · 'file' · 'login' · 'need'(암호 필요) · None(404).
        옛 긴 길(BASE 아래)은 암호 없이, 뿌리 길은 쿠키가 있어야."""
        p = self.path_only()
        if p == "/font.woff2":
            return "font"
        if BASE and (p == BASE or p.startswith(BASE + "/")):
            sub, free = p[len(BASE):], True
        elif pass_on():
            sub, free = p, False
        else:
            return None
        table = {"": "page", "/data": "data", "/pass": "pass", "/files": "files", "/upload": "upload", "/del": "del"}
        kind = table.get(sub)
        if kind is None and sub.startswith("/f/"):
            kind = "file"
            self.fname = unquote(sub[3:])
        if not free:
            if sub == "/login":
                return "login"
            if kind is None:
                return None
            if not self.authed():
                return "need"
        return kind

    def login_page(self, msg="", code=200):
        self.send(code, "text/html; charset=utf-8", LOGIN.replace("__MSG__", msg).encode())

    def do_GET(self):
        w = self.where()
        if w == "font":
            try:
                with open(FONT, "rb") as f:
                    body = f.read()
            except FileNotFoundError:
                return self.send(404, "text/plain; charset=utf-8", b"not found")
            self.send_response(200)
            self.send_header("Content-Type", "font/woff2")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "public, max-age=31536000, immutable")
            self.end_headers()
            self.wfile.write(body)
            return
        if w == "page":
            return self.send(200, "text/html; charset=utf-8", PAGE.encode())
        if w == "data":
            text, ver = read()
            return self.send(200, "application/json; charset=utf-8", json.dumps({"text": text, "ver": ver}).encode())
        if w == "files":
            return self.send(200, "application/json; charset=utf-8", json.dumps(file_list()).encode())
        if w == "file":
            return self.send_file()
        if w in ("upload", "del"):
            return self.send(405, "text/plain; charset=utf-8", b"post only")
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

    def send_file(self):
        name = getattr(self, "fname", "")
        try:
            names = os.listdir(FILES)
        except FileNotFoundError:
            names = []
        if name not in names or name.endswith(".part"):  # 목록에 있는 이름만 — 길을 거슬러 올라가는 이름은 여기서 걸린다
            return self.send(404, "text/plain; charset=utf-8", b"not found")
        path = os.path.join(FILES, name)
        e = ext_of(name)
        label = name.split("_", 1)[1] if "_" in name else name
        self.send_response(200)
        self.send_header("Content-Type", TYPES.get(e, "application/octet-stream"))
        self.send_header("Content-Length", str(os.path.getsize(path)))
        self.send_header("Content-Disposition", ("inline" if e in TYPES else "attachment") + "; filename*=UTF-8''" + quote(label))
        self.send_header("Cache-Control", "private, max-age=3600")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Robots-Tag", "noindex, nofollow")
        self.send_header("Content-Security-Policy", "default-src 'none'; sandbox")  # 올린 파일이 이 주소에서 스크립트로 돌지 못하게
        self.end_headers()
        with open(path, "rb") as f:
            while True:
                buf = f.read(256 * 1024)
                if not buf:
                    break
                self.wfile.write(buf)

    def do_upload(self):
        try:
            n = int(self.headers.get("Content-Length", ""))
        except ValueError:
            return self.send(411, "application/json; charset=utf-8", json.dumps({"error": "크기를 알 수 없습니다."}).encode())
        if n <= 0:
            return self.send(400, "application/json; charset=utf-8", json.dumps({"error": "빈 파일입니다."}).encode())
        if n > FILE_MAX:
            self.close_connection = True
            return self.send(413, "application/json; charset=utf-8", json.dumps({"error": "파일 하나는 50MB 까지입니다."}).encode())
        if file_list()["total"] + n > TOTAL_MAX:
            self.close_connection = True
            return self.send(413, "application/json; charset=utf-8", json.dumps({"error": "자리가 모자랍니다(전부 500MB 까지). 안 쓰는 파일을 지워 주세요."}).encode())
        os.makedirs(FILES, exist_ok=True)
        name = os.urandom(4).hex() + "_" + safe_name(unquote(self.headers.get("X-Name", "file")))
        tmp = os.path.join(FILES, name + ".part")
        left = n
        try:
            with open(tmp, "wb") as f:
                while left > 0:
                    buf = self.rfile.read(min(left, 256 * 1024))
                    if not buf:
                        break
                    f.write(buf)
                    left -= len(buf)
            if left:
                raise IOError("끊김")
            os.replace(tmp, os.path.join(FILES, name))
        except Exception:
            try:
                os.remove(tmp)
            except FileNotFoundError:
                pass
            self.close_connection = True
            return self.send(400, "application/json; charset=utf-8", json.dumps({"error": "올리다가 끊겼습니다."}).encode())
        self.send(200, "application/json; charset=utf-8", json.dumps(file_list()).encode())

    def do_del(self):
        try:
            n = int(self.headers.get("Content-Length", "0"))
            name = json.loads(self.rfile.read(min(max(n, 0), 2000)).decode("utf-8")).get("name", "")
        except (ValueError, AttributeError):
            name = ""
        try:
            names = os.listdir(FILES)
        except FileNotFoundError:
            names = []
        if isinstance(name, str) and name in names:
            os.remove(os.path.join(FILES, name))  # 그 자리에서 지운다(휴지통 없음)
        self.send(200, "application/json; charset=utf-8", json.dumps(file_list()).encode())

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
            ok = pass_ok(got)
            if not ok:
                FAILS.append(now)
        if not ok:
            time.sleep(0.5)
            return self.login_page("암호가 다릅니다.", 401)
        self.send_response(303)
        self.send_header("Location", "/")
        self.send_header("Set-Cookie", "memo=" + cookie_now() + COOKIE_ATTR)
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_pass(self):
        try:
            n = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            n = -1
        if n < 0 or n > 2000:
            return self.send(413, "text/plain; charset=utf-8", b"too large")
        try:
            new = json.loads(self.rfile.read(n).decode("utf-8")).get("new", "")
        except (ValueError, AttributeError):
            new = ""
        if not isinstance(new, str) or len(new) < 4 or len(new) > 200:
            return self.send(400, "application/json; charset=utf-8", json.dumps({"error": "암호는 네 글자 이상이어야 합니다."}).encode())
        with LOCK:
            pass_set(new)
        body = b'{"ok": true}'
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Set-Cookie", "memo=" + cookie_now() + COOKIE_ATTR)  # 바꾼 이 브라우저는 그대로 들어와 있다
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        w = self.where()
        if w == "login":
            return self.do_login()
        if w == "need":
            return self.send(401, "text/plain; charset=utf-8", b"login")
        if w == "pass":
            return self.do_pass()
        if w == "upload":
            return self.do_upload()
        if w == "del":
            return self.do_del()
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
    os.makedirs(FILES, exist_ok=True)
    for _n in os.listdir(FILES):  # 올리다 만 조각
        if _n.endswith(".part"):
            os.remove(os.path.join(FILES, _n))
    ThreadingHTTPServer(("127.0.0.1", PORT), H).serve_forever()
