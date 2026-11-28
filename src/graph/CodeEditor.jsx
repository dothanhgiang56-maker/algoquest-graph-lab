import React, { useMemo, useRef, useLayoutEffect } from 'react';
import { tokenizer } from 'acorn';

function highlight(source) {
  const pieces = [];
  let offset = 0;
  try {
    const tokens = tokenizer(source, { ecmaVersion: 2022 });
    for (;;) {
      const token = tokens.getToken();
      if (token.type.label === 'eof') break;
      if (token.start > offset) pieces.push({ text: source.slice(offset, token.start), type: 'plain' });
      pieces.push({ text: source.slice(token.start, token.end), type: token.type.keyword ? 'keyword'
        : ['string','num'].includes(token.type.label) ? token.type.label : token.type.label === 'name' ? 'name' : 'operator' });
      offset = token.end;
    }
  } catch { /* An unfinished edit still displays as plain text. */ }
  pieces.push({ text: source.slice(offset), type: 'plain' });
  const lines = [[]];
  for (const piece of pieces) piece.text.split('\n').forEach((text, i) => {
    if (i) lines.push([]);
    lines.at(-1).push({ text, type: text.trim().startsWith('//') ? 'comment' : piece.type });
  });
  return lines;
}

export default function GraphCodeEditor({ source, onChange, line, disabled }) {
  const lines = useMemo(() => highlight(source), [source]);
  const input = useRef(null), paint = useRef(null), numbers = useRef(null);
  function sync() {
    paint.current.scrollTop = input.current.scrollTop;
    paint.current.scrollLeft = input.current.scrollLeft;
    numbers.current.scrollTop = input.current.scrollTop;
  }
  useLayoutEffect(() => {
    const editor = input.current;
    if (!line) return;
    const top = (line - 1) * 22;
    if (top < editor.scrollTop || top + 22 > editor.scrollTop + editor.clientHeight - 28) {
      editor.scrollTop = Math.max(0, top - editor.clientHeight / 2);
      sync();
    }
  }, [line]);
  return <div className="graph-code-wrap">
    <div className="graph-line-numbers" ref={numbers} aria-hidden="true">
      {lines.map((_, i) => <div className={i + 1 === line ? 'executing' : ''} key={i}>{i + 1 === line ? '▸' : ''}{i + 1}</div>)}
    </div>
    <pre className="graph-code-paint" ref={paint} aria-hidden="true">{lines.map((parts,i) =>
      <div className={i+1===line?'executing':''} key={i}>{parts.map((p,k)=><span className={'syntax-'+p.type} key={k}>{p.text}</span>)}{'\n'}</div>)}</pre>
    <textarea ref={input} aria-label="Graph algorithm code" value={source} spellCheck={false}
      autoCapitalize="off" autoCorrect="off" readOnly={disabled} wrap="off" onScroll={sync}
      onChange={e=>onChange(e.target.value)} maxLength={16000}
      onKeyDown={e=>{
        if(e.key==='Tab'&&!disabled){e.preventDefault(); const el=e.currentTarget, start=el.selectionStart, end=el.selectionEnd;
          onChange(source.slice(0,start)+'  '+source.slice(end));
          requestAnimationFrame(()=>{el.selectionStart=el.selectionEnd=start+2;});}
      }} />
  </div>;
}
