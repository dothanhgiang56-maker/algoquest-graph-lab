import React, { useMemo, useRef, useLayoutEffect } from 'react';

const cppToken = /\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$)|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|#[ \t]*\w+|\b(?:alignas|alignof|auto|bool|break|case|char|class|concept|const|constexpr|consteval|continue|decltype|default|delete|do|double|else|enum|explicit|false|float|for|if|inline|int|long|namespace|new|nullptr|private|public|requires|return|short|signed|sizeof|static|struct|switch|template|this|true|typename|union|unsigned|using|void|while)\b|\b(?:0[xX][\da-fA-F]+|\d+(?:\.\d+)?)\b|[{}()[\]<>,.*+/%&|=^!~?:;-]/g;

function highlight(source) {
  const pieces = [];
  let offset = 0;
  for (const { 0: text, index } of source.matchAll(cppToken)) {
    if (index > offset) pieces.push({ text: source.slice(offset, index), type: 'plain' });
    const type = text.startsWith('//') || text.startsWith('/*') ? 'comment'
      : /^["']/.test(text) ? 'string'
      : /^\d/.test(text) ? 'num'
      : /^[a-z#]/.test(text) ? 'keyword' : 'operator';
    pieces.push({ text, type });
    offset = index + text.length;
  }
  pieces.push({ text: source.slice(offset), type: 'plain' });
  const lines = [[]];
  for (const piece of pieces) piece.text.split('\n').forEach((text, i) => {
    if (i) lines.push([]);
    lines.at(-1).push({ text, type: piece.type });
  });
  return lines;
}

export default function GraphCodeEditor({ source, onChange, line, disabled, label }) {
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
    <textarea ref={input} aria-label={label} value={source} spellCheck={false}
      autoCapitalize="off" autoCorrect="off" readOnly={disabled} wrap="off" onScroll={sync}
      onChange={e=>onChange(e.target.value)} maxLength={16000}
      onKeyDown={e=>{
        if(e.key==='Tab'&&!disabled){e.preventDefault(); const el=e.currentTarget, start=el.selectionStart, end=el.selectionEnd;
          if(source.length-(end-start)+2>16000)return;
          onChange(source.slice(0,start)+'  '+source.slice(end));
          requestAnimationFrame(()=>{el.selectionStart=el.selectionEnd=start+2;});}
      }} />
  </div>;
}
