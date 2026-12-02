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
// Devolve null se mostrou, ou o motivo (texto) se não deu — o diagnóstico do
// chat mostra isso na tela.
export async function notify(title, body, tag = 'lifty-chat') {
  const state = notificationState();
  if (state !== 'granted') return 'permissão: ' + state;
  try {
    const reg = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise((_, reject) => setTimeout(() => reject(new Error('service worker não ficou pronto em 5 s')), 5000)),
    ]);
    await reg.showNotification(title, { body, tag, renotify: true, icon: '/icon-192.png', badge: '/favicon.png' });
    return null;
  } catch (err) {
    return (err && err.message) || String(err);
  }
}

// Estado de cada peça, pro botão de diagnóstico do chat.
export async function notificationDiagnosis() {
  const out = {
    seguro: typeof window !== 'undefined' && window.isSecureContext,
    permissao: notificationState(),
    serviceWorker: 'serviceWorker' in navigator ? 'sem registro' : 'não existe',
  };
  if ('serviceWorker' in navigator) {
    try {
      const reg = await navigator.serviceWorker.getRegistration('/');
      if (reg) out.serviceWorker = reg.active ? 'ativo' : reg.installing ? 'instalando' : reg.waiting ? 'esperando' : 'registrado';
    } catch (err) {
      out.serviceWorker = 'erro: ' + err.message;
    }
  }
  return out;
}
