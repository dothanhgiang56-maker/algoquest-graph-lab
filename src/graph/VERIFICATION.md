# Graph Lab verification — 2026-11-28

## Scope

Added the isolated `src/graph/` module. `src/Simulator.jsx` only adds the Algorithm/Graph Lab switch and preserves the original simulator implementation. No source changes were made to Prefix Sum data, C++ parser/compiler/trace, dashboard, judge, rewards, or progress storage. The existing project did not contain graph, tree or linked-list simulators.

Integration changes: `src/Simulator.jsx`, `package.json` (Acorn dependency and test command), `package-lock.json`, root `README.md`. Added `tests/graph.test.mjs`. Production `dist/`, top-level offline HTML and source ZIP were regenerated from the updated source.

New module files: `model.js` (graph validation, adjacency, layout and editable templates), `runtime.js` (restricted AST interpreter and snapshots), `trace-worker.js` (isolated execution), `GraphSimulator.jsx` (workspace/control state), `GraphCanvas.jsx` (SVG graph editing), `CodeEditor.jsx` (syntax highlighting/source lines), `graph.css`, `README.md`, `VERIFICATION.md`, and `ACORN-LICENSE.txt`.

## Automated logic checks

`npm test`: 18 passing tests, 0 failures. The original 8 tests continue to pass. The 10 new graph tests cover:

- BFS branch order and actual enqueue/dequeue state.
- DFS on cyclic graphs and uniqueness of visits.
- Dijkstra's minimum selection, relaxation from 4 to 3, predecessor updates, distances and shortest path (sample A→F cost 13).
- Directed versus undirected traversal; zero-weight edges.
- Disconnected graphs, unreachable targets, start=end and unweighted edges.
- Immutable snapshots restoring variables/frontier/distances/path.
- Custom code producing different visits and order; no algorithm-name detection.
- For/while, continue, arrays, records and expressions.
- Invalid nodes/edges, duplicate edges, negative/NaN weights and missing endpoints.
- Syntax errors, blocked browser/network/eval/prototype access, unsupported syntax, invalid predecessor chains and resource limits.

## Browser checks

Chrome headless at 1440×1050 and 390×844, production HTTP preview and the standalone HTML opened from disk with browser networking disabled:

- BFS, DFS and Dijkstra results match the code; directed/no-path cases pass.
- Run/Pause, speed selection, Step Forward, Step Backward and Reset restore the displayed state. Final path disappears when stepping backward over the path annotation and returns when stepping forward.
- Custom code visits only the user-selected node; the real source line is highlighted. Bad syntax and unsupported/network calls show errors; unbounded loops stop.
- Add/delete nodes and edges, invalid/zero weight editing, keyboard node movement, pointer node drag, zoom, fit and automatic layout work.
- No horizontal page overflow at either viewport. Desktop and mobile screenshots were inspected.
- Original Prefix Sum step 10→9 still clears pre[2] while retaining its previous sum. Original C++ subset swap/output simulation still works after leaving Graph Lab.
- Graph drafts survive leaving/reopening the module and reloading. No page errors or outgoing external HTTP requests occurred in these runs.

Additional production-HTTP checks: connect nodes by clicking, add a node on the canvas, select/delete edges from the connection selector, reciprocal directed edges/arrows, rejection of reciprocal pairs when changing to undirected, unweighted inputs, background panning, layout preserving a prepared trace, and stopping playback on navigation.

`npm run build` succeeds and generates both the production app and the offline HTML. Vite reports a bundle-size advisory because the standalone build embeds the parser/Worker; this is not a build failure.

## Boundaries

Graph code uses a documented JavaScript subset and explicit visualization APIs; arbitrary JavaScript, C++ tracing, functions and recursion are not supported here. The existing C++ tool remains separate. The displayed path follows the user's predecessor record; correctness of custom algorithms is not silently replaced by a built-in solution. Limits and errors are shown in the API guide. Browser checks were performed on Chrome; other browsers were not revalidated for this change. Existing C++ compilation/judge browser suites were not rerun; their unchanged logic tests passed.
