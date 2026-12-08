import { useState } from 'react';
import CthDecoder from './CthDecoder';
import InqDecoder from './InqDecoder';
import CodeLookup from './CodeLookup';
import RejectGuide from './RejectGuide';
import '../Tools/tools.css';

// Inbound work: receiving, due-ins and supply records. Each decoder gets a button.
const DECODERS = [
  { id: 'cth', label: 'CTH Decoder', blurb: 'Transaction history for a stock number', Tool: CthDecoder },
  { id: 'inqsn', label: 'INQSN Decoder', blurb: 'Stock number inquiry: item record and details', Tool: InqDecoder },
  { id: 'rejects', label: 'Reject Guide', blurb: 'What a reject means and how to fix it', Tool: RejectGuide },
  { id: 'codes', label: 'Code Lookup', blurb: 'What every supply code means', Tool: CodeLookup },
];

function InboundCenter() {
  const [active, setActive] = useState(DECODERS[0].id);
  const { Tool } = DECODERS.find(d => d.id === active) || DECODERS[0];
  return (
    <main className="tools" data-glossary="supply">
      <div className="tools-workspace">
        <header className="tools-header">
          <span className="tools-eyebrow">Inbound</span>
          <h2>Inbound Training</h2>
          <p>Read supply records the way the receiving section does. Nothing here is graded.</p>
        </header>
        <div className="tools-picker" role="group" aria-label="Choose a tool">
          {DECODERS.map(d => <button type="button" key={d.id} aria-pressed={d.id === active} onClick={() => setActive(d.id)}><strong>{d.label}</strong><span>{d.blurb}</span></button>)}
        </div>
        <Tool />
      </div>
    </main>
  );
}

export default InboundCenter;
