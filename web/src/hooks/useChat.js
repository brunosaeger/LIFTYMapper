import { useCallback, useEffect, useRef, useState } from 'react';
import { cancelPalletRequest, fetchChat, markChatRead, sendChatMessage, sendPalletRequest } from '../api/chat';
import { playOnce, SOUND_CHAT_MESSAGE } from '../sounds';
import { notify } from '../notifications';

// Texto da notificação na barra do Android pra uma mensagem.
function notificationText(msg) {
  if (msg.kind === 'palletRequest') {
    const n = (msg.positions || []).length;
    return 'Solicitação de pallets (' + n + (n === 1 ? ' posição' : ' posições') + ')' + (msg.text ? ': ' + msg.text : '');
  }
  return msg.text || '';
}

const POLL_MS = 4000; // mesmo ritmo do /api/live-state
const NO_REQUESTS = {};

// Estado do chat (ver server.py, "Chat"): sonda o servidor a cada 4 s, conta
// as não lidas (de OUTROS usuários, depois da última lida desta conta) e,
// com o chat aberto, marca tudo como lido sozinho. Também traz as marcas
// amarelas da "Solicitação de pallets" ({nome: {material, msgId, user}}).
export function useChat(username, open) {
  const [messages, setMessages] = useState([]);
  const [lastReadId, setLastReadId] = useState(0);
  const [palletRequests, setPalletRequests] = useState(NO_REQUESTS);
  const sigRef = useRef(null);
  // Maior id já visto — som de notificação só pra mensagem NOVA de outro
  // usuário (null = ainda não carregou: o 1º carregamento não toca).
  const seenIdRef = useRef(null);

  const apply = useCallback((data) => {
    const sig = JSON.stringify(data);
    if (sig === sigRef.current) return;
    sigRef.current = sig;
    const list = data.messages || [];
    const maxId = list.reduce((m, msg) => Math.max(m, msg.id), 0);
    if (seenIdRef.current !== null && maxId < seenIdRef.current) {
      seenIdRef.current = maxId; // chat limpo no servidor: os ids recomeçaram
    } else if (seenIdRef.current !== null) {
      const fresh = list.filter((msg) => msg.id > seenIdRef.current && msg.user !== username);
      if (fresh.length) {
        // Site na frente: só o som. Escondido (outro app, tela apagada): a
        // notificação na barra do Android, que tem o som do próprio sistema.
        if (document.visibilityState === 'visible') {
          playOnce(SOUND_CHAT_MESSAGE);
        } else {
          const last = fresh[fresh.length - 1];
          const more = fresh.length > 1 ? ' (+' + (fresh.length - 1) + ')' : '';
          notify('LIFTY · ' + last.user + more, notificationText(last));
        }
      }
    }
    seenIdRef.current = Math.max(seenIdRef.current ?? 0, maxId);
    setMessages(data.messages || []);
    setLastReadId(data.lastReadId || 0);
    setPalletRequests(data.palletRequests || NO_REQUESTS);
  }, [username]);

  const refresh = useCallback(() => fetchChat().then(apply).catch(() => {}), [apply]);

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, POLL_MS);
    return () => clearInterval(t);
  }, [refresh]);

  const newestId = messages.length ? messages[messages.length - 1].id : 0;
  useEffect(() => {
    if (!open || newestId <= lastReadId) return;
    setLastReadId(newestId);
    markChatRead(newestId).catch(() => {});
  }, [open, newestId, lastReadId]);

  const unread = open ? 0 : messages.filter((m) => m.id > lastReadId && m.user !== username).length;

  const send = useCallback(async (text, replyTo = null) => {
    apply(await sendChatMessage(text, replyTo));
  }, [apply]);

  const sendRequest = useCallback(async (positions, text) => {
    apply(await sendPalletRequest(positions, text));
  }, [apply]);

  // A resposta já traz o chat atualizado: o amarelo some na hora.
  const cancelRequest = useCallback(async (id) => {
    apply(await cancelPalletRequest(id));
  }, [apply]);

  // Marcação/X do modo Marcação: tira o amarelo da tela NO ATO (otimista);
  // confirm() relê do servidor ignorando o cache de assinatura — se o
  // servidor recusou alguma posição (reservada/fora do kanban), ela volta.
  const hideRequests = useCallback((names) => {
    setPalletRequests((cur) => {
      if (!names.some((n) => cur[n])) return cur;
      const next = { ...cur };
      names.forEach((n) => { delete next[n]; });
      return next;
    });
  }, []);
  const confirm = useCallback(() => {
    sigRef.current = null;
    return refresh();
  }, [refresh]);

  return { messages, unread, palletRequests, send, sendRequest, cancelRequest, refresh, hideRequests, confirm };
}
