import test from 'node:test';
import assert from 'node:assert/strict';
import { traceGraph } from '../src/graph/runtime.js';
import { templates, sampleGraph, validateGraph, neighbors, layoutGraph } from '../src/graph/model.js';

const trace=(name,graph=sampleGraph(),start='A',end='F')=>traceGraph(templates[name],graph,start,end);
const last=frames=>frames.at(-1);
test('BFS follows all branches using the real queue and minimizes edge count',()=>{
  const frames=trace('BFS'),done=last(frames);
  assert.deepEqual(done.visited,['A','B','C','D','E','F']);
  assert.deepEqual(done.path,['A','B','D','F']);
  assert.equal(done.distances.F,3);
  const queueLine=templates.BFS.split('\n').findIndex(l=>l.includes('queue.push'))+1;
  const enqueue=frames.find(f=>f.line===queueLine);
  assert.deepEqual(enqueue.frontier,['B']);
  assert.deepEqual(enqueue.variables.queue,['B']);
  assert.equal(enqueue.variables.v,'B');
  const dequeue=frames.find(f=>f.explanation==='Examine node A.');
  assert.deepEqual(dequeue.frontier,[]);
  assert.ok(done.pathEdges.every(id=>sampleGraph().edges.some(e=>e.id===id)));
});
test('DFS terminates on cycles, uses a stack, and visits each reachable node once',()=>{
  const frames=trace('DFS',sampleGraph('cycle')),done=last(frames);
  assert.equal(new Set(done.visited).size,6);
  assert.equal(done.visited.length,6);
  assert.ok(frames.some(f=>f.frontierKind==='Stack'&&f.frontier.length>1));
  assert.equal(done.path[0],'A');assert.equal(done.path.at(-1),'F');
});
test('Dijkstra actually relaxes distances and revises a previously found route',()=>{
  const frames=trace('Dijkstra'),done=last(frames);
  assert.deepEqual(done.distances,{A:0,B:3,C:2,D:8,E:10,F:13});
  assert.deepEqual(done.visited,['A','C','B','D','E','F']);
  assert.deepEqual(done.path,['A','C','B','D','E','F']);
  assert.ok(frames.some(f=>f.distances.B===4));
  assert.ok(frames.some(f=>f.distances.B===3));
  assert.equal(done.previous.B,'C');
});
test('directed edges cannot be traversed backwards, undirected edges can',()=>{
  const graph={...sampleGraph(),nodes:[{id:'A',x:0,y:0},{id:'B',x:1,y:1}],edges:[{id:'e1',from:'A',to:'B',weight:0}],directed:true};
  for(const name of Object.keys(templates)) {
    assert.equal(last(trace(name,graph,'B','A')).pathStatus,'No path');
    assert.deepEqual(last(trace(name,{...graph,directed:false},'B','A')).path,['B','A']);
  }
  assert.equal(last(trace('Dijkstra',graph,'A','B')).distances.B,0);
});
test('disconnected graphs, no-path targets, same start/end and unweighted mode',()=>{
  for(const name of Object.keys(templates)) {
    const done=last(trace(name,sampleGraph('disconnected')));
    assert.deepEqual(new Set(done.visited),new Set(['A','B','C']));
    assert.equal(done.pathStatus,'No path');assert.deepEqual(done.path,[]);
    assert.deepEqual(last(trace(name,sampleGraph(),'A','A')).path,['A']);
  }
  const graph={...sampleGraph(),weighted:false};
  assert.equal(last(trace('Dijkstra',graph)).distances.F,3);
});
test('snapshots restore the complete earlier graph, variables, queue and output state',()=>{
  const frames=trace('Dijkstra');
  const early=frames.find(f=>f.distances.B===4),saved=structuredClone(early);
  assert.equal(last(frames).distances.B,3);
  assert.deepEqual(early,saved);
  assert.deepEqual(frames[0].visited,[]);assert.deepEqual(frames[0].variables,{});
  assert.equal(frames[0].distances.A,Infinity);
  assert.notEqual(early.distances,last(frames).distances);
  assert.notEqual(early.variables.distance,last(frames).variables.distance);
});
test('user code determines the result independently of names or algorithm keywords',()=>{
  const custom=`const todos = [start];
  viz.frontier(todos, "My queue");
  const chosen = todos.pop();
  viz.current(chosen);
  viz.visit(chosen);
  viz.note("Only visit the chosen start.");`;
  const frames=traceGraph(custom,sampleGraph(),'C','F');
  assert.deepEqual(last(frames).visited,['C']);
  assert.equal(last(frames).current,'C');
  assert.equal(last(frames).explanation,'Only visit the chosen start.');
  assert.deepEqual(last(frames).frontier,[]);
  const reversed=templates.BFS.replace('graph.neighbors(u)', 'graph.neighbors(u).reverse()');
  assert.deepEqual(last(traceGraph(reversed,sampleGraph(),'A','F')).visited,['A','C','B','E','D','F']);
});
test('ordinary for/continue, expressions, records and arrays execute instead of replaying events',()=>{
  const frames=traceGraph(`let total=0; const xs=[];
  for(let i=0;i<6;i++){if(i===2)continue; total+=i; xs.push(i);}
  const data={value:total};
  while(xs.length>2){xs.shift();}
  const found=xs.includes(5)?Math.max(data.value,7):0;
  viz.note("Done");`,sampleGraph(),'A','F');
  assert.deepEqual(last(frames).variables,{total:13,xs:[4,5],data:{value:13},found:13});
});
test('invalid topology, duplicate edges, negative/invalid weights and invalid endpoints are rejected',()=>{
  const graph=sampleGraph();
  for(const next of [
    {...graph,edges:[...graph.edges,{...graph.edges[0],id:'duplicate'}]},
    {...graph,edges:[{...graph.edges[0],weight:-1}]},
    {...graph,edges:[{...graph.edges[0],weight:NaN}]},
    {...graph,edges:[{...graph.edges[0],to:'Z'}]},
    {...graph,nodes:[...graph.nodes,graph.nodes[0]]},
    {...graph,nodes:[]},
  ])assert.throws(()=>validateGraph(next,'A','F'));
  assert.throws(()=>trace('BFS',graph,'Z','F'),/valid start/);
  assert.equal(neighbors({...graph,directed:true},'A').length,2);
  const copy=structuredClone(graph);layoutGraph(graph);assert.deepEqual(graph,copy);
});
test('untrusted code cannot reach host APIs, functions, eval, imports or prototypes',()=>{
  for(const source of [
    'fetch("https://example.com");','self.postMessage(1);','window.localStorage;',
    'const x = [].constructor;','const x = graph["__proto__"];',
    'eval("1");','new Function("return this")();','import("x");',
    'const x={get bad(){return 1;}};','const fn=()=>1; fn();',
    'const x=graph.nodes; x["prototype"]=1;',
  ])assert.throws(()=>traceGraph(source,sampleGraph(),'A','F'));
  assert.throws(()=>traceGraph('while(true){}',sampleGraph(),'A','F'),/limit|steps/);
  assert.throws(()=>traceGraph('const x=[]; for(let i=0;i<200;i++)x.push(i);',sampleGraph(),'A','F'),/limit/);
  assert.throws(()=>traceGraph('const x=;',sampleGraph(),'A','F'),/Line 1/);
  assert.throws(()=>traceGraph('viz.visit("Z");',sampleGraph(),'A','F'),/Unknown node/);
  assert.throws(()=>traceGraph('viz.path({F:"E",E:"F"});',sampleGraph(),'A','F'),/predecessor chain/);
});
