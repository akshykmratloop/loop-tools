import { Suspense, useRef, useState } from 'react';
import ExportModal from './ExportModal';

export default function Playground({ tool, onMenuOpen }) {
  const canvasRef = useRef(null);
  const [showExport, setShowExport] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);

  if (!tool) {
    return (
      <div className="playground">
        <div className="playground-empty">
          <div className="playground-empty-icon">🔧</div>
          <div className="playground-empty-text">No tool selected</div>
          <div className="playground-empty-hint">Pick a tool from the sidebar to start</div>
          <button className="toolbar-btn playground-empty-pick" onClick={onMenuOpen}>
            Browse Tools
          </button>
        </div>
      </div>
    );
  }

  const ToolComponent = tool.component;

  return (
    <div className={`playground ${fullscreen ? 'fullscreen' : ''}`} style={fullscreen ? {
      position: 'fixed', inset: 0, zIndex: 150, background: 'var(--bg)'
    } : {}}>
      <div className="playground-toolbar">
        <span className="playground-tool-name">{tool.icon} {tool.name}</span>
        <span className="playground-tool-tag">{tool.tag}</span>
        <div className="playground-toolbar-sep" />
        <button className="toolbar-btn" onClick={() => setFullscreen(f => !f)}>
          {fullscreen ? '⊡ Exit' : '⊞ Full'}
        </button>
        <button className="toolbar-btn primary" onClick={() => setShowExport(true)}>
          ↑ Export
        </button>
      </div>
      <div className="playground-canvas" ref={canvasRef}>
        <Suspense fallback={
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text3)', fontSize: 13 }}>
            Loading {tool.name}…
          </div>
        }>
          <ToolComponent />
        </Suspense>
      </div>
      {showExport && (
        <ExportModal tool={tool} playgroundRef={canvasRef} onClose={() => setShowExport(false)} />
      )}
    </div>
  );
}
