// =============================================================================
// ★ R148 1부 D — 웹 푸시 보내기(새 의존성 없이 node:crypto 만) — docs/32 "알림"
//   ① VAPID(RFC 8292): ES256 JWT { aud: 푸시 서비스 origin, exp: 12시간, sub: mailto } · 머리 "Authorization: vapid t=…, k=…"
//   ② 내용 암호(RFC 8291 · aes128gcm · RFC 8188): 임시 P-256 열쇠 ECDH + auth 비밀 → HKDF → AES-128-GCM 한 덩어리
//   ③ 구독 주소는 https + 알려진 푸시 서비스 호스트만(SSRF 막기) — 시험만 ADMIN_PUSH_TEST_HOSTS(예 127.0.0.1:4199 · http 허용)
//   VAPID 열쇠는 설치 스크립트가 서버에서 만든다(/etc/quizdojang/admin.env 의 ADMIN_VAPID_PUBLIC · ADMIN_VAPID_PRIVATE · 저장소 · 보고에 찍지 않는다)
// =============================================================================
import { createCipheriv, createECDH, createHmac, createPrivateKey, randomBytes, sign as edSign } from 'node:crypto';
import http from 'node:http';
import https from 'node:https';

export const b64u = (b: Buffer): string => b.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const unb64u = (s: string): Buffer => Buffer.from(String(s).replace(/-/g, '+').replace(/_/g, '/'), 'base64');

/** 알려진 푸시 서비스(브라우저가 주는 구독 주소의 호스트) — 그 밖은 저장하지 않는다 */
const PUSH_HOSTS: RegExp[] = [
  /^fcm\.googleapis\.com$/, // 크롬 · 엣지(안드로이드 · PC)
  /^android\.googleapis\.com$/,
  /^updates\.push\.services\.mozilla\.com$/, // 파이어폭스
  /^web\.push\.apple\.com$/, // 사파리(아이폰은 홈 화면에 추가한 뒤)
  /^[a-z0-9-]+\.notify\.windows\.com$/, // 엣지(옛 WNS)
  /^[a-z0-9-]+\.push\.apple\.com$/,
];

export interface PushSub {
  endpoint: string;
  p256dh: string;
  auth: string;
}

/** 구독 검사 — 문제 글(사람에게) 또는 null */
export function subProblem(s: unknown, testHosts: string[] = []): string | null {
  const x = s as Partial<PushSub> | null;
  if (!x || typeof x !== 'object') return '구독 꼴이 아니에요';
  if (typeof x.endpoint !== 'string' || x.endpoint.length > 1000) return '구독 주소가 없어요';
  let u: URL;
  try {
    u = new URL(x.endpoint);
  } catch {
    return '구독 주소가 틀렸어요';
  }
  const test = testHosts.includes(u.host);
  if (!test && u.protocol !== 'https:') return '구독 주소는 https 여야 해요';
  if (!test && (u.port !== '' || !PUSH_HOSTS.some((re) => re.test(u.hostname)))) return '알려진 푸시 서비스가 아니에요';
  if (u.username || u.password) return '구독 주소가 틀렸어요';
  if (typeof x.p256dh !== 'string' || unb64u(x.p256dh).length !== 65 || unb64u(x.p256dh)[0] !== 4) return '구독 열쇠가 틀렸어요';
  if (typeof x.auth !== 'string' || unb64u(x.auth).length !== 16) return '구독 열쇠가 틀렸어요';
  return null;
}

/** VAPID 열쇠 한 쌍 만들기(설치 스크립트 · 시험) — 공개 = 비압축 65바이트 b64u · 비밀 = d 32바이트 b64u */
export function makeVapidKeys(): { publicKey: string; privateKey: string } {
  const e = createECDH('prime256v1');
  e.generateKeys();
  return {
    publicKey: b64u(e.getPublicKey()),
    privateKey: b64u(e.getPrivateKey()),
  };
}

function vapidPrivate(pub: string, priv: string) {
  const p = unb64u(pub);
  return createPrivateKey({
    key: {
      kty: 'EC',
      crv: 'P-256',
      d: priv,
      x: b64u(p.subarray(1, 33)),
      y: b64u(p.subarray(33, 65)),
    },
    format: 'jwk',
  });
}

export function vapidHeader(endpoint: string, pub: string, priv: string, subject: string, now = Date.now()): string {
  const aud = new URL(endpoint).origin;
  const head = b64u(Buffer.from(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const body = b64u(
    Buffer.from(
      JSON.stringify({
        aud,
        exp: Math.floor(now / 1000) + 12 * 3600,
        sub: subject,
      }),
    ),
  );
  const sig = edSign('sha256', Buffer.from(`${head}.${body}`), {
    key: vapidPrivate(pub, priv),
    dsaEncoding: 'ieee-p1363',
  });
  return `vapid t=${head}.${body}.${b64u(sig)}, k=${pub}`;
}

const hmac = (key: Buffer, data: Buffer): Buffer => createHmac('sha256', key).update(data).digest();

/** RFC 8291 — 받는 쪽 공개 열쇠(p256dh) · auth 비밀로 내용을 싼다(한 덩어리 · rs 4096) */
export function encrypt(plain: Buffer, sub: PushSub, fixed?: { salt: Buffer; ephPriv: Buffer }): Buffer {
  const uaPub = unb64u(sub.p256dh);
  const authSecret = unb64u(sub.auth);
  const e = createECDH('prime256v1');
  if (fixed) e.setPrivateKey(fixed.ephPriv);
  else e.generateKeys();
  const asPub = e.getPublicKey();
  const shared = e.computeSecret(uaPub);
  const prkKey = hmac(authSecret, shared);
  const ikm = hmac(prkKey, Buffer.concat([Buffer.from('WebPush: info\0'), uaPub, asPub, Buffer.from([1])]));
  const salt = fixed?.salt ?? randomBytes(16);
  const prk = hmac(salt, ikm);
  const cek = hmac(prk, Buffer.from('Content-Encoding: aes128gcm\0\x01', 'binary')).subarray(0, 16);
  const nonce = hmac(prk, Buffer.from('Content-Encoding: nonce\0\x01', 'binary')).subarray(0, 12);
  const c = createCipheriv('aes-128-gcm', cek, nonce);
  const body = Buffer.concat([c.update(Buffer.concat([plain, Buffer.from([2])])), c.final(), c.getAuthTag()]);
  const rs = Buffer.alloc(4);
  rs.writeUInt32BE(4096);
  return Buffer.concat([salt, rs, Buffer.from([asPub.length]), asPub, body]);
}

export interface PushResult {
  status: number;
  /** 구독이 죽었다(404 · 410) — 지운다 */
  gone: boolean;
}

/** 한 기기로 보내기 — 응답 코드만 본다(본문은 읽고 버림) */
export function sendPush(sub: PushSub, payload: object, vapid: { publicKey: string; privateKey: string; subject: string }, ttlSec = 24 * 3600): Promise<PushResult> {
  const body = encrypt(Buffer.from(JSON.stringify(payload)), sub);
  const u = new URL(sub.endpoint);
  const lib = u.protocol === 'http:' ? http : https;
  return new Promise((resolve) => {
    const req = lib.request(
      u,
      {
        method: 'POST',
        timeout: 15_000,
        headers: {
          Authorization: vapidHeader(sub.endpoint, vapid.publicKey, vapid.privateKey, vapid.subject),
          TTL: String(ttlSec),
          Urgency: 'high',
          'Content-Type': 'application/octet-stream',
          'Content-Encoding': 'aes128gcm',
          'Content-Length': String(body.length),
        },
      },
      (res) => {
        res.resume();
        const s = res.statusCode ?? 0;
        resolve({ status: s, gone: s === 404 || s === 410 });
      },
    );
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', () => resolve({ status: 0, gone: false }));
    req.end(body);
  });
}
