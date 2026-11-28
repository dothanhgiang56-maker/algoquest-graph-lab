export const LIMITS = { nodes: 24, edges: 96, frames: 2500, operations: 60000 };

export function validateGraph(graph, start, end) {
  if (!graph || !Array.isArray(graph.nodes) || !Array.isArray(graph.edges))
    throw new Error('Invalid graph data.');
  if (!graph.nodes.length || graph.nodes.length > LIMITS.nodes)
    throw new Error(`Use between 1 and ${LIMITS.nodes} nodes.`);
  if (graph.edges.length > LIMITS.edges) throw new Error(`Use at most ${LIMITS.edges} edges.`);
  const ids = new Set();
  for (const node of graph.nodes) {
    if (!/^[A-Z][A-Z0-9]{0,3}$/.test(node.id) || ids.has(node.id))
      throw new Error('Node names must be unique, with 1–4 uppercase letters or digits.');
    if (!Number.isFinite(node.x) || !Number.isFinite(node.y)) throw new Error('Invalid node position.');
    ids.add(node.id);
  }
  if (!ids.has(start) || !ids.has(end)) throw new Error('Choose valid start and end nodes.');
  const pairs = new Set(), edgeIds = new Set();
  for (const edge of graph.edges) {
    if (!ids.has(edge.from) || !ids.has(edge.to) || edge.from === edge.to)
      throw new Error('Each edge must connect two different existing nodes.');
    if (!edge.id || edgeIds.has(edge.id)) throw new Error('Edge IDs must be unique.');
    edgeIds.add(edge.id);
    if (!Number.isFinite(edge.weight) || edge.weight < 0 || edge.weight > 1e6)
      throw new Error('Edge weights must be finite and between 0 and 1,000,000.');
    const pair = graph.directed ? `${edge.from}:${edge.to}` : [edge.from, edge.to].sort().join(':');
    if (pairs.has(pair)) throw new Error('Duplicate edges are not supported.');
    pairs.add(pair);
  }
  return graph;
}

export function neighbors(graph, id) {
  return graph.edges.flatMap(edge => edge.from === id
    ? [{ node: edge.to, weight: graph.weighted ? edge.weight : 1, edge: edge.id }]
    : !graph.directed && edge.to === id
      ? [{ node: edge.from, weight: graph.weighted ? edge.weight : 1, edge: edge.id }] : []);
}

export function layoutGraph(graph) {
  return { ...graph, nodes: graph.nodes.map((node, i, nodes) => ({ ...node,
    x: 360 + 225 * Math.cos(-Math.PI / 2 + i * 2 * Math.PI / nodes.length),
    y: 230 + 155 * Math.sin(-Math.PI / 2 + i * 2 * Math.PI / nodes.length),
  })) };
}

export function sampleGraph(kind = 'weighted') {
  const connections = kind === 'cycle'
    ? [['A','B',1],['B','C',1],['C','A',1],['B','D',1],['D','E',1],['E','F',1]]
    : kind === 'disconnected'
      ? [['A','B',2],['B','C',3],['D','E',1],['E','F',2]]
      : [['A','B',4],['A','C',2],['C','B',1],['B','D',5],['C','D',8],['C','E',10],['D','E',2],['D','F',6],['E','F',3]];
  return layoutGraph({ directed: false, weighted: kind !== 'cycle',
    nodes: 'ABCDEF'.split('').map(id => ({ id, x: 0, y: 0 })),
    edges: connections.map(([from,to,weight], i) => ({ id: 'e' + (i + 1), from, to, weight })),
  });
}

export const templates = {
  BFS: `// JavaScript subset · graph + viz API (see API guide)
const queue = [start];
const seen = {};
const previous = {};
const distance = {};
seen[start] = true;
distance[start] = 0;
viz.distance(start, 0);
viz.frontier(queue, "Queue");
while (queue.length > 0) {
  const u = queue.shift();
  viz.current(u);
  viz.visit(u);
  for (const link of graph.neighbors(u)) {
    viz.edge(link.edge);
    const v = link.node;
    if (!seen[v]) {
      seen[v] = true;
      previous[v] = u;
      distance[v] = distance[u] + 1;
      viz.distance(v, distance[v], u);
      queue.push(v);
    }
  }
}
viz.path(previous);`,
  DFS: `// Iterative depth-first traversal · Stack top is on the right
const stack = [start];
const seen = {};
const previous = {};
viz.frontier(stack, "Stack");
while (stack.length > 0) {
  const u = stack.pop();
  viz.current(u);
  if (!seen[u]) {
    seen[u] = true;
    viz.visit(u);
    const links = graph.neighbors(u);
    links.reverse();
    for (const link of links) {
      viz.edge(link.edge);
      if (!seen[link.node]) {
        previous[link.node] = u;
        stack.push(link.node);
      }
    }
  }
}
viz.path(previous);`,
  Dijkstra: `// Dijkstra · scan the unsettled set for its minimum distance
const distance = {};
const previous = {};
const settled = {};
const pending = [];
for (const node of graph.nodes) {
  distance[node] = Infinity;
  pending.push(node);
}
distance[start] = 0;
viz.distance(start, 0);
viz.frontier(pending, "Unsettled set");
while (pending.length > 0) {
  let u = null;
  let best = Infinity;
  for (const node of pending) {
    if (distance[node] < best) {
      best = distance[node];
      u = node;
    }
  }
  if (u === null) break;
  pending.splice(pending.indexOf(u), 1);
  settled[u] = true;
  viz.current(u);
  viz.visit(u);
  for (const link of graph.neighbors(u)) {
    viz.edge(link.edge);
    const v = link.node;
    if (!settled[v]) {
      const candidate = distance[u] + link.weight;
      if (candidate < distance[v]) {
        distance[v] = candidate;
        previous[v] = u;
        viz.distance(v, candidate, u);
      }
    }
  }
}
viz.path(previous);`,
};
