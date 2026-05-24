import { useState } from 'react';
import Sidebar from './components/Sidebar';
import Playground from './components/Playground';
import { TOOLS } from './registry/tools';
import './index.css';

export default function App() {
  const [activeTool, setActiveTool] = useState(null);

  return (
    <div className="app">
      <header className="app-header">
        <span className="header-logo">Loop<span>Tools</span></span>
        <div className="header-sep" />
        <span className="header-count">{TOOLS.length} tools</span>
      </header>
      <div className="app-body">
        <Sidebar activeTool={activeTool} onSelect={setActiveTool} />
        <Playground tool={activeTool} />
      </div>
    </div>
  );
}
