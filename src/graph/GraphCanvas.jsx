import React, { useEffect, useRef, useState } from 'react';

export default function GraphCanvas({ graph, frame, start, end, tool, selected, select, onMove, onConnect, onRemoveNode, onRemoveEdge, onAddAt, onEditEdge, view, setView }) {
  const svg = useRef(null), drag = useRef(null), [linkStart, setLinkStart] = useState(null);
  useEffect(()=>{setLinkStart(null);},[tool]);
  useEffect(()=>{if(linkStart&&!graph.nodes.some(n=>n.id===linkStart))setLinkStart(null);},[graph.nodes,linkStart]);
  function position(event) {
    const point = svg.current.createSVGPoint(); point.x=event.clientX;point.y=event.clientY;
    return point.matrixTransform(svg.current.getScreenCTM().inverse());
  }
  function down(event, id) {
    if (event.button !== 0) return;
    event.stopPropagation();
    if (id) {
      select({type:'node',id});
      if(tool==='delete'){onRemoveNode(id);return;}
      if(tool==='edge') {
        if(linkStart&&linkStart!==id){onConnect(linkStart,id);setLinkStart(null);} else setLinkStart(id);
        return;
      }
    } else if(tool==='add') {const p=position(event);onAddAt((p.x-view.x)/view.scale,(p.y-view.y)/view.scale);return;}
    if (!id && tool!=='select') return;
    const p=position(event), node=graph.nodes.find(n=>n.id===id);
    drag.current={id,p, moved:false, origin:node?{x:node.x,y:node.y}:{x:view.x,y:view.y}};
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function move(event) {
    if(!drag.current)return;
    const p=position(event), d=drag.current, dx=p.x-d.p.x,dy=p.y-d.p.y;
    if(Math.abs(dx)+Math.abs(dy)>2)d.moved=true;
    if(d.id)onMove(d.id,d.origin.x+dx/view.scale,d.origin.y+dy/view.scale);
    else setView({...view,x:d.origin.x+dx,y:d.origin.y+dy});
  }
  const edges=graph.edges.map(edge=>{
    const a=graph.nodes.find(n=>n.id===edge.from),b=graph.nodes.find(n=>n.id===edge.to);
    const dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy)||1;
    const reciprocal=graph.directed&&graph.edges.some(e=>e.from===edge.to&&e.to===edge.from);
    const offset=reciprocal?20:0, mx=(a.x+b.x)/2-dy/length*offset,my=(a.y+b.y)/2+dx/length*offset;
    const ax=a.x+dx/length*24,ay=a.y+dy/length*24,bx=b.x-dx/length*28,by=b.y-dy/length*28;
    const path=`M ${ax} ${ay} Q ${mx} ${my} ${bx} ${by}`;
    const active=frame?.activeEdge===edge.id, route=frame?.pathEdges.includes(edge.id);
    const cls=route?'route':active?'inspecting':selected?.type==='edge'&&selected.id===edge.id?'selected':'';
    function choose(event){event.stopPropagation();if(tool==='delete')onRemoveEdge(edge.id);else{select({type:'edge',id:edge.id});onEditEdge(edge.id);}}
    return <g key={edge.id} className={'graph-edge '+cls} data-edge={edge.id} onPointerDown={e=>e.stopPropagation()}>
      <path className="edge-line" d={path} markerEnd={graph.directed?`url(#graph-arrow-${route?'route':active?'active':'normal'})`:undefined} />
      <path className="edge-hit" d={path} onClick={choose} />
      <g className="edge-label" transform={`translate(${mx},${my})`} role="button" tabIndex={0}
        aria-label={`Edge ${edge.id}: ${edge.from} to ${edge.to}${graph.weighted?`, weight ${edge.weight}`:''}`}
        onClick={choose} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(e);}}}>
        <rect x={graph.weighted?-33:-19} y="-11" width={graph.weighted?66:38} height="22" rx="7" />
        <text textAnchor="middle" dy="4">{edge.id}{graph.weighted?` · ${edge.weight}`:''}</text>
      </g>
    </g>;
  });
  return <div className={'graph-canvas-shell tool-'+tool}>
    <svg ref={svg} className="graph-canvas" viewBox="0 0 720 460" aria-label="Interactive graph canvas"
      onPointerDown={e=>down(e,null)} onPointerMove={move} onPointerUp={()=>{drag.current=null;}}
      onPointerCancel={()=>{drag.current=null;}} onWheel={e=>{
        const p=position(e), next=Math.max(.45,Math.min(2.4,view.scale*(e.deltaY>0?.9:1.1))), ratio=next/view.scale;
        setView({scale:next,x:p.x-(p.x-view.x)*ratio,y:p.y-(p.y-view.y)*ratio});
      }}>
      <defs>
        <pattern id="graph-dots" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="#34405d" /></pattern>
        {['normal','active','route'].map((type,i)=><marker key={type} id={'graph-arrow-'+type} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill={['#7887a7','#f3c56b','#72d9d3'][i]} /></marker>)}
      </defs>
      <rect width="720" height="460" fill="url(#graph-dots)" />
      <g transform={`translate(${view.x},${view.y}) scale(${view.scale})`}>{edges}
        {graph.nodes.map(node=>{
          const current=frame?.current===node.id, visited=frame?.visited.includes(node.id), path=frame?.path.includes(node.id);
          const frontier=frame?.frontier.includes(node.id), activeLink=tool==='edge'&&linkStart===node.id;
          return <g key={node.id} data-node={node.id} data-state={path?'path':current?'current':visited?'visited':frontier?'queued':'idle'}
            className={'graph-node '+(path?'route ':current?'current ':visited?'visited ':frontier?'queued ':'')+(selected?.type==='node'&&selected.id===node.id||activeLink?'selected':'')}
            transform={`translate(${node.x},${node.y})`} role="button" tabIndex={0}
            aria-label={`Node ${node.id}${node.id===start?', start':''}${node.id===end?', end':''}`}
            onPointerDown={e=>down(e,node.id)} onKeyDown={e=>{
              if(e.key==='Enter'||e.key===' '){e.preventDefault();select({type:'node',id:node.id});if(tool==='edge'){if(linkStart&&linkStart!==node.id){onConnect(linkStart,node.id);setLinkStart(null);}else setLinkStart(node.id);}}
              if(e.key==='Delete')onRemoveNode(node.id);
              const delta={ArrowLeft:[-12,0],ArrowRight:[12,0],ArrowUp:[0,-12],ArrowDown:[0,12]}[e.key];
              if(delta){e.preventDefault();onMove(node.id,node.x+delta[0],node.y+delta[1]);}
            }}>
            <circle r="24" /><text textAnchor="middle" dy="5">{node.id}</text>
            {(node.id===start||node.id===end)&&<text className="node-tag" y="-34" textAnchor="middle">{node.id===start?'START':''}{node.id===start&&node.id===end?' / ':''}{node.id===end?'END':''}</text>}
          </g>;
        })}
      </g>
    </svg>
    <div className="graph-canvas-hint">{tool==='edge'?'Select two nodes to connect.':tool==='add'?'Click the canvas to add a node.':tool==='delete'?'Select a node or edge to delete.':'Drag nodes to move · Drag background to pan · Scroll to zoom'}</div>
  </div>;
}
