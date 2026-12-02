// Service worker do LIFTY — SÓ pra notificações na barra do Android (ver
// docs/context/chat-solicitacoes.md, "Notificação"). No Chrome do Android,
// `new Notification()` não existe: tem que ser `registration.showNotification`.
// Sem handler de `fetch` de propósito: não guarda cache nenhum do site (um
// cache aqui prenderia o tablet numa versão velha depois de atualizar).
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

// Tocar na notificação: traz o site pra frente e abre o chat.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const client = all[0];
    if (client) {
      await client.focus();
      client.postMessage({ type: 'open-chat' });
      return;
    }
    await self.clients.openWindow('/');
  })());
});
