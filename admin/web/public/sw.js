// ★ R148 1부 D — 관리 페이지 서비스 워커: **알림만**(push · notificationclick) — fetch 를 가로채지 않는다(화면을 캐시하지 않는다 · 모든 응답 no-store 그대로)
// 알림 내용은 서버가 암호로 싸서 보낸 JSON 한 줄 { title, body, url, tag } — 글로만 쓴다(HTML 아님)
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
const safeUrl = (u) => (typeof u === 'string' && /^\/[A-Za-z0-9/_?=&#.-]*$/.test(u) ? u : '/');
self.addEventListener('push', (e) => {
  let d = {};
  try {
    d = e.data ? e.data.json() : {};
  } catch {
    d = { body: e.data ? e.data.text() : '' };
  }
  const title = String(d.title || '퀴즈도장 관리').slice(0, 60);
  const body = String(d.body || '새 알림이 있어요').slice(0, 200);
  e.waitUntil(self.registration.showNotification(title, { body, tag: String(d.tag || 'qa').slice(0, 60), renotify: true, icon: '/icon-192.png', badge: '/favicon-32.png', data: { url: safeUrl(d.url), id: d.id || null } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = safeUrl(e.notification.data && e.notification.data.url);
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if (new URL(c.url).origin === self.location.origin && 'focus' in c) {
          c.postMessage({ type: 'qa:open', url });
          return c.focus();
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});
