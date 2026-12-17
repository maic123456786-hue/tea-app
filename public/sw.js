self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { body: event.data ? event.data.text() : '' };
  }

  const title = payload.title || '茶窝';
  const options = {
    body: payload.body || '有一条新的主动消息',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    tag: payload.sessionId ? `tea-session-${payload.sessionId}` : 'tea-proactive-message',
    renotify: true,
    data: {
      url: payload.url || (payload.sessionId ? `/?session=${payload.sessionId}` : '/'),
    },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = new URL(event.notification.data?.url || '/', self.location.origin).href;
  event.waitUntil((async () => {
    const windows = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windows) {
      if ('navigate' in client) {
        await client.navigate(targetUrl);
        return client.focus();
      }
    }
    return clients.openWindow(targetUrl);
  })());
});
