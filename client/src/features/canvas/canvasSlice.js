import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  strokes: [],
  tool: 'brush',
  color: '#000000',
  size: 4
};

const canvasSlice = createSlice({
  name: 'canvas',
  initialState,
  reducers: {
    addStroke(state, action) { state.strokes.push(action.payload); },
    clearStrokes(state) { state.strokes = []; },
    setTool(state, action) { state.tool = action.payload; },
    setColor(state, action) { state.color = action.payload; },
    setSize(state, action) { state.size = action.payload; }
  }
});

export const { addStroke, clearStrokes, setTool, setColor, setSize } = canvasSlice.actions;
export default canvasSlice.reducer;
