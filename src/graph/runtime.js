import { parse } from 'acorn';
import { LIMITS, neighbors, validateGraph } from './model.js';

// This is an interpreter, never eval/Function. User values cannot contain host
// functions or prototype references. The Worker adds a second termination limit.
const forbidden = new Set(['__proto__', 'prototype', 'constructor']);
const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
export function traceGraph(source, graph, start, end) {
  validateGraph(graph, start, end);
  if (typeof source !== 'string' || source.length > 16000) throw new Error('Use at most 16,000 characters of code.');
  let ast;
  try { ast = parse(source, { ecmaVersion: 2022, locations: true }); }
  catch (error) { throw new Error(`Line ${error.loc?.line ?? 1}: ${error.message}`); }
  const graphView = Object.assign(Object.create(null), { nodes: graph.nodes.map(n => n.id) });
  const viz = Object.create(null), math = Object.create(null);
  const scopes = [new Map([['graph', { value: graphView, constant: true }], ['viz', { value: viz, constant: true }],
    ['Math', { value: math, constant: true }], ['start', { value: start, constant: true }], ['end', { value: end, constant: true }],
    ['Infinity', { value: Infinity, constant: true }]])];
  const frames = [], ids = new Set(graph.nodes.map(n => n.id));
  const state = { current: null, visited: [], frontier: [], frontierKind: 'Frontier', activeEdge: null,
    distances: Object.fromEntries([...ids].map(id => [id, Infinity])), previous: {}, path: [], pathEdges: [], pathStatus: 'Not computed' };
  let frontier = [], operations = 0, created = 0, depth = 0, note = '';
  const began = Date.now();
  function fail(node, message) { throw new Error(`Line ${node?.loc?.start.line ?? 1}: ${message}`); }
  function budget(node) {
    if (++operations > LIMITS.operations || Date.now() - began > 1200) fail(node, 'Execution limit reached. Check loops or reduce the input.');
  }
  function allocate(count, node) {
    created += count;
    if (created > 18000) fail(node, 'Allocation limit reached.');
  }
  function keyOf(value, node) {
    if (!['string', 'number'].includes(typeof value)) fail(node, 'Use a string or number as a property key.');
    const key = String(value);
    if (forbidden.has(key)) fail(node, 'Prototype access is not allowed.');
    if (key.length > 128) fail(node, 'Property key is too long.');
    return key;
  }
  function bounded(value, node) {
    if (typeof value === 'string' && value.length > 4096) fail(node, 'String limit exceeded.');
    if (typeof value === 'number' && Number.isNaN(value)) fail(node, 'Calculation produced NaN.');
    return value;
  }
  function copy(value, level = 0) {
    budget(ast);
    if (level > 6) return '…';
    if (value === graphView || value === viz || value === math) return '[API]';
    if (Array.isArray(value)) return value.map(v => copy(v, level + 1));
    if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k,v]) => [k, copy(v, level + 1)]));
    return value;
  }
  function record(node, explanation) {
    budget(node);
    if (frames.length >= LIMITS.frames) fail(node, `Trace exceeds ${LIMITS.frames} steps.`);
    const visible = new Map(scopes.flatMap(scope => [...scope]));
    const variables = [...visible].filter(([id]) => !['graph','viz','Math','Infinity','start','end'].includes(id));
    if (variables.length > 48) fail(node, 'Use at most 48 visible variables.');
    state.frontier = copy(frontier);
    frames.push({ ...copy(state), variables: Object.fromEntries(variables.map(([id,entry]) => [id,copy(entry.value)])),
      line: node.loc.start.line, explanation: note || explanation });
    note = '';
  }
  function lookup(id, node) {
    if (forbidden.has(id)) fail(node, 'This identifier is not allowed.');
    for (let i = scopes.length - 1; i >= 0; i--) if (scopes[i].has(id)) return scopes[i].get(id);
    fail(node, `Unknown identifier '${id}'. Only the documented JavaScript subset and graph/viz APIs are available.`);
  }
  function declare(id, value, constant, node) {
    if (node.type !== 'Identifier' || forbidden.has(id)) fail(node, 'Use a simple variable name.');
    if (scopes.at(-1).has(id)) fail(node, `'${id}' is already declared.`);
    scopes.at(-1).set(id, { value, constant });
  }
  function member(node) {
    const object = evaluate(node.object), key = keyOf(node.computed ? evaluate(node.property) : node.property.name, node);
    if (!object || typeof object !== 'object') fail(node, 'Property access requires an array or record.');
    if (object === viz || object === math) fail(node, 'Call API methods directly.');
    return { object, key };
  }
  function reference(node) {
    if (node.type === 'Identifier') {
      const entry = lookup(node.name, node);
      return { get: () => entry.value, set: v => { if (entry.constant) fail(node, 'Cannot reassign a const variable.'); entry.value = bounded(v,node); } };
    }
    if (node.type !== 'MemberExpression') fail(node, 'Invalid assignment target.');
    const { object, key } = member(node);
    if (object === graphView) fail(node, 'Graph API is read-only.');
    if (Array.isArray(object) && (!/^\d+$/.test(key) || Number(key) >= 256)) fail(node, 'Array indices must be between 0 and 255.');
    return { get: () => own(object,key) ? object[key] : undefined, set: value => {
      if (!own(object,key)) { allocate(1,node); if (Object.keys(object).length >= 128) fail(node, 'Record or array size limit exceeded.'); }
      object[key] = bounded(value,node);
    } };
  }
  function nodeId(value, node) { if (!ids.has(value)) fail(node, `Unknown node '${value}'.`); return value; }
  function api(name, args, node) {
    const [a,b,c] = args;
    switch (name) {
      case 'current': state.current = nodeId(a,node); state.activeEdge = null; note = `Examine node ${a}.`; break;
      case 'visit':
        nodeId(a,node);
        if (!state.visited.includes(a)) state.visited.push(a);
        note = `Visit ${a}. Traversal: ${state.visited.join(' → ')}.`; break;
      case 'edge':
        if (!graph.edges.some(e => e.id === a)) fail(node, `Unknown edge '${a}'.`);
        state.activeEdge = a; note = `Inspect edge ${a}.`; break;
      case 'frontier':
        if (!Array.isArray(a) || a.some(v => !ids.has(v))) fail(node, 'viz.frontier expects an array of node IDs.');
        frontier = a; state.frontierKind = typeof b === 'string' ? b : 'Frontier';
        note = `Track ${state.frontierKind}; mutations to this array appear after every statement.`; break;
      case 'distance':
        nodeId(a,node);
        if (typeof b !== 'number' || b < 0 || !Number.isFinite(b)) fail(node, 'A distance must be a finite nonnegative number.');
        state.distances[a] = b;
        if (c !== undefined) { nodeId(c,node); state.previous[a] = c; }
        note = `Set distance[${a}] = ${b}${c !== undefined ? ` via ${c}` : ''}.`; break;
      case 'path': {
        if (!a || Array.isArray(a) || typeof a !== 'object') fail(node, 'viz.path expects a predecessor record.');
        const path = [end], seen = new Set(path), pathEdges = [];
        let cursor = end;
        while (cursor !== start) {
          const parent = own(a,cursor) ? a[cursor] : undefined;
          if (parent === undefined || parent === null) {
            state.path = []; state.pathEdges = []; state.pathStatus = 'No path';
            note = `No path from ${start} to ${end} in the supplied predecessor record.`;
            return;
          }
          nodeId(parent,node);
          const edge = neighbors(graph,parent).find(link => link.node === cursor);
          if (!edge || seen.has(parent)) fail(node, 'Invalid predecessor chain: missing edge or cycle.');
          pathEdges.unshift(edge.edge); path.unshift(parent); seen.add(parent); cursor = parent;
        }
        state.path = path; state.pathEdges = pathEdges; state.pathStatus = 'Path found'; state.activeEdge = null;
        note = `Path: ${path.join(' → ')}. Cost: ${pathEdges.reduce((s,id) => s + (graph.weighted ? graph.edges.find(e=>e.id===id).weight : 1),0)}.`;
        break;
      }
      case 'note': if (typeof a !== 'string') fail(node, 'viz.note expects text.'); note = a; break;
      default: fail(node, `Unknown viz API '${name}'.`);
    }
  }
  function call(node) {
    if (node.callee.type !== 'MemberExpression') fail(node, 'Only graph, viz, Math and documented array methods may be called.');
    const callee = node.callee;
    const object = evaluate(callee.object), name = keyOf(callee.computed ? evaluate(callee.property) : callee.property.name,node);
    const args = node.arguments.map(arg => evaluate(arg));
    if (object === graphView && name === 'neighbors') {
      nodeId(args[0],node); const list = neighbors(graph,args[0]).map(x=>Object.assign(Object.create(null),x));
      allocate(list.length * 4,node); return list;
    }
    if (object === viz) return api(name,args,node);
    if (object === math && ['min','max','abs','floor','ceil','round'].includes(name)) {
      if (!args.length || args.some(v => typeof v !== 'number')) fail(node, 'Math methods require numeric arguments.');
      return bounded(Math[name](...args),node);
    }
    if (!Array.isArray(object)) fail(node, 'Method is outside the supported subset.');
    if (['push','unshift'].includes(name)) {
      if (object.length + args.length > 128) fail(node, 'Array limit is 128 entries.');
      allocate(args.length,node); return Array.prototype[name].apply(object,args);
    }
    if (['pop','shift','reverse'].includes(name) && !args.length) return Array.prototype[name].call(object);
    if (['includes','indexOf'].includes(name)) return Array.prototype[name].call(object,args[0]);
    if (name === 'splice' && args.length === 2 && args.every(Number.isInteger)) return object.splice(...args);
    fail(node, `Array method '${name}' is not supported. See the API guide.`);
  }
  function binary(op,a,b,node) {
    switch (op) {
      case '+': return bounded(a+b,node); case '-': return bounded(a-b,node); case '*': return bounded(a*b,node);
      case '/': if (b===0) fail(node,'Division by zero.'); return bounded(a/b,node);
      case '%': if (b===0) fail(node,'Division by zero.'); return bounded(a%b,node);
      case '<': return a<b; case '<=': return a<=b; case '>': return a>b; case '>=': return a>=b;
      case '===': return a===b; case '!==': return a!==b; case '==': return a==b; case '!=': return a!=b;
      default: fail(node,`Unsupported operator '${op}'.`);
    }
  }
  function evaluate(node) {
    budget(node);
    if (++depth > 80) fail(node,'Expression nesting limit exceeded.');
    try {
      switch (node.type) {
        case 'Literal': if (node.regex || node.bigint) fail(node,'Regex and BigInt literals are unsupported.'); return bounded(node.value,node);
        case 'Identifier': return lookup(node.name,node).value;
        case 'ArrayExpression': if(node.elements.length>128) fail(node,'Array limit is 128.'); allocate(node.elements.length,node); return node.elements.map(e=>e?evaluate(e):undefined);
        case 'ObjectExpression': {
          if(node.properties.length>128) fail(node,'Record limit is 128.');
          allocate(node.properties.length,node); const object=Object.create(null);
          for(const p of node.properties) {
            if(p.type!=='Property'||p.method||p.kind!=='init') fail(p,'Use plain record properties.');
            const key=keyOf(p.computed?evaluate(p.key):(p.key.name??p.key.value),p); object[key]=evaluate(p.value);
          }
          return object;
        }
        case 'MemberExpression': { const {object,key}=member(node); return own(object,key)?object[key]:undefined; }
        case 'CallExpression': return call(node);
        case 'BinaryExpression': return binary(node.operator,evaluate(node.left),evaluate(node.right),node);
        case 'LogicalExpression': {
          const left=evaluate(node.left);
          if(node.operator==='&&') return left && evaluate(node.right);
          if(node.operator==='||') return left || evaluate(node.right);
          if(node.operator==='??') return left ?? evaluate(node.right);
          fail(node,'Unsupported logical operator.'); break;
        }
        case 'ConditionalExpression': return evaluate(evaluate(node.test)?node.consequent:node.alternate);
        case 'UnaryExpression': {
          const value=evaluate(node.argument);
          if(node.operator==='!') return !value;
          if(node.operator==='-') return bounded(-value,node);
          if(node.operator==='+') return bounded(+value,node);
          fail(node,'Unsupported unary operator.'); break;
        }
        case 'AssignmentExpression': {
          const ref=reference(node.left), right=evaluate(node.right);
          const value=node.operator==='='?right:binary(node.operator.slice(0,-1),ref.get(),right,node);
          ref.set(value); return value;
        }
        case 'UpdateExpression': {
          const ref=reference(node.argument), old=ref.get();
          if(typeof old!=='number') fail(node,'Increment requires a number.');
          const value=old+(node.operator==='++'?1:-1); ref.set(value); return node.prefix?value:old;
        }
        default: fail(node,`Unsupported syntax '${node.type}'. See the API guide; functions, imports and browser APIs are unavailable.`);
      }
    } finally { depth--; }
  }
  function scope(fn) { scopes.push(new Map()); try { return fn(); } finally { scopes.pop(); } }
  function sequence(body) { for(const node of body) { const flow=execute(node); if(flow) return flow; } }
  function condition(node) { const value=Boolean(evaluate(node)); record(node,`Condition is ${value}.`); return value; }
  function execute(node) {
    budget(node);
    if (++depth > 80) fail(node,'Block nesting limit exceeded.');
    try {
      switch(node.type) {
        case 'Program': return sequence(node.body);
        case 'BlockStatement': return scope(()=>sequence(node.body));
        case 'EmptyStatement': return;
        case 'VariableDeclaration':
          if(node.kind==='var') fail(node,'Use let or const for explicit block scope.');
          for(const d of node.declarations) declare(d.id.name,d.init?evaluate(d.init):undefined,node.kind==='const',d.id);
          record(node,'Declare or initialize variables.'); return;
        case 'ExpressionStatement': evaluate(node.expression); record(node,'Execute statement.'); return;
        case 'IfStatement': return execute(condition(node.test)?node.consequent:(node.alternate??{type:'EmptyStatement',loc:node.loc}));
        case 'WhileStatement':
          while(condition(node.test)) { const flow=execute(node.body); if(flow==='break')break; }
          return;
        case 'ForStatement': return scope(()=>{
          if(node.init) { if(node.init.type==='VariableDeclaration') execute(node.init); else {evaluate(node.init);record(node.init,'Initialize loop.');} }
          while(node.test?condition(node.test):condition({type:'Literal',value:true,loc:node.loc})) {
            if(execute(node.body)==='break')break;
            if(node.update){evaluate(node.update);record(node.update,'Update loop.');}
          }
        });
        case 'ForOfStatement': {
          if(node.await||node.left.type!=='VariableDeclaration'||node.left.declarations.length!==1) fail(node,'Use for (const item of array).');
          const iterable=evaluate(node.right);
          if(!Array.isArray(iterable)) fail(node,'for…of requires an array.');
          let i=0;
          while(i<iterable.length) {
            const flow=scope(()=>{
              const id=node.left.declarations[0].id;
              declare(id.name,iterable[i++],node.left.kind==='const',id); record(node,'Read next item from the collection.');
              return execute(node.body);
            });
            if(flow==='break')break;
          }
          return;
        }
        case 'BreakStatement': case 'ContinueStatement':
          if(node.label)fail(node,'Labels are unsupported.'); record(node,node.type==='BreakStatement'?'Leave this loop.':'Continue to the next iteration.');
          return node.type==='BreakStatement'?'break':'continue';
        default: fail(node,`Unsupported statement '${node.type}'. Use let/const, if, while, for or for…of and the graph/viz APIs.`);
      }
    } finally { depth--; }
  }
  record(ast, 'Ready. Run or step forward to execute your code.');
  execute(ast);
  if(!frames.length) throw new Error('Enter an executable statement.');
  return frames;
}
