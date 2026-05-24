import { useState, useCallback, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import Playground from './components/Playground';
import { TOOLS } from './registry/tools';
import './index.css';

export default function App() {
  const [activeTool, setActiveTool] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleSelect = useCallback((tool) => {
    setActiveTool(tool);
    setSidebarOpen(false);
  }, []);

  // Close sidebar on Escape
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') setSidebarOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="app">
      <header className="app-header">
        <button
          className="header-menu-btn"
          onClick={() => setSidebarOpen(o => !o)}
          aria-label="Toggle tool list"
          aria-expanded={sidebarOpen}
        >
          <span className={`hamburger ${sidebarOpen ? 'open' : ''}`} />
        </button>
        <span className="header-logo">Loop<span>Tools</span></span>
        <div className="header-sep" />
        <span className="header-count">{TOOLS.length} tools</span>
      </header>
      <div className="app-body">
        {sidebarOpen && (
          <div className="sidebar-backdrop" onClick={() => setSidebarOpen(false)} aria-hidden="true" />
        )}
        <Sidebar activeTool={activeTool} onSelect={handleSelect} mobileOpen={sidebarOpen} />
        <Playground tool={activeTool} onMenuOpen={() => setSidebarOpen(true)} />
      </div>
    </div>
  );
}
