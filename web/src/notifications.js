// Notificações na barra do Android (ver docs/context/chat-solicitacoes.md,
// "Notificação"). Precisa de contexto seguro: nos tablets isso vem da flag
// "Insecure origins treated as secure" com o endereço da VM; sem ela o
// navegador nem expõe a API e tudo aqui vira no-op ('unsupported').

export function notificationsSupported() {
  return typeof window !== 'undefined' && window.isSecureContext
    && 'serviceWorker' in navigator && 'Notification' in window;
}

// 'unsupported' | 'default' (nunca perguntou) | 'granted' | 'denied'
export function notificationState() {
  return notificationsSupported() ? Notification.permission : 'unsupported';
}

export function registerServiceWorker() {
  if (!notificationsSupported()) return;
  navigator.serviceWorker.register('/sw.js').catch(() => { /* sem notificação, o resto segue */ });
}

// Tem que ser chamado num toque do usuário (exigência do navegador).
export async function requestNotificationPermission() {
  if (!notificationsSupported()) return 'unsupported';
  try { return await Notification.requestPermission(); } catch { return Notification.permission; }
}

// `tag` igual substitui a anterior em vez de empilhar (renotify = vibra/toca de novo).
export async function notify(title, body, tag = 'lifty-chat') {
  if (notificationState() !== 'granted') return false;
  try {
    const reg = await navigator.serviceWorker.ready;
    await reg.showNotification(title, { body, tag, renotify: true, icon: '/icon-192.png', badge: '/favicon.png' });
    return true;
  } catch {
    return false;
  }
}
