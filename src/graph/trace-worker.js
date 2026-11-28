import { traceGraph } from './runtime.js';
self.onmessage = ({ data }) => {
  try { self.postMessage({ frames: traceGraph(data.source, data.graph, data.start, data.end) }); }
  catch (error) { self.postMessage({ error: error.message || 'Graph execution failed.' }); }
};
