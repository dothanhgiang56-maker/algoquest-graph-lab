# Graph Lab

Choose **DFS**, **BFS** or **Dijkstra** on the Dashboard. Each card opens its own simulator route directly. Prefix Sum and the custom C++ tools remain available from the Prefix Sum card. The former Algorithm / Graph Lab tab bar has been removed.

Graph Lab offers BFS, iterative DFS and Dijkstra as editable **JavaScript subset** templates. All three run through the same Acorn AST interpreter; the selected template never decides which animation plays. Changing the code changes its execution. This editor does not compile C++.

Build a directed/undirected, weighted/unweighted graph with the canvas tools or connection form. Click two nodes in Connect mode to create an edge. Select an edge label to edit its weight. Move nodes by dragging or using arrow keys when a node has keyboard focus; drag the background to pan, scroll or use the buttons to zoom. Auto layout arranges nodes on a circle; Fit centers the current graph. Reciprocal directed edges render separately. Self-loops and parallel edges are intentionally rejected. Zero weights are accepted, negative weights are rejected. Switching to undirected is rejected if reciprocal pairs would become duplicate edges.

Run prepares an execution trace in a dedicated Worker, then plays it at the chosen speed. Step Forward can prepare a trace without autoplay. Pause preserves the current snapshot; backward/forward restore variables, frontier, visited nodes, active edge, distances and path from immutable snapshots. Reset returns to the initial state. Graph topology, start/end or code changes invalidate the trace. Moving nodes or adjusting the viewport does not. Leaving the module cancels its Worker and playback timer. Graph/code drafts are stored separately per algorithm under `algoquest:graph-workspace:v1:DFS`, `:BFS` and `:Dijkstra`. Existing matching drafts in the old shared key are read for compatibility.

## Execution API

- `graph.nodes`: array of node IDs; `graph.neighbors(u)`: `{node, weight, edge}` records in edge insertion order. Unweighted edges have effective weight 1.
- `start`, `end`: selected node IDs.
- `viz.current(u)`, `viz.visit(u)`, `viz.edge(id)`: annotate graph operations.
- `viz.frontier(array, label)`: track a real mutable array as a queue/stack/unsettled set. Later mutations are visible after every statement.
- `viz.distance(node, value, predecessor?)`: annotate a distance relaxation. Initial display distances are infinity.
- `viz.path(previous)`: validate the predecessor chain and draw its directed/undirected path, or report no path. It does not run a hidden shortest-path algorithm.
- `viz.note(text)`: provide a custom explanation.

Every executed statement and condition records its actual source line, lexically visible variables and visualization state. The visual annotations are explicit: users must call the API to identify the meaning of their data. BFS minimizes edge count; DFS returns a traversal path; the Dijkstra template computes shortest paths for nonnegative edge weights by scanning its unsettled set for the minimum (O(V² + E)). A modified template is labeled Custom code and its result is labeled Path from code.

Supported syntax: let/const, scalar/array/record literals, member reads/writes, arithmetic and logical expressions, conditionals, while/for/for…of, break/continue, Math min/max/abs/floor/ceil/round and documented array methods. Functions, recursion, classes, imports, destructuring, exceptions, DOM and network APIs are unsupported and produce an error. Variables and nonnegative weights are JavaScript Numbers.

## Isolation and limits

No eval, Function or dynamic source execution is used. The interpreter only exposes named capabilities, rejects prototype keys, and never exposes native callable values. It enforces an operation count, allocation count, maximum nesting, source/string/array sizes and frame count. A separate Worker is terminated on completion, cancellation, error, unmount or a 2.5-second deadline. Limits: 24 nodes, 96 edges, 2,500 frames, 60,000 operations, 128 array entries and 16,000 source characters. These limits apply to the Graph module only; this is an educational subset rather than a general JavaScript debugger.

`npm test` includes `tests/graph.test.mjs` alongside the original tests. `npm run build` packages the inline Graph Worker into the normal production build and standalone offline HTML.
