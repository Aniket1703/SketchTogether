import React from 'react'
import CanvasBoard from './features/canvas/CanvasBoard'

export default function App() {
  // parse boardId from url or use demo
  const boardId = new URLSearchParams(window.location.search).get('board') || 'demo-board'
  return (
    <div>
      <h1>Sketch It</h1>
      <p>Open multiple tabs to test realtime drawing. Board ID: <strong>{boardId}</strong></p>
      <CanvasBoard boardId={boardId} />
    </div>
  )
}
