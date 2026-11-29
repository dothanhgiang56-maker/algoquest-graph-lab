import React, { useEffect, useState } from 'react';
import { Network, Play, Pause, StepForward, StepBack, RotateCcw, Plus, Minus, Move, Trash2, GitBranch, Maximize, Sparkles, Terminal, Code2 } from 'lucide-react';
import { LIMITS, layoutGraph, sampleGraph, validateGraph } from './model.js';
import { cppTemplates, emptyGraphFrame, graphFrames, graphInput } from './cpp-simulation.js';
import LoadCppDialog from '../cpp/LoadCppDialog.jsx';
import { SimulationOutput, useSimulationRun } from '../cpp/SimulationRun.jsx';
import GraphCanvas from './GraphCanvas.jsx';
import GraphCodeEditor from './CodeEditor.jsx';
import './graph.css';

const saveKey = 'algoquest:graph-workspace:cpp:v1';
const oldKey = 'algoquest:graph-workspace:v1';
function restore(algorithm) {
  try {
    const draft=sessionStorage.getItem(saveKey+':'+algorithm);
    const data=JSON.parse(draft||sessionStorage.getItem(oldKey+':'+algorithm)||sessionStorage.getItem(oldKey));
    validateGraph(data.graph,data.start,data.end);
    if(data.algorithm!==algorithm)throw new Error();
    const source=draft&&typeof data.source==='string'&&data.source.length<=16000?data.source:cppTemplates[algorithm];
    return {...data,source};
  } catch {return {graph:{...sampleGraph(),weighted:algorithm==='Dijkstra'},start:'A',end:'F',algorithm,source:cppTemplates[algorithm]};}
}
function display(value) {
  if(value===Infinity)return '∞';
  if(value===undefined)return 'undefined';
  if(value===null)return 'null';
  if(typeof value==='object')return JSON.stringify(value,(_,v)=>v===Infinity?'∞':v);
  return String(value);
}

function GraphCodeHelp() {
  return <>
    <p>Write a C++ program with <code>int main()</code>. Include <code>&lt;algoquest_simulator.hpp&gt;</code> and use <code>aq::read_graph()</code> to read the graph from standard input. Its <code>nodes</code>, <code>start</code>, and <code>end</code> follow the graph setup. <code>graph.neighbors(u)</code> gives links with <code>node</code>, <code>weight</code>, and <code>edge</code>.</p>
    <p>Each <code>aq::viz</code> call records one step at the current C++ line. Use <code>current(node)</code>, <code>visit(node)</code>, and <code>edge(id)</code> for canvas highlights. Call <code>frontier(nodes, label)</code> after changing the queue, stack, or unsettled set.</p>
    <p><code>distance(node, value, previous)</code> updates the distance table. <code>path(nodes)</code> marks a route, with an empty vector for no path. <code>aq::route(graph, previous)</code> builds that vector from a predecessor map. Use <code>variable(name, value)</code> and <code>note(text)</code> to show values and explanations.</p>
  </>;
}

export default function GraphSimulator({initialAlgorithm='Dijkstra'}) {
  const [initial]=useState(()=>restore(initialAlgorithm));
  const [graph,setGraph]=useState(initial.graph),[start,setStart]=useState(initial.start),[end,setEnd]=useState(initial.end);
  const algorithm=initialAlgorithm;
  const [source,setSource]=useState(initial.source);
  const [showLoad,setShowLoad]=useState(false);
  const [frames,setFrames]=useState([]),[step,setStep]=useState(0),[playing,setPlaying]=useState(false);
  const [speed,setSpeed]=useState(350),[error,setError]=useState(''),[tool,setTool]=useState('select'),[selected,setSelected]=useState(null);
  const [view,setView]=useState({x:0,y:0,scale:1}),[sample,setSample]=useState('weighted');
  const [from,setFrom]=useState('A'),[to,setTo]=useState('B'),[weight,setWeight]=useState('1');
  const execution=useSimulationRun(),busy=!!execution.phase;
  const frame=frames[step]??emptyGraphFrame;
  function invalidate() {execution.cancel();setPlaying(false);setFrames([]);setStep(0);setError('');}
  useEffect(()=>{
    try{sessionStorage.setItem(saveKey+':'+algorithm,JSON.stringify({graph,start,end,algorithm,source}));}catch{}
  },[graph,start,end,algorithm,source]);
  useEffect(()=>{
    if(!playing||busy||!frames.length)return;
    if(step>=frames.length-1){setPlaying(false);return;}
    const id=setTimeout(()=>setStep(s=>Math.min(s+1,frames.length-1)),speed);
    return()=>clearTimeout(id);
  },[playing,busy,step,frames,speed]);
  function prepare(autoplay) {
    setError('');setPlaying(false);
    try {
      execution.run(source,graphInput(graph,start,end),trace=>graphFrames(trace,source,graph,start,end),next=>{
        setFrames(next);setStep(autoplay?0:1);setPlaying(autoplay);
      });
    }catch(e){setError(e.message);}
  }
  function run() {if(!frames.length)prepare(true);else{if(step===frames.length-1)setStep(0);setPlaying(true);}}
  function forward() {setPlaying(false);if(!frames.length)prepare(false);else setStep(s=>Math.min(s+1,frames.length-1));}
  function reset() {if(busy||execution.error)execution.cancel();setPlaying(false);setStep(0);setError('');}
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
  const custom=source!==cppTemplates[algorithm];
  const canStart=graph.nodes.length>0;
  return <div className="graph-workspace">
    <section className="panel graph-setup" aria-label="Graph setup">
      <label>Start<select aria-label="Start node" value={start} onChange={e=>{invalidate();setStart(e.target.value);}}>{graph.nodes.map(n=><option key={n.id}>{n.id}</option>)}</select></label>
      <label>End<select aria-label="End node" value={end} onChange={e=>{invalidate();setEnd(e.target.value);}}>{graph.nodes.map(n=><option key={n.id}>{n.id}</option>)}</select></label>
      <label>Edges<select aria-label="Graph direction" value={String(graph.directed)} onChange={e=>changeDirection(e.target.value==='true')}><option value="false">Undirected</option><option value="true">Directed</option></select></label>
      <label>Weights<select aria-label="Graph weights" value={String(graph.weighted)} onChange={e=>commit({...graph,weighted:e.target.value==='true'})}><option value="true">Weighted</option><option value="false">Unweighted</option></select></label>
    </section>
    <section className="panel graph-controls" aria-label="Graph execution controls">
      <button className="primary" onClick={run} disabled={busy||playing||!canStart}><Play size={15}/>{frames.length?'Run':'Compile & run'}</button>
      <button className="secondary" disabled={busy||!graph.nodes.length} onClick={()=>{setPlaying(false);setShowLoad(true);}}><Code2 size={15}/>Load code</button>
      <button className="secondary" onClick={()=>setPlaying(false)} disabled={!playing}><Pause size={15}/>Pause</button>
      <button className="secondary" onClick={()=>{setPlaying(false);setStep(s=>Math.max(0,s-1));}} disabled={busy||!frames.length||step===0}><StepBack size={15}/>Step Backward</button>
      <button className="secondary" onClick={forward} disabled={busy||!canStart||(frames.length>0&&step===frames.length-1)}><StepForward size={15}/>Step Forward</button>
      <button className="subtle" onClick={reset}><RotateCcw size={15}/>Reset</button>
      <label className="graph-speed">Speed<select aria-label="Simulation speed" value={speed} onChange={e=>setSpeed(Number(e.target.value))}><option value="900">Slow · 0.9 s</option><option value="350">Normal · 0.35 s</option><option value="80">Fast · 0.08 s</option></select></label>
      <span className="graph-step" role="status">{execution.phase||(frames.length?`Step ${step+1} / ${frames.length}`:'Ready')}</span>
    </section>
    {error&&<p className="graph-error" role="alert">{error}</p>}
    <SimulationOutput execution={execution}/>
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
        <div className="graph-panel-title"><h3><Code2 size={18}/>Code editor</h3><span>{custom?'Custom code':'Editable '+algorithm} · C++</span></div>
        <GraphCodeEditor source={source} line={frame.line} disabled={busy} label="Graph algorithm C++ code" onChange={text=>{invalidate();setSource(text);}}/>
        <div className="graph-code-caption"><span>{source.length.toLocaleString()} / 16,000 characters</span><button className="subtle" onClick={()=>{invalidate();setSource(cppTemplates[algorithm]);}}>Restore template</button></div>
        <details className="graph-api">
          <summary>C++ input and visualization API</summary>
          <GraphCodeHelp />
        </details>
      </section>
    </div>
    <div className="graph-note" aria-live="polite"><Terminal size={18}/><p>{frame.explanation}</p>{frame.line>0&&<span>Line {frame.line}</span>}</div>
    <div className="graph-state-grid">
      <section className="panel graph-state"><div className="graph-panel-title"><h3>{frame.frontierKind}</h3><span>{frame.frontier.length} entries</span></div><div className="graph-sequence" aria-label="Frontier contents">{frame.frontier.length?frame.frontier.map((n,i)=><span key={i}>{display(n)}</span>):<em>Empty</em>}</div><p>{frame.frontierKind==='Stack'?'Top is on the right.':frame.frontierKind==='Queue'?'Next dequeue is on the left.':frame.frontierKind==='Unsettled set'&&algorithm==='Dijkstra'&&!custom?'Dijkstra selects the minimum distance from the unsettled set.':'Entries follow the frontier in your code.'}</p><h4>Traversal order</h4><div className="graph-sequence traversal" aria-label="Traversal order">{frame.visited.length?frame.visited.map((n,i)=><span key={i}>{i+1}. {n}</span>):<em>No nodes visited yet</em>}</div><h4>{algorithm==='Dijkstra'&&!custom?'Shortest path':'Path from code'} · {start||'—'} → {end||'—'}</h4><p className="graph-path" aria-label="Path result">{frame.path.length?frame.path.join(' → '):frame.pathStatus}</p></section>
      <section className="panel graph-state"><div className="graph-panel-title"><h3>Distance table</h3><span>{algorithm==='BFS'&&!custom?'Edge count':'From viz.distance'}</span></div><table aria-label="Graph distance table"><thead><tr><th>Node</th><th>Distance</th><th>Previous</th><th>State</th></tr></thead><tbody>{graph.nodes.map(n=><tr key={n.id} className={frame.current===n.id?'active':''}><th>{n.id}</th><td data-distance={n.id}>{display(frame.distances[n.id]??Infinity)}</td><td>{frame.previous[n.id]??'—'}</td><td>{frame.current===n.id?'Current':frame.visited.includes(n.id)?'Visited':frame.frontier.includes(n.id)?'Frontier':'Unvisited'}</td></tr>)}</tbody></table></section>
      <section className="panel graph-state"><div className="graph-panel-title"><h3>Variables</h3><span>Line {frame.line||'—'}</span></div><dl className="graph-variables"><div><dt>start → end</dt><dd>{start||'—'} → {end||'—'}</dd></div>{Object.entries(frame.variables).map(([name,value])=><div key={name}><dt>{name}</dt><dd>{display(value)}</dd></div>)}</dl>{!Object.keys(frame.variables).length&&<p>Variables appear as code executes.</p>}</section>
    </div>
    {showLoad&&(
      <LoadCppDialog
        algorithm={algorithm}
        source={source}
        starter={cppTemplates[algorithm]}
        stdin={graphInput(graph,start,end)}
        decode={(trace,submitted)=>graphFrames(trace,submitted,graph,start,end)}
        onClose={()=>setShowLoad(false)}
        onLoad={(submitted,next,result)=>{
          setSource(submitted);
          setFrames(next);
          setStep(1);
          setError('');
          execution.showResult(result);
          setShowLoad(false);
        }}
      >
        <GraphCodeHelp />
      </LoadCppDialog>
    )}
  </div>;
}
