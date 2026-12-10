import { useCallback, useState } from 'react';
import CthDecoder from './CthDecoder';
import InqDecoder from './InqDecoder';
import CodeLookup from './CodeLookup';
import RejectGuide from './RejectGuide';
import InboundTour from './InboundTour';
import ShelfLifeCalculator from './ShelfLifeCalculator';
import InboundDockTrainer from './dock/InboundDockTrainer';
import '../Tools/tools.css';

// Supply Tools: the reference tools for receiving, due-ins and supply records. Each gets a button.
const DECODERS = [
  { id: 'cth', label: 'CTH Decoder', blurb: 'Transaction history for a stock number', Tool: CthDecoder },
  { id: 'inqsn', label: 'INQSN Decoder', blurb: 'Stock number inquiry: item record and details', Tool: InqDecoder },
  { id: 'rejects', label: 'Reject Guide', blurb: 'What a reject means and how to fix it', Tool: RejectGuide },
  { id: 'codes', label: 'Code Lookup', blurb: 'What every supply code means', Tool: CodeLookup },
  { id: 'shelf', label: 'Shelf Life Calculator', blurb: 'Expiration, life remaining and condition code', Tool: ShelfLifeCalculator },
];

// The dock trainer is still being built, so the production build (the live site) leaves it out and the
// Inbound tab opens straight on Supply Tools. It shows under `npm start` and in the tests. To put it on the
// live site, build with REACT_APP_INBOUND_DOCK=true, or change this line.
export const DOCK_ENABLED = process.env.REACT_APP_INBOUND_DOCK
  ? process.env.REACT_APP_INBOUND_DOCK === 'true'
  : process.env.NODE_ENV !== 'production';

// With the dock on, the Inbound tab opens on the dock trainer and the Supply Tools button switches to the tools.
function InboundCenter({ dock = DOCK_ENABLED }) {
  const [view, setView] = useState(dock ? 'dock' : 'tools');
  const [active, setActive] = useState(DECODERS[0].id);
  const [touring, setTouring] = useState(false);
  const endTour = useCallback(() => setTouring(false), []);
  const tools = view === 'tools';
  const { Tool } = DECODERS.find(d => d.id === active) || DECODERS[0];
  return (
    <main className="tools" data-glossary="supply">
      <div className="tools-workspace">
        <header className="tools-header inbound-header">
          <div>
            <span className="tools-eyebrow">Inbound</span>
            <h2>Inbound Training</h2>
            <p>{tools ? 'Read supply records the way the receiving section does. Nothing here is graded.' : 'Receive a truck at the dock: check the seal, offload, tally, segregate and annotate the delivery receipt.'}</p>
          </div>
          <div className="inbound-header-actions">
            {dock && <button type="button" className="inbound-tour-start" aria-pressed={tools} onClick={() => setView(tools ? 'dock' : 'tools')}>{tools ? 'Back to the dock' : 'Supply Tools'}</button>}
            {tools && <button type="button" className="inbound-tour-start" aria-pressed={touring} onClick={() => setTouring(true)}>Walkthrough: how to use this tab</button>}
          </div>
        </header>
        {tools ? <>
          <div className="tools-picker" role="group" aria-label="Choose a tool" data-tour="picker">
            {DECODERS.map(d => <button type="button" key={d.id} aria-pressed={d.id === active} onClick={() => setActive(d.id)}><strong>{d.label}</strong><span>{d.blurb}</span></button>)}
          </div>
          <Tool />
        </> : <InboundDockTrainer />}
      </div>
      {tools && touring && <InboundTour setTool={setActive} onClose={endTour} />}
    </main>
  );
}

export default InboundCenter;
