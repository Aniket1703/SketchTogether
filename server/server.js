import express from 'express';
import http from 'http';
import { WebSocketServer } from 'ws';
import cors from 'cors';

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const wss = new WebSocketServer({ server });

// Map boardId -> Set of ws clients
const boards = new Map();

function sendJSON(ws, obj) {
  try { ws.send(JSON.stringify(obj)); } catch (e) { /* ignore */ }
}

wss.on('connection', (ws) => {
  ws.isAlive = true;
  ws.on('pong', () => ws.isAlive = true);

  ws.on('message', (message) => {
    let msg;
    try { msg = JSON.parse(message); } catch (e) { return; }
    const { type, boardId, payload } = msg;

    if (type === 'join') {
      if (!boardId) return;
      ws.boardId = boardId;
      if (!boards.has(boardId)) boards.set(boardId, new Set());
      boards.get(boardId).add(ws);
      sendJSON(ws, { type: 'joined', boardId });
      return;
    }

    if (!ws.boardId) return;

    if (type === 'draw') {
      const set = boards.get(ws.boardId);
      if (!set) return;
      for (const client of set) {
        if (client !== ws && client.readyState === client.OPEN) {
          sendJSON(client, { type: 'draw', payload });
        }
      }
      return;
    }

    if (type === 'clear') {
      const set = boards.get(ws.boardId);
      if (!set) return;
      for (const client of set) {
        if (client.readyState === client.OPEN) sendJSON(client, { type: 'clear' });
      }
      return;
    }

  });

  ws.on('close', () => {
    if (ws.boardId && boards.has(ws.boardId)) {
      boards.get(ws.boardId).delete(ws);
      if (boards.get(ws.boardId).size === 0) boards.delete(ws.boardId);
    }
  });
});

// ping/pong
setInterval(() => {
  wss.clients.forEach((ws) => {
    if (!ws.isAlive) { ws.terminate(); return; }
    ws.isAlive = false;
    ws.ping();
  });
}, 30000);

app.get('/', (req, res) => res.json({ ok: true }));

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => console.log(`Server listening on ${PORT}`));

