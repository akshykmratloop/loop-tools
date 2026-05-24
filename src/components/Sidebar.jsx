import { useState, useMemo } from 'react';
import { TOOLS, CATEGORIES } from '../registry/tools';

export default function Sidebar({ activeTool, onSelect, mobileOpen }) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    if (!query.trim()) return TOOLS;
    const q = query.toLowerCase();
    return TOOLS.filter(t =>
      t.name.toLowerCase().includes(q) ||
      t.tag.toLowerCase().includes(q) ||
      t.category.toLowerCase().includes(q)
    );
  }, [query]);

  const byCategory = useMemo(() => {
    const map = {};
    for (const cat of CATEGORIES) {
      const items = filtered.filter(t => t.category === cat);
      if (items.length) map[cat] = items;
    }
    return map;
  }, [filtered]);

  return (
    <div className={`sidebar ${mobileOpen ? 'sidebar--open' : ''}`}>
      <div className="sidebar-search">
        <input
          placeholder="Search tools…"
          value={query}
          onChange={e => setQuery(e.target.value)}
        />
      </div>
      <div className="sidebar-list">
        {Object.entries(byCategory).map(([cat, items]) => (
          <div key={cat}>
            <div className="sidebar-category">{cat}</div>
            {items.map(tool => (
              <div
                key={tool.id}
                className={`sidebar-item ${activeTool?.id === tool.id ? 'active' : ''}`}
                onClick={() => onSelect(tool)}
              >
                <div className="sidebar-item-icon">{tool.icon}</div>
                <div className="sidebar-item-info">
                  <div className="sidebar-item-name">{tool.name}</div>
                  <div className="sidebar-item-tag">{tool.tag}</div>
                </div>
              </div>
            ))}
          </div>
        ))}
        {Object.keys(byCategory).length === 0 && (
          <div style={{ padding: '20px 6px', fontSize: 12, color: 'var(--text3)', textAlign: 'center' }}>
            No tools match &ldquo;{query}&rdquo;
          </div>
        )}
      </div>
    </div>
  );
}
