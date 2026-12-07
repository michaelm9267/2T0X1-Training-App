import { useState } from 'react';
import CmosQueryBuilder from '../CmosQuery/CmosQueryBuilder';
import './tools.css';

// Work aids for the shop floor. Add a tool here and it gets its own button in the Tools tab.
const TOOLS = [
  { id: 'cmos-query', label: 'CMOS Query Builder', blurb: 'Build an Oracle SQL script for the CMOS web query', Tool: CmosQueryBuilder },
];

function ToolsCenter() {
  const [active, setActive] = useState(TOOLS[0].id);
  const current = TOOLS.find(t => t.id === active) || TOOLS[0];
  const { Tool } = current;
  return (
    <main className="tools">
      <div className="tools-workspace">
        <header className="tools-header">
          <span className="tools-eyebrow">Tools</span>
          <h2>Job aids</h2>
          <p>Desk tools for day-to-day transportation work. Nothing here is graded.</p>
        </header>
        {TOOLS.length > 1 && <div className="tools-picker" role="group" aria-label="Choose a tool">
          {TOOLS.map(t => <button type="button" key={t.id} aria-pressed={t.id === active} onClick={() => setActive(t.id)}><strong>{t.label}</strong><span>{t.blurb}</span></button>)}
        </div>}
        <Tool />
      </div>
    </main>
  );
}

export default ToolsCenter;
