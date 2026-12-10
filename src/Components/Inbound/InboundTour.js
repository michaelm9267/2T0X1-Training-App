import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import './inboundTour.css';

/* The guided walkthrough for the Inbound Training tab. Each step can switch to a tool, point at one part of the
   screen (an element marked data-tour="..."), and load the CTH sample when the part it points at needs data.
   The page stays usable while the walkthrough is open, so a trainee can try each step as it is explained. */
export const STEPS = [
  { title: 'Welcome to Inbound Training',
    body: ['This tab helps you read the supply records the receiving section works with every day. It has four tools, and nothing here is graded.',
      'Everything you paste or upload stays in this browser. Nothing is sent anywhere or saved.',
      'Use Next and Back to move through the walkthrough, or press Esc to leave it at any time. You can keep using the page while it is open.'] },
  { target: 'picker', title: 'Pick a tool',
    body: ['CTH Decoder: reads a stock number\'s transaction history and explains it.',
      'INQSN Decoder: reads a stock number inquiry (the item record and its details).',
      'Reject Guide: tells you what a reject or management notice means and how to fix it.',
      'Code Lookup: looks up any supply code or acronym.',
      'Shelf Life Calculator: works out when a shelf-life item expires and what to do with it at receiving.'] },
  { tool: 'cth', target: 'cth-input', title: 'CTH Decoder: put in a CTH',
    body: ['In ILS-S, run the NSN CTH Stock Number Inquiry, select the whole screen, copy it and paste it here. Or upload the PDF or a text file.',
      'Either layout works: one transaction per line, or every field on its own line.',
      'The status next to the buttons says how many transaction lines were read. Any line the decoder could not read is listed under "Lines not recognized".'] },
  { tool: 'cth', target: 'cth-sample', title: 'No CTH handy? Use the sample',
    body: ['Load sample puts in a made-up CTH so you can practice. The next steps load it for you if the box is empty.'] },
  { tool: 'cth', target: 'cth-story', sample: true, title: 'Start with "In plain English"',
    body: ['This is the whole history in a few sentences: what the item is, how many are on the shelf, how long orders take, what is still on the way, who is still waiting, and any delivery that was never signed for.',
      'Open "What the words mean" for the terms a new Airman runs into on a CTH.'] },
  { tool: 'cth', target: 'cth-lines', sample: true, title: 'Read the transactions',
    body: ['Every line on the CTH, newest first, with what it did in plain words.',
      'The colored left edge shows what kind of line it is: green = parts came in, orange = parts went out, blue = orders and back orders, grey = signed for, no color = a record update (no parts moved).',
      'Point at a TRIC or TT code to see what it means.'] },
  { tool: 'cth', target: 'cth-filters', sample: true, title: 'Narrow it down',
    body: ['The buttons show one kind of line at a time; the number on each is how many lines it has.',
      'The search box finds a document number or a code anywhere on the line.'] },
  { tool: 'cth', target: 'cth-fields', sample: true, title: 'Filter by date and code',
    body: ['Set From and To for a date range; you can fill in just one of them.',
      'Open TRIC or TTPC and tick as many codes as you need. Codes ticked in one list widen the results (REC or 1SI); different filters narrow them (REC between two dates).',
      '"Showing X of Y" tells you how many lines match. Clear field filters puts them back.'] },
  { tool: 'cth', target: 'cth-doc', sample: true, title: 'Follow a processing chain',
    body: ['Click any document number to see its whole chain in plain English, oldest first.',
      'One action in ILS-S often posts several lines at once. A receipt that goes straight to a waiting customer posts the REC and then the DOR on the next transaction (TR) number. The chain follows those, plus the same document, the delivery confirmation (1SI), and documents or references one line names and another carries.',
      'The top of the window sums it up: how long the order took, what came in and went out, and anything still open.'] },
  { tool: 'cth', target: 'cth-decode', sample: true, title: 'Decode one line',
    body: ['Decode breaks a line down code by code: who the document belongs to and its date, the TRIC and TTPC with their references, and the delivery confirmation that goes with it.',
      'When the stock number under a document is different from the CTH\'s, the requisition was ordered under that NSN and processed under the one the CTH is for. Decode says so.'] },
  { tool: 'inqsn', target: 'inq-input', title: 'INQSN Decoder',
    body: ['Paste or upload an INQSN (stock number inquiry) and the decoder sorts it into the item record and its detail records, explaining every field.',
      'Load sample shows how it works with a made-up inquiry.'] },
  { tool: 'inqsn', target: 'inq-howto', title: 'How to run an INQSN',
    body: ['Open this to see what goes in each box on the ILS-S input screen, with a builder for the retrieval code (for example 156ALL).'] },
  { tool: 'rejects', target: 'rej-input', title: 'Reject Guide',
    body: ['Type the reject number (356), a few words from the notice (due-in not loaded), or paste the whole notice.',
      'The buttons limit the list to rejects or management notices. Pick a notice to see what it means and the steps to fix it.',
      'With the box empty, "Common at Inbound Cargo" lists the receipt rejects you will see most.'] },
  { tool: 'codes', target: 'code-bar', title: 'Code Lookup',
    body: ['Search for a code (BB, 1B, XB3), a table name or acronym (UJC, MICAP), or a word (back ordered, hazardous).',
      'Pick a table from the list to see every code in it. Point at a code to see its meaning.'] },
  { tool: 'shelf', target: 'shelf-form', title: 'Shelf Life Calculator',
    body: ['Pick the shelf-life code from the label or item record and enter the date of manufacture (month and year). Letter codes are Type I (not extendable); number codes and X are Type II (extendable).',
      'For FSC 8040 items you can start from the date shipped instead, the way ILS-S does.',
      'The result shows the expiration or next inspect/test date, how much life is left, the condition code ILS-S assigns, the receiving steps from DAFI 24-602V2, and the 85% check for direct vendor deliveries.'] },
  { title: 'You are ready',
    body: ['Start with the CTH Decoder and the sample, then try a real CTH from your section.',
      'Reopen this walkthrough any time with the Walkthrough button at the top of Supply Tools.',
      'These tools are job aids, not an authoritative source: check anything you act on in ILS-S and the current publications.'] },
];

const find = id => (id ? document.querySelector(`[data-tour="${id}"]`) : null);
const PAD = 6, GAP = 12, CARD_W = 360;

export default function InboundTour({ setTool, onClose }) {
  const [step, setStep] = useState(0);
  const [rect, setRect] = useState(null);
  const card = useRef(null);
  const s = STEPS[step];
  const last = step === STEPS.length - 1;

  // Switch tool, load the sample if needed, then wait for the target to appear (code tables load in the background).
  useEffect(() => {
    if (s.tool) setTool(s.tool);
    setRect(null);
    if (!s.target) return undefined;
    let tries = 0, loaded = false;
    const timer = setInterval(() => {
      const el = find(s.target);
      if (!el && s.sample && !loaded) {
        const box = document.getElementById('cth-text');
        if (box && !box.value) { find('cth-sample')?.click(); loaded = true; }
      }
      if (el || ++tries > 40) {
        clearInterval(timer);
        if (el) { el.scrollIntoView?.({ block: 'center', behavior: 'smooth' }); setRect(el.getBoundingClientRect()); }
      }
    }, 75);
    return () => clearInterval(timer);
  }, [s, setTool]);

  // Keep the highlight on the target while the page scrolls, resizes or re-renders.
  useEffect(() => {
    if (!s.target) return undefined;
    let frame = 0;
    const track = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(() => { const el = find(s.target); if (el) setRect(el.getBoundingClientRect()); }); };
    window.addEventListener('scroll', track, true);
    window.addEventListener('resize', track);
    const settle = setTimeout(track, 400);
    return () => { cancelAnimationFrame(frame); clearTimeout(settle); window.removeEventListener('scroll', track, true); window.removeEventListener('resize', track); };
  }, [s]);

  useLayoutEffect(() => { card.current?.querySelector('[data-tour-next]')?.focus({ preventScroll: true }); }, [step]);

  const go = useCallback(d => setStep(n => Math.min(Math.max(n + d, 0), STEPS.length - 1)), []);
  useEffect(() => {
    const key = e => { if (e.key === 'Escape' && !document.activeElement?.closest?.('[aria-modal="true"]')) { e.preventDefault(); onClose(); } };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [onClose]);

  // Place the card below the target when it fits, above it otherwise, and centered when there is no target.
  let place;
  if (rect) {
    const vw = window.innerWidth, vh = window.innerHeight;
    const left = Math.max(GAP, Math.min(rect.left, vw - CARD_W - GAP));
    place = rect.bottom + PAD + GAP + 220 < vh ? { top: rect.bottom + PAD + GAP, left } : rect.top - PAD - GAP > 220 ? { bottom: vh - rect.top + PAD + GAP, left } : { top: GAP, left: vw - CARD_W - GAP };
  }

  return (
    <div className="inbound-tour">
      {rect ? <div className="inbound-tour-spot" style={{ top: rect.top - PAD, left: rect.left - PAD, width: rect.width + PAD * 2, height: rect.height + PAD * 2 }} />
        : <div className="inbound-tour-shade" />}
      <section ref={card} className={`inbound-tour-card${place ? '' : ' inbound-tour-center'}`} style={place} role="dialog" aria-modal="false" aria-labelledby="inbound-tour-title" aria-describedby="inbound-tour-body">
        <header>
          <span>Step {step + 1} of {STEPS.length}</span>
          <button type="button" aria-label="Close the walkthrough" onClick={onClose}>×</button>
        </header>
        <h4 id="inbound-tour-title">{s.title}</h4>
        <div id="inbound-tour-body">{s.body.map(t => <p key={t}>{t}</p>)}</div>
        {s.target && !rect && <p className="inbound-tour-wait">Looking for this part of the screen…</p>}
        <div className="inbound-tour-progress" aria-hidden="true"><span style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} /></div>
        <footer>
          <button type="button" onClick={onClose}>{last ? 'Close' : 'Skip'}</button>
          <span>
            <button type="button" onClick={() => go(-1)} disabled={step === 0}>Back</button>
            <button type="button" className="inbound-tour-next" data-tour-next onClick={() => (last ? onClose() : go(1))}>{last ? 'Finish' : 'Next'}</button>
          </span>
        </footer>
      </section>
    </div>
  );
}
