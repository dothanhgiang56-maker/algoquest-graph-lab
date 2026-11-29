import React, { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Code2, Play, X } from "lucide-react";
import { SimulationOutput, useSimulationRun } from "./SimulationRun.jsx";

export default function LoadCppDialog({
  algorithm, source, starter, stdin, decode, onLoad, onClose, children,
}) {
  const [draft, setDraft] = useState(source);
  const modal = useRef(null);
  const editor = useRef(null);
  const titleId = useId();
  const inputId = useId();
  const sourceId = useId();
  const execution = useSimulationRun();
  const busy = !!execution.phase;

  useEffect(() => {
    const dialog = modal.current;
    dialog.showModal();
    editor.current.focus();
    return () => dialog.close();
  }, []);

  function edit(text) {
    execution.cancel();
    setDraft(text);
  }

  function close() {
    execution.cancel();
    onClose();
  }

  function simulate(event) {
    event.preventDefault();
    execution.run(draft, stdin, (trace) => decode(trace, draft), (frames, result) => {
      onLoad(draft, frames, result);
    });
  }

  return createPortal(
    <dialog
      ref={modal}
      className="dialog code-editor"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
        if (event.clientX < left || event.clientX > right ||
            event.clientY < top || event.clientY > bottom) close();
      }}
    >
      <button className="dialog-x" type="button" aria-label="Close dialog" onClick={close}>
        <X size={19} />
      </button>
      <div className="editor-heading">
        <Code2 size={22} />
        <h2 id={titleId}>Load C++ code</h2>
      </div>
      <p>Paste your C++ program or edit the starter to see its execution in the {algorithm} simulator.</p>
      <form onSubmit={simulate}>
        <div className="source-label">
          <label htmlFor={sourceId}>Source code</label>
          <button className="subtle" type="button" disabled={busy} onClick={() => edit(starter)}>
            Insert starter
          </button>
        </div>
        <textarea
          id={sourceId}
          ref={editor}
          className="source-editor"
          value={draft}
          onChange={(event) => edit(event.target.value)}
          maxLength={16000}
          readOnly={busy}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
        />
        <label htmlFor={inputId}>Standard input <span className="muted">(from the simulator)</span></label>
        <textarea id={inputId} className="stdin-editor" value={stdin} rows={2} readOnly />
        <details className="syntax-help">
          <summary>C++ input and visualization API</summary>
          {children}
        </details>
        <div className="dialog-buttons">
          <button className="primary" disabled={busy || !draft.trim()}>
            <Play size={15} />
            Compile &amp; simulate
          </button>
          <button className="secondary" type="button" onClick={close}>Cancel</button>
        </div>
        {busy && <p className="compiler-result" role="status">{execution.phase}</p>}
        <SimulationOutput execution={execution} />
      </form>
    </dialog>,
    document.body,
  );
}
