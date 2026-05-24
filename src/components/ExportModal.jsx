import { useState } from 'react';

export default function ExportModal({ tool, playgroundRef, onClose }) {
  const [copied, setCopied] = useState(false);

  function captureScreenshot() {
    const container = playgroundRef?.current;
    if (!container) return;
    const canvas = container.querySelector('canvas');
    if (!canvas) { alert('No canvas found in this tool. Try after interacting with it.'); return; }
    try {
      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `${tool.id}-screenshot.png`;
      a.click();
    } catch {
      alert('Screenshot failed (canvas may be cross-origin tainted).');
    }
  }

  const importSnippet = `import { Suspense, lazy } from 'react';

// From: loop-tools — ${tool.name}
const ${toPascal(tool.id)} = lazy(() =>
  import('loop-tools/tools/${tool.id}')
);

export default function App() {
  return (
    <Suspense fallback={<div>Loading…</div>}>
      <${toPascal(tool.id)} />
    </Suspense>
  );
}`;

  function copyCode() {
    navigator.clipboard.writeText(importSnippet).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  }

  function copyConfig() {
    const cfg = JSON.stringify({ tool: tool.id, name: tool.name, category: tool.category, tag: tool.tag }, null, 2);
    navigator.clipboard.writeText(cfg).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  }

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <span className="modal-title">Export — {tool.name}</span>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          <div className="export-section">
            <div className="export-section-title">Output</div>
            <div className="export-options">
              <div className="export-option" onClick={captureScreenshot}>
                <div className="export-option-icon">🖼️</div>
                <div className="export-option-name">Screenshot</div>
                <div className="export-option-desc">Save current canvas as PNG</div>
              </div>
              <div className="export-option" onClick={copyCode}>
                <div className="export-option-icon">{copied ? '✅' : '📋'}</div>
                <div className="export-option-name">{copied ? 'Copied!' : 'Copy Import'}</div>
                <div className="export-option-desc">React import snippet</div>
              </div>
              <div className="export-option" onClick={copyConfig}>
                <div className="export-option-icon">⚙️</div>
                <div className="export-option-name">Config JSON</div>
                <div className="export-option-desc">Tool metadata as JSON</div>
              </div>
            </div>
          </div>
          <div className="export-section">
            <div className="export-section-title">Import Snippet</div>
            <div className="code-block">{importSnippet}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function toPascal(str) {
  return str.split('-').map(s => s[0].toUpperCase() + s.slice(1)).join('');
}
