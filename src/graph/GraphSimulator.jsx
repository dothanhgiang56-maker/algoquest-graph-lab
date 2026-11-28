import React, { useEffect, useRef, useState } from 'react';
import { Network, Play, Pause, StepForward, StepBack, RotateCcw, Plus, Minus, Move, Trash2, GitBranch, Maximize, Sparkles, Terminal, Code2 } from 'lucide-react';
import TraceWorker from './trace-worker.js?worker&inline';
import { LIMITS, layoutGraph, sampleGraph, templates, validateGraph } from './model.js';
import GraphCanvas from './GraphCanvas.jsx';
import GraphCodeEditor from './CodeEditor.jsx';
import './graph.css';

const saveKey = 'algoquest:graph-workspace:v1';
function restore() {
  try {
    const data=JSON.parse(sessionStorage.getItem(saveKey));
    validateGraph(data.graph,data.start,data.end);
    if(!Object.hasOwn(templates,data.algorithm)||typeof data.source!=='string'||data.source.length>16000)throw new Error();
    return data;
  } catch {return {graph:sampleGraph(),start:'A',end:'F',algorithm:'Dijkstra',source:templates.Dijkstra};}
}
const emptyFrame={visited:[],frontier:[],frontierKind:'Frontier',distances:{},previous:{},path:[],pathEdges:[],variables:{},pathStatus:'Not computed',line:0,explanation:'Choose a template or write code, then Run or Step Forward.'};
function display(value) {
  if(value===Infinity)return '∞';
  if(value===undefined)return 'undefined';
  if(value===null)return 'null';
  if(typeof value==='object')return JSON.stringify(value,(_,v)=>v===Infinity?'∞':v);
  return String(value);
}

export default function GraphSimulator() {
  const [initial]=useState(restore);
  const [graph,setGraph]=useState(initial.graph),[start,setStart]=useState(initial.start),[end,setEnd]=useState(initial.end);
  const [algorithm,setAlgorithm]=useState(initial.algorithm),[source,setSource]=useState(initial.source);
  const [frames,setFrames]=useState([]),[step,setStep]=useState(0),[playing,setPlaying]=useState(false),[busy,setBusy]=useState(false);
  const [speed,setSpeed]=useState(350),[error,setError]=useState(''),[tool,setTool]=useState('select'),[selected,setSelected]=useState(null);
  const [view,setView]=useState({x:0,y:0,scale:1}),[sample,setSample]=useState('weighted');
  const [from,setFrom]=useState('A'),[to,setTo]=useState('B'),[weight,setWeight]=useState('1');
  const execution=useRef(null),timer=useRef(null);
  const frame=frames[step]??emptyFrame;
  function cancel() {clearTimeout(timer.current);execution.current?.terminate();execution.current=null;}
  function invalidate() {cancel();setBusy(false);setPlaying(false);setFrames([]);setStep(0);setError('');}
  useEffect(()=>()=>cancel(),[]);
  useEffect(()=>{
    try{sessionStorage.setItem(saveKey,JSON.stringify({graph,start,end,algorithm,source}));}catch{}
  },[graph,start,end,algorithm,source]);
  useEffect(()=>{
    if(!playing||busy||!frames.length)return;
    if(step>=frames.length-1){setPlaying(false);return;}
    const id=setTimeout(()=>setStep(s=>Math.min(s+1,frames.length-1)),speed);
    return()=>clearTimeout(id);
  },[playing,busy,step,frames,speed]);
  function prepare(autoplay) {
    cancel();setError('');setBusy(true);setPlaying(false);
    try {
      validateGraph(graph,start,end);
      const worker=new TraceWorker(); execution.current=worker;
      const fail=message=>{if(execution.current!==worker)return;cancel();setBusy(false);setError(message);};
      timer.current=setTimeout(()=>fail('Execution stopped after 2.5 seconds. Reduce the program or check loops.'),2500);
      worker.onerror=e=>{e.preventDefault();fail(e.message||'The graph worker stopped.');};
      worker.onmessage=({data})=>{
        if(execution.current!==worker)return;
        if(data.error){fail(data.error);return;}
        cancel();setFrames(data.frames);setStep(autoplay?0:Math.min(1,data.frames.length-1));setBusy(false);setPlaying(autoplay);
      };
      worker.postMessage({source,graph,start,end});
    }catch(e){cancel();setBusy(false);setError(e.message);}
  }
  function run() {if(!frames.length)prepare(true);else{if(step===frames.length-1)setStep(0);setPlaying(true);}}
  function forward() {setPlaying(false);if(!frames.length)prepare(false);else setStep(s=>Math.min(s+1,frames.length-1));}
  function reset() {cancel();setBusy(false);setPlaying(false);setStep(0);setError('');}
  function commit(next) {
    try{if(next.nodes.length)validateGraph(next,next.nodes[0].id,next.nodes.at(-1).id);else if(next.edges.length)throw new Error('Remove edges before clearing nodes.');}
    catch(e){setError(e.message);return;}
    invalidate();setGraph(next);setSelected(null);
    const ids=next.nodes.map(n=>n.id);
    if(!ids.includes(start))setStart(ids[0]??'');
    if(!ids.includes(end))setEnd(ids.at(-1)??'');
    if(!ids.includes(from))setFrom(ids[0]??'');
    if(!ids.includes(to))setTo(ids[1]??ids[0]??'');
  }
  function addNode(x,y) {
    if(graph.nodes.length>=LIMITS.nodes){setError(`Maximum ${LIMITS.nodes} nodes.`);return;}
    const id='ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').find(id=>!graph.nodes.some(n=>n.id===id));
    if(x===undefined||y===undefined){
      const positions=Array.from({length:25},(_,i)=>({x:80+(i%5)*140,y:70+Math.floor(i/5)*80}));
      const position=positions.find(p=>graph.nodes.every(n=>Math.hypot(n.x-p.x,n.y-p.y)>=70))??positions[graph.nodes.length];
      x=position.x;y=position.y;
    }
    commit({...graph,nodes:[...graph.nodes,{id,x:Math.max(36,Math.min(684,x??360)),y:Math.max(50,Math.min(410,y??230))}]});
  }
  function removeNode(id) {commit({...graph,nodes:graph.nodes.filter(n=>n.id!==id),edges:graph.edges.filter(e=>e.from!==id&&e.to!==id)});}
  function addEdge(a=from,b=to) {
    if(!a||!b||a===b){setError('Choose two different nodes.');return;}
    if(!graph.nodes.some(n=>n.id===a)||!graph.nodes.some(n=>n.id===b)){setError('Choose existing nodes.');return;}
    const value=graph.weighted?Number(weight):1;
    if(graph.weighted&&!weight.trim()){setError('Enter an edge weight.');return;}
    let index=1;while(graph.edges.some(e=>e.id==='e'+index))index++;
    commit({...graph,edges:[...graph.edges,{id:'e'+index,from:a,to:b,weight:value}]});
  }
  function removeEdge(id) {commit({...graph,edges:graph.edges.filter(e=>e.id!==id)});}
  function moveNode(id,x,y) {setGraph(g=>({...g,nodes:g.nodes.map(n=>n.id===id?{...n,x:Math.max(36,Math.min(684,x)),y:Math.max(50,Math.min(410,y))}:n)}));}
  function changeDirection(directed) {
    const pairs=new Set();
    if(!directed&&graph.edges.some(e=>{const pair=[e.from,e.to].sort().join(':');if(pairs.has(pair))return true;pairs.add(pair);return false;})) {
      setError('Remove one edge from each reciprocal pair before switching to undirected.');return;
    }
    commit({...graph,directed});
  }
  const selectedEdge=selected?.type==='edge'?graph.edges.find(e=>e.id===selected.id):null;
  const [edgeWeight,setEdgeWeight]=useState('');
  function editEdge(id) {const edge=graph.edges.find(e=>e.id===id);if(edge)setEdgeWeight(String(edge.weight));}
  function fit() {
    if(!graph.nodes.length){setView({x:0,y:0,scale:1});return;}
    const xs=graph.nodes.map(n=>n.x),ys=graph.nodes.map(n=>n.y),minX=Math.min(...xs)-60,maxX=Math.max(...xs)+60,minY=Math.min(...ys)-60,maxY=Math.max(...ys)+60;
    const scale=Math.min(1.6,720/(maxX-minX),460/(maxY-minY));setView({scale,x:360-(minX+maxX)/2*scale,y:230-(minY+maxY)/2*scale});
  }
  function zoom(factor) {setView(v=>{const scale=Math.max(.45,Math.min(2.4,v.scale*factor)),r=scale/v.scale;return {scale,x:360-(360-v.x)*r,y:230-(230-v.y)*r};});}
  const custom=source!==templates[algorithm];
  return <div className="graph-workspace">
    <div className="graph-heading"><div><span className="graph-eyebrow"><Network size={14}/> GRAPH LAB</span><h2>See your code find its way.</h2><p>Build a graph. Follow every operation. Explore BFS, DFS and shortest paths.</p></div><span className="graph-local">Local execution · No network access</span></div>
    <section className="panel graph-setup" aria-label="Graph setup">
      <label>Code template<select aria-label="Graph algorithm" value={algorithm} onChange={e=>{invalidate();setAlgorithm(e.target.value);setSource(templates[e.target.value]);}}>{Object.keys(templates).map(a=><option key={a}>{a}</option>)}</select></label>
      <label>Start<select aria-label="Start node" value={start} onChange={e=>{invalidate();setStart(e.target.value);}}>{graph.nodes.map(n=><option key={n.id}>{n.id}</option>)}</select></label>
      <label>End<select aria-label="End node" value={end} onChange={e=>{invalidate();setEnd(e.target.value);}}>{graph.nodes.map(n=><option key={n.id}>{n.id}</option>)}</select></label>
      <label>Edges<select aria-label="Graph direction" value={String(graph.directed)} onChange={e=>changeDirection(e.target.value==='true')}><option value="false">Undirected</option><option value="true">Directed</option></select></label>
      <label>Weights<select aria-label="Graph weights" value={String(graph.weighted)} onChange={e=>commit({...graph,weighted:e.target.value==='true'})}><option value="true">Weighted</option><option value="false">Unweighted</option></select></label>
    </section>
    <section className="panel graph-controls" aria-label="Graph execution controls">
      <button className="primary" onClick={run} disabled={busy||playing||!graph.nodes.length}><Play size={15}/>Run</button>
      <button className="secondary" onClick={()=>setPlaying(false)} disabled={!playing}><Pause size={15}/>Pause</button>
      <button className="secondary" onClick={()=>{setPlaying(false);setStep(s=>Math.max(0,s-1));}} disabled={busy||!frames.length||step===0}><StepBack size={15}/>Step Backward</button>
      <button className="secondary" onClick={forward} disabled={busy||!graph.nodes.length||(frames.length>0&&step===frames.length-1)}><StepForward size={15}/>Step Forward</button>
      <button className="subtle" onClick={reset}><RotateCcw size={15}/>Reset</button>
      <label className="graph-speed">Speed<select aria-label="Simulation speed" value={speed} onChange={e=>setSpeed(Number(e.target.value))}><option value="900">Slow · 0.9 s</option><option value="350">Normal · 0.35 s</option><option value="80">Fast · 0.08 s</option></select></label>
      <span className="graph-step" role="status">{busy?'Preparing trace…':frames.length?`Step ${step+1} / ${frames.length}`:'Ready'}</span>
    </section>
    {error&&<p className="graph-error" role="alert">{error}</p>}
    <div className="graph-main-grid">
      <section className="panel graph-visual">
        <div className="graph-panel-title"><h3><Network size={18}/>Graph canvas</h3><span>{graph.nodes.length} nodes · {graph.edges.length} edges</span></div>
        <div className="graph-tools" role="group" aria-label="Canvas tools">
          {[['select',Move,'Move / pan'],['add',Plus,'Add node'],['edge',GitBranch,'Connect nodes'],['delete',Trash2,'Delete']].map(([id,Icon,label])=><button key={id} className={'secondary '+(tool===id?'chosen':'')} aria-pressed={tool===id} onClick={()=>setTool(id)}><Icon size={14}/>{label}</button>)}
          <span className="graph-tool-spacer"/>
          <button className="secondary" aria-label="Zoom in" onClick={()=>zoom(1.2)}><Plus size={15}/></button><button className="secondary" aria-label="Zoom out" onClick={()=>zoom(1/1.2)}><Minus size={15}/></button>
          <button className="secondary" aria-label="Fit graph" onClick={fit}><Maximize size={15}/></button>
          <button className="secondary" onClick={()=>{setGraph(layoutGraph(graph));setView({x:0,y:0,scale:1});}}><Sparkles size={14}/>Auto layout</button>
        </div>
        <GraphCanvas graph={graph} frame={frame} start={start} end={end} tool={tool} selected={selected} select={setSelected} onMove={moveNode} onConnect={addEdge} onRemoveNode={removeNode} onRemoveEdge={removeEdge} onAddAt={addNode} onEditEdge={editEdge} view={view} setView={setView}/>
        <div className="graph-legend"><span><i className="idle"/>Unvisited</span><span><i className="queued"/>Frontier</span><span><i className="current"/>Current / inspecting</span><span><i className="visited"/>Visited</span><span><i className="route"/>Path</span></div>
        <div className="graph-edit-row"><label>Sample<select aria-label="Graph sample" value={sample} onChange={e=>setSample(e.target.value)}><option value="weighted">Weighted branches</option><option value="cycle">Cycle</option><option value="disconnected">Disconnected</option></select></label><button className="secondary" onClick={()=>{commit(sampleGraph(sample));setStart('A');setEnd('F');setFrom('A');setTo('B');setTool('select');setView({x:0,y:0,scale:1});}}>Load sample</button><button className="subtle" onClick={()=>commit({...graph,nodes:[],edges:[]})}>Clear graph</button></div>
        <details className="graph-edit-details" open><summary>Edit connections</summary>
          <div className="graph-edit-row"><label>From<select aria-label="Edge from" value={from} onChange={e=>setFrom(e.target.value)}>{graph.nodes.map(n=><option key={n.id}>{n.id}</option>)}</select></label><label>To<select aria-label="Edge to" value={to} onChange={e=>setTo(e.target.value)}>{graph.nodes.map(n=><option key={n.id}>{n.id}</option>)}</select></label><label>Weight<input aria-label="New edge weight" type="number" min="0" max="1000000" step="any" disabled={!graph.weighted} value={weight} onChange={e=>setWeight(e.target.value)}/></label><button className="secondary" onClick={()=>addEdge()}>Add edge</button><button className="secondary" onClick={()=>addNode()}>Add node</button></div>
          {graph.edges.length>0&&<div className="graph-edit-row"><label>Existing edge<select aria-label="Select existing edge" value={selectedEdge?.id??''} onChange={e=>{if(e.target.value){setSelected({type:'edge',id:e.target.value});editEdge(e.target.value);}else setSelected(null);}}><option value="">Choose an edge to edit</option>{graph.edges.map(e=><option key={e.id} value={e.id}>{e.id}: {e.from} {graph.directed?'→':'—'} {e.to}{graph.weighted?` · ${e.weight}`:''}</option>)}</select></label></div>}
          {selected&&<div className="graph-edit-row graph-selection"><strong>Selected: {selected.id}</strong>{selectedEdge&&graph.weighted&&<><label>Weight<input aria-label="Selected edge weight" type="number" min="0" max="1000000" step="any" value={edgeWeight} onChange={e=>setEdgeWeight(e.target.value)}/></label><button className="secondary" onClick={()=>{if(!edgeWeight.trim()){setError('Enter an edge weight.');return;}commit({...graph,edges:graph.edges.map(e=>e.id===selected.id?{...e,weight:Number(edgeWeight)}:e)});}}>Save weight</button></>}<button className="subtle" onClick={()=>selected.type==='node'?removeNode(selected.id):removeEdge(selected.id)}>Delete selected</button></div>}
        </details>
      </section>
      <section className="panel graph-code-panel">
        <div className="graph-panel-title"><h3><Code2 size={18}/>Code editor</h3><span>{custom?'Custom code':'Editable '+algorithm} · JavaScript</span></div>
        <GraphCodeEditor source={source} line={frame.line} disabled={busy} onChange={text=>{invalidate();setSource(text);}}/>
        <div className="graph-code-caption"><span>{source.length.toLocaleString()} / 16,000 characters</span><button className="subtle" onClick={()=>{invalidate();setSource(templates[algorithm]);}}>Restore template</button></div>
        <details className="graph-api"><summary>API guide & supported code</summary><p>Code runs in an AST interpreter inside a dedicated Worker. Use JavaScript here; C++ remains available in the Algorithm simulator.</p><p><code>graph.nodes</code> lists node IDs. <code>graph.neighbors(u)</code> returns records with <code>node</code>, <code>weight</code> and <code>edge</code>. Variables <code>start</code> and <code>end</code> follow the selectors.</p><p><code>viz.current(u)</code> selects a node; <code>viz.visit(u)</code> records a visit; <code>viz.edge(id)</code> highlights an edge. <code>viz.frontier(array, "Queue")</code> tracks that array, including subsequent push/pop/shift operations. Use "Stack" for DFS.</p><p><code>viz.distance(node, value, predecessor)</code> updates the distance table. <code>viz.path(previous)</code> displays the path from your predecessor record. <code>viz.note("Explanation")</code> supplies a step note. These annotations are required to map your variables to the drawing.</p><p>Supported: let/const, arrays, records, arithmetic, comparisons, if/else, while, for, for…of, break/continue, and array push/pop/shift/unshift/reverse/includes/indexOf/splice(start, count). Math min/max/abs/floor/ceil/round are available. Functions, recursion, classes, imports, destructuring, DOM, network and eval are unavailable. Unsupported syntax reports its line.</p><p>Limits: 24 nodes, 96 edges, 2,500 frames, 60,000 operations, 128 array entries, 16,000 source characters and a 2.5 s Worker deadline. Dijkstra requires nonnegative weights. BFS minimizes edge count; DFS finds a traversal path. Custom code controls the result.</p></details>
      </section>
    </div>
    <div className="graph-note" aria-live="polite"><Terminal size={18}/><p>{frame.explanation}</p>{frame.line>0&&<span>Line {frame.line}</span>}</div>
    <div className="graph-state-grid">
      <section className="panel graph-state"><div className="graph-panel-title"><h3>{frame.frontierKind}</h3><span>{frame.frontier.length} entries</span></div><div className="graph-sequence" aria-label="Frontier contents">{frame.frontier.length?frame.frontier.map((n,i)=><span key={i}>{display(n)}</span>):<em>Empty</em>}</div><p>{frame.frontierKind==='Stack'?'Top is on the right.':frame.frontierKind==='Queue'?'Next dequeue is on the left.':frame.frontierKind==='Unsettled set'&&algorithm==='Dijkstra'&&!custom?'Dijkstra selects the minimum distance from the unsettled set.':'Entries follow the frontier in your code.'}</p><h4>Traversal order</h4><div className="graph-sequence traversal" aria-label="Traversal order">{frame.visited.length?frame.visited.map((n,i)=><span key={i}>{i+1}. {n}</span>):<em>No nodes visited yet</em>}</div><h4>{algorithm==='Dijkstra'&&!custom?'Shortest path':'Path from code'} · {start||'—'} → {end||'—'}</h4><p className="graph-path" aria-label="Path result">{frame.path.length?frame.path.join(' → '):frame.pathStatus}</p></section>
      <section className="panel graph-state"><div className="graph-panel-title"><h3>Distance table</h3><span>{algorithm==='BFS'&&!custom?'Edge count':'From viz.distance'}</span></div><table aria-label="Graph distance table"><thead><tr><th>Node</th><th>Distance</th><th>Previous</th><th>State</th></tr></thead><tbody>{graph.nodes.map(n=><tr key={n.id} className={frame.current===n.id?'active':''}><th>{n.id}</th><td data-distance={n.id}>{display(frame.distances[n.id]??Infinity)}</td><td>{frame.previous[n.id]??'—'}</td><td>{frame.current===n.id?'Current':frame.visited.includes(n.id)?'Visited':frame.frontier.includes(n.id)?'Frontier':'Unvisited'}</td></tr>)}</tbody></table></section>
      <section className="panel graph-state"><div className="graph-panel-title"><h3>Variables</h3><span>Line {frame.line||'—'}</span></div><dl className="graph-variables"><div><dt>start → end</dt><dd>{start||'—'} → {end||'—'}</dd></div>{Object.entries(frame.variables).map(([name,value])=><div key={name}><dt>{name}</dt><dd>{display(value)}</dd></div>)}</dl>{!Object.keys(frame.variables).length&&<p>Variables appear as code executes.</p>}</section>
    </div>
  </div>;
}
