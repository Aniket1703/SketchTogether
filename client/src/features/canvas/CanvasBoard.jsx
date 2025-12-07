import React, { useRef, useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { addStroke, clearStrokes, setColor, setSize } from './canvasSlice';
import createWebSocket from '../../api/websocket';

function throttle(fn, wait) {
  let last = 0;
  return (...args) => {
    const now = Date.now();
    if (now - last >= wait) { last = now; fn(...args); }
  };
}

export default function CanvasBoard({ boardId }) {
  const canvasRef = useRef(null);
  const ctxRef = useRef(null);
  const drawing = useRef(false);
  const currentStroke = useRef(null);
  const dispatch = useDispatch();
  const strokes = useSelector(s => s.canvas.strokes);
  const color = useSelector(s => s.canvas.color);
  const size = useSelector(s => s.canvas.size);

  const [wsApi] = useState(() => createWebSocket('ws://localhost:4000'));
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    wsApi.connect(boardId, (msg) => {
      if (msg.type === 'draw') dispatch(addStroke(msg.payload));
      else if (msg.type === 'joined') setConnected(true);
      else if (msg.type === 'clear') dispatch(clearStrokes());
    });
    return () => wsApi.disconnect();
  }, [boardId, wsApi, dispatch]);

  useEffect(() => {
    const canvas = canvasRef.current;
    canvas.width = canvas.clientWidth;
    canvas.height = canvas.clientHeight;
    const ctx = canvas.getContext('2d');
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctxRef.current = ctx;
    redrawAll();
    const onResize = () => {
      canvas.width = canvas.clientWidth;
      canvas.height = canvas.clientHeight;
      redrawAll();
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => { redrawAll(); }, [strokes]);

  function redrawAll() {
    const canvas = canvasRef.current;
    const ctx = ctxRef.current;
    if (!ctx) return;
    ctx.clearRect(0,0,canvas.width, canvas.height);
    for (const s of strokes) drawStroke(ctx, s);
  }

  function drawStroke(ctx, stroke) {
    if (!stroke.points || stroke.points.length === 0) return;
    ctx.strokeStyle = stroke.color;
    ctx.lineWidth = stroke.size;
    ctx.beginPath();
    const p0 = stroke.points[0];
    ctx.moveTo(p0.x * ctx.canvas.width, p0.y * ctx.canvas.height);
    for (let i = 1; i < stroke.points.length; i++) {
      const p = stroke.points[i];
      ctx.lineTo(p.x * ctx.canvas.width, p.y * ctx.canvas.height);
    }
    ctx.stroke();
  }

  function getPos(e) {
    const rect = canvasRef.current.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return { x: (clientX - rect.left) / rect.width, y: (clientY - rect.top) / rect.height };
  }

  const sendSegmentThrottled = throttle((points) => {
    wsApi.send({ type: 'draw', boardId, payload: {
      id: Date.now().toString() + Math.random().toString(36).slice(2,6),
      color, size, points
    }});
  }, 40);

  function handleDown(e) {
    e.preventDefault();
    drawing.current = true;
    currentStroke.current = { id: Date.now().toString() + Math.random().toString(36).slice(2,6), color, size, points: [] };
    const p = getPos(e);
    currentStroke.current.points.push(p);
  }

  function handleMove(e) {
    if (!drawing.current) return;
    const p = getPos(e);
    const pts = currentStroke.current.points;
    pts.push(p);
    drawTemporary(currentStroke.current);
    sendSegmentThrottled([{ x: p.x, y: p.y }]);
  }

  function handleUp(e) {
    if (!drawing.current) return;
    drawing.current = false;
    dispatch(addStroke(currentStroke.current));
    wsApi.send({ type: 'draw', boardId, payload: currentStroke.current });
    currentStroke.current = null;
  }

  function drawTemporary(stroke) {
    const ctx = ctxRef.current;
    if (!ctx) return;
    redrawAll();
    drawStroke(ctx, stroke);
  }

  function onClear() {
    dispatch(clearStrokes());
    wsApi.send({ type: 'clear', boardId, payload: null });
  }

  return (
    <div>
      <div className="toolbar">
        <button onClick={onClear}>Clear</button>
        <label style={{ marginLeft: 8 }}>
          Color:
          <input type="color" value={color} onChange={e => dispatch(setColor(e.target.value))} />
        </label>
        <label style={{ marginLeft: 8 }}>
          Size:
          <input type="range" min="1" max="50" value={size} onChange={e => dispatch(setSize(Number(e.target.value)))} />
        </label>
        <span style={{ marginLeft: 12 }}>{connected ? 'Connected' : 'Connecting...'}</span>
      </div>
      <div className="board">
        <canvas
          ref={canvasRef}
          style={{ width: '100%', height: '100%', touchAction: 'none' }}
          onMouseDown={handleDown}
          onMouseMove={handleMove}
          onMouseUp={handleUp}
          onMouseLeave={handleUp}
          onTouchStart={handleDown}
          onTouchMove={handleMove}
          onTouchEnd={handleUp}
        />
      </div>
    </div>
  );
}
