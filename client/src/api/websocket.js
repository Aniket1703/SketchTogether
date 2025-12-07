const RETRY_MS = 2000;

export default function createWebSocket(urlBase = 'ws://localhost:4000') {
  let ws = null;
  let boardId = null;
  let onMessage = () => {};
  let shouldConnect = true;

  function connect(bId, messageHandler) {
    boardId = bId;
    onMessage = messageHandler;
    if (!shouldConnect) return;
    ws = new WebSocket(urlBase);

    ws.onopen = () => {
      console.log('ws open');
      ws.send(JSON.stringify({ type: 'join', boardId }));
    };

    ws.onmessage = (ev) => {
      try { onMessage(JSON.parse(ev.data)); } catch (e) { console.warn('invalid ws data', e); }
    };

    ws.onclose = () => {
      console.log('ws closed, reconnecting...');
      ws = null;
      if (shouldConnect) setTimeout(() => connect(boardId, onMessage), RETRY_MS);
    };

    ws.onerror = (err) => {
      console.error('ws error', err);
      if (ws) ws.close();
    };
  }

  function send(obj) {
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify(obj));
  }

  function disconnect() {
    shouldConnect = false;
    if (ws) ws.close();
  }

  return { connect, send, disconnect };
}
