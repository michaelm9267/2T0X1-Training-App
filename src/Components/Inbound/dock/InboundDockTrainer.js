import { useEffect, useMemo, useState } from 'react';
import { MslLabel, dodaacLines } from '../../Documentation/MilitaryShippingLabel';
import DockScene from './DockScene';
import {
  CERTIFIERS, CUSTODY_FINDINGS, VEHICLE_ITEMS, certify4388, confirmRepship, giveOriginal1907, holdVehicle, inspectVehicle, reviewCustody, signCustody,
  DAMAGE, HOME, NOTE_TYPES, SEAL_CONDITIONS, phasesFor, ZONES, addNote, checkSeal, dismissWarning, driverSign, editReceipt,
  fmtTime, gradeDock, hint, newDockState, offload, onDock, openDoors, phase, photograph, pieceById, place, refuse, release,
  recordInventory, removeNote, requestInspection, setCondition, verifyBl, zoneLabel, PROBLEM_TEXT,
} from './dockLogic';
import './dock.css';

export const STORAGE_KEY = 'inbound-dock-session';
const VERSION = 7;

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return s && s.version === VERSION ? s.state : null;
  } catch { return null; }
}

const labelData = (p, sc) => ({
  tcn: p.tcn, from: p.shipper, fromLines: dodaacLines(p.shipper), tac: '', service: 'LTL MOTOR', piece: p.piece, of: p.of,
  weight: p.weight, shipped: `6${sc.day}`, rdd: p.rdd, cube: '', project: '', priority: p.tp, poe: '', pod: '',
  shipToLines: dodaacLines(p.consignee), consignee: p.consignee, consigneeLines: dodaacLines(p.consignee), eei: '',
  lineItems: `${p.desc}${p.un ? ` ${p.un}` : ''}`,
});

/* What the trainee is looking at: the seal or one piece. */
function Inspector({ state, selected, act }) {
  const sc = state.scenario;
  if (!selected) {
    return <div className="dock-inspect"><p className="cth-hint">Select a piece of freight, a holding area, the truck itself or, on a TPS truck, the seal on the trailer doors. Everything in the scene works with the keyboard too.</p></div>;
  }
  if (selected.type === 'vehicle') {
    const d = sc.docs;
    return (
      <div className="dock-inspect" aria-label="Vehicle">
        <h4>Truck and trailer <span>TRL {sc.trailer}</span></h4>
        <p>{sc.carrier.name}. {d ? `Drivers: ${d.drivers.join(' and ')}.` : `Driver: ${sc.carrier.driver}.`}</p>
        <ul className="dock-observe">{VEHICLE_ITEMS.map(([id, label, good, bad]) => <li key={id}><strong>{label}:</strong> {d?.dd626?.deficient === id ? bad : good}</li>)}</ul>
        {d?.dd626 ? <p className="cth-hint">AA&E under TPS: record what you see on the DD 626 tab before anything is unloaded. The origin DD 626 is in the driver's papers.</p>
          : <p className="cth-hint">No DD 626 for this load: it applies to AA&E under TPS and placarded hazmat (DTR Part II, Ch 204 para G.1).</p>}
      </div>
    );
  }
  if (selected.type === 'seal' && sc.seal) {
    const open = state.doorsOpenedAt != null;
    return (
      <div className="dock-inspect" aria-label="Seal">
        <h4>Door seal</h4>
        <div className={`dock-seal-tag${sc.seal.broken ? ' is-broken' : ''}`}>
          <span>SEAL NO.</span><strong>{sc.seal.number}</strong>
          <em>{open ? 'Cut when the doors were opened' : sc.seal.broken ? 'The cable is cut through' : 'Locked through both door latches'}</em>
        </div>
        {state.photos.seal && <div className="dock-marks"><span className="dock-mark">Photographed {state.photos.seal.beforeOpen ? 'on the doors' : 'after the doors were opened'}</span></div>}
        <p className="cth-hint">Compare this number to the seal number on the bill of lading, and to any replacement seal entered on it. Write the number and its condition on the delivery receipt.</p>
        <div className="dock-actions">
          <button type="button" onClick={() => act(checkSeal)} disabled={state.sealCheckedAt != null}>{state.sealCheckedAt != null ? `Seal checked at ${fmtTime(state.sealCheckedAt)}` : 'Seal checked'}</button>
          <button type="button" onClick={() => act(s => photograph(s, 'seal'))} disabled={!!state.photos.seal}>Photograph the seal</button>
        </div>
      </div>
    );
  }
  const p = pieceById(state, selected.id);
  if (!p) return null;
  const onDockNow = state.dock[p.id];
  const photo = state.photos[p.id];
  return (
    <div className="dock-inspect" aria-label="Selected piece">
      <h4>{p.desc} <span>{onDockNow ? (onDockNow.zone ? zoneLabel(onDockNow.zone) : 'Staging') : 'On the truck'}</span></h4>
      <div className="dock-marks">
        {p.hazmat && <span className="dock-mark is-haz">Hazard label: Class {p.hazmat} {p.hazLabel}, {p.un}</span>}
        {p.tps && <span className="dock-mark is-tps">DD Form 1387-2 attached: protective service</span>}
        {p.damage && <span className="dock-mark is-dmg">You can see: {DAMAGE[p.damage].toLowerCase()}</span>}
        {photo && <span className="dock-mark">Photographed {photo.beforeOffload ? 'on the truck' : 'on the dock'}</span>}
      </div>
      <div className="dock-label-wrap"><MslLabel d={labelData(p, sc)} label={`Shipping label for ${p.tcn}`} /></div>
      <div className="dock-actions">
        <button type="button" onClick={() => act(s => photograph(s, p.id))} disabled={!!photo}>Take photo</button>
        {!onDockNow && <button type="button" className="is-primary" onClick={() => act(s => offload(s, p.id))}>Offload to staging</button>}
      </div>
      {onDockNow && <>
        <fieldset className="dock-choice">
          <legend>Condition on the tally</legend>
          {[['good', 'Good'], ['damaged', 'Damaged']].map(([v, t]) => <label key={v}><input type="radio" name={`cond-${p.id}`} checked={onDockNow.condition === v} onChange={() => act(s => setCondition(s, p.id, v))} /> {t}</label>)}
        </fieldset>
        <fieldset className="dock-choice">
          <legend>Put it in</legend>
          <div className="dock-zone-buttons">
            {ZONES.map(z => <button type="button" key={z.id} aria-pressed={onDockNow.zone === z.id} title={z.blurb} onClick={() => act(s => place(s, p.id, z.id))}>{z.label}</button>)}
          </div>
        </fieldset>
      </>}
    </div>
  );
}

function BlCheck({ state, act }) {
  const sc = state.scenario;
  if (state.blCheckedAt != null) {
    return <p className="dock-verdict">{state.blDecision === 'ours'
      ? `Checked at ${fmtTime(state.blCheckedAt)}: addressed to ${HOME.dodaac}. Carry on with the in-check.`
      : `Checked at ${fmtTime(state.blCheckedAt)}: you sent the driver to ${sc.bl.consignee}, the consignee on the BL.`}</p>;
  }
  return (
    <div className="dock-verify" role="group" aria-label="Check the bill of lading">
      <p><strong>Is this freight addressed to your installation?</strong> You are {HOME.dodaac} {HOME.unit}, {HOME.place}. Check the consignee before the truck is opened.</p>
      <div className="dock-actions">
        <button type="button" className="is-primary" onClick={() => act(s => verifyBl(s, 'ours'))}>Yes: addressed to us, continue</button>
        <button type="button" onClick={() => act(s => verifyBl(s, 'redirect'))}>No: send the driver to the consignee on the BL</button>
      </div>
    </div>
  );
}

function BillOfLading({ state, act }) {
  const sc = state.scenario;
  return (
    <div className="dock-doc" aria-label="Bill of lading">
      <BlCheck state={state} act={act} />
      <div className="dock-doc-head">
        <div><small>Bill of lading / PRO</small><strong>{sc.bl.number}</strong></div>
        <div><small>Carrier</small><strong>{sc.carrier.name} ({sc.carrier.scac})</strong></div>
        <div><small>Service</small><strong>{sc.tps ? 'Exclusive use, TPS' : 'LTL'}</strong></div>
        <div><small>Consignee</small><strong>{dodaacLines(sc.bl.consignee).join(', ') || sc.bl.consignee}</strong></div>
        {sc.bl.seal && <div><small>Seal no.</small><strong>{sc.bl.seal}</strong></div>}
      </div>
      {sc.bl.sealReplaced && <div className="dock-seal-entry" aria-label="Seal replacement entry">
        <strong>Seal replaced en route</strong>
        <span>Seal removed at the request of: {sc.bl.sealReplaced.by}</span>
        <span>Replacement seal no.: <b>{sc.bl.sealReplaced.number}</b>, applied {sc.bl.sealReplaced.date} at {sc.bl.sealReplaced.time}</span>
        <span>Reason: {sc.bl.sealReplaced.reason}</span>
      </div>}
      <div className="cth-scroll"><table className="dock-table">
        <thead><tr><th>TCN</th><th>Shipper</th><th>Description</th><th>Pieces</th><th>Weight</th><th>Special handling</th></tr></thead>
        <tbody>{sc.bl.lines.map(l => <tr key={l.tcn}>
          <td><code>{l.tcn}</code></td><td>{l.shipper}</td><td>{l.desc}</td><td>{l.pieces}</td><td>{l.weight} lb</td>
          <td>{[l.hazmat && `HAZMAT Class ${l.hazmat}, ${l.un}`, l.tps && `TPS: ${l.tpsText}`, l.rdd === '999' && 'RDD 999'].filter(Boolean).join('; ') || '—'}</td>
        </tr>)}</tbody>
        <tfoot><tr><td colSpan={3}>Totals</td><td>{sc.bl.totalPieces}</td><td>{sc.bl.totalWeight} lb</td><td /></tr></tfoot>
      </table></div>
    </div>
  );
}

function DueIns({ sc }) {
  return (
    <div className="dock-doc" aria-label="Due-in list">
      <p className="cth-hint">Advance shipment data for {HOME.dodaac}: the shipments the base is expecting from this carrier. Anything that arrives and is not on this list is an overage, or belongs to someone else.</p>
      {!sc.dueIns.length && <p>No due-ins from this carrier.</p>}
      <div className="cth-scroll"><table className="dock-table">
        <thead><tr><th>Document number</th><th>TCN</th></tr></thead>
        <tbody>{sc.dueIns.map(t => <tr key={t}><td><code>{t.slice(0, 14)}</code></td><td><code>{t}</code></td></tr>)}</tbody>
      </table></div>
    </div>
  );
}

/* The immediate inventory for a TPS truck whose seal was broken or did not match. */
function Inventory({ state, act, done }) {
  const sc = state.scenario;
  const [counts, setCounts] = useState({});
  const inv = state.inventory;
  return (
    <fieldset className="dock-notes" aria-label="Immediate inventory">
      <legend>Immediate inventory (TPS)</legend>
      <p className="cth-hint">If the seal was broken or did not match the BL, count every piece now, line by line, to find the extent of any loss before the truck leaves.</p>
      <div className="cth-scroll"><table className="dock-table">
        <thead><tr><th>TCN</th><th>On the BL</th><th>Counted</th></tr></thead>
        <tbody>{sc.bl.lines.map(l => <tr key={l.tcn}><td><code>{l.tcn}</code></td><td>{l.pieces}</td>
          <td>{inv ? inv.counts[l.tcn] || '—' : <input aria-label={`Pieces counted for ${l.tcn}`} inputMode="numeric" size={4} value={counts[l.tcn] || ''}
            disabled={done || state.doorsOpenedAt == null} onChange={e => setCounts({ ...counts, [l.tcn]: e.target.value })} />}</td></tr>)}</tbody>
      </table></div>
      {inv ? <p className="dock-count">Inventory recorded at <strong>{fmtTime(inv.at)}</strong></p>
        : <button type="button" onClick={() => act(s => recordInventory(s, counts))} disabled={done || state.doorsOpenedAt == null}>Record inventory</button>}
    </fieldset>
  );
}

function Tally({ state, act, done }) {
  const rows = onDock(state);
  return (
    <div className="dock-doc" aria-label="Tally sheet">
      <p className="cth-hint">Every piece you offload is listed here with the condition and area you gave it. Compare it to the bill of lading before you sign.</p>
      {rows.length ? <div className="cth-scroll"><table className="dock-table">
        <thead><tr><th>#</th><th>TCN</th><th>Piece</th><th>Consignee</th><th>Condition</th><th>Area</th></tr></thead>
        <tbody>{rows.map((p, i) => <tr key={p.id}><td>{i + 1}</td><td><code>{p.tcn}</code></td><td>{p.piece} of {p.of}</td><td>{p.consignee}</td>
          <td>{state.dock[p.id].condition || '—'}</td><td>{state.dock[p.id].zone ? zoneLabel(state.dock[p.id].zone) : 'Staging'}</td></tr>)}</tbody>
      </table></div> : <p>Nothing offloaded yet.</p>}
      <p className="dock-count">Pieces offloaded: <strong>{rows.length}</strong></p>
      {state.scenario.seal && <Inventory state={state} act={act} done={done} />}
    </div>
  );
}

function Receipt({ state, act, done }) {
  const r = state.receipt, sc = state.scenario;
  const [note, setNote] = useState({ type: 'short', tcn: '', detail: '' });
  const [contact, setContact] = useState('');
  const field = (name, label, props = {}) => (
    <label>{label}<input value={r[name]} disabled={done} onChange={e => act(s => editReceipt(s, name, e.target.value))} {...props} /></label>
  );
  const tcns = [...new Set([...sc.bl.lines.map(l => l.tcn), ...onDock(state).map(p => p.tcn)])];
  const damaged = onDock(state).some(p => state.dock[p.id].condition === 'damaged');
  return (
    <div className="dock-doc dock-receipt" aria-label="Delivery receipt">
      <p className="cth-hint">The carrier's delivery receipt ({sc.bl.number}). Annotate every copy: times, {sc.seal ? 'seal, ' : ''}piece count and any overage, shortage or damage, then sign it and have the driver acknowledge your notes.</p>
      <div className="dock-grid">
        {field('arrived', 'Arrived (HHMM)', { inputMode: 'numeric', maxLength: 4, placeholder: 'e.g. 0815' })}
        {field('departed', 'Departed (HHMM)', { inputMode: 'numeric', maxLength: 4 })}
        {sc.seal && field('sealNumber', 'Seal number', { inputMode: 'numeric' })}
        {sc.seal && <label>Seal condition
          <select value={r.sealCondition} disabled={done} onChange={e => act(s => editReceipt(s, 'sealCondition', e.target.value))}>
            <option value="">Choose</option>
            {Object.entries(SEAL_CONDITIONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>}
        {field('pieces', 'Pieces received', { inputMode: 'numeric' })}
      </div>
      {sc.seal && <label className="dock-check"><input type="checkbox" checked={!!r.tdr} disabled={done} onChange={e => act(s => editReceipt(s, 'tdr', e.target.checked))} /> Seal discrepancy: report it to the carrier (TDR or Carrier Performance Module)</label>}

      <fieldset className="dock-notes">
        <legend>Exceptions (overage, shortage, damage{sc.seal ? ', seal' : ''})</legend>
        {r.notes.length ? <ul>{r.notes.map((n, i) => <li key={i}>
          <strong>{NOTE_TYPES[n.type]}</strong> {n.tcn && <code>{n.tcn}</code>}{n.detail && ` · ${DAMAGE[n.detail]}`}
          {!done && <button type="button" className="dock-link" onClick={() => act(s => removeNote(s, i))} aria-label={`Remove ${NOTE_TYPES[n.type]} ${n.tcn}`}>Remove</button>}
        </li>)}</ul> : <p className="cth-hint">No exceptions written.</p>}
        {!done && <div className="dock-grid">
          <label>Type<select value={note.type} onChange={e => setNote({ ...note, type: e.target.value, detail: '' })}>
            {Object.entries(NOTE_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select></label>
          <label>{note.type === 'seal' ? 'Seal no. (optional)' : 'TCN'}<input list={note.type === 'seal' ? undefined : 'dock-tcns'} value={note.tcn} onChange={e => setNote({ ...note, tcn: e.target.value.toUpperCase() })} placeholder={note.type === 'seal' ? 'Seal number on the door' : 'TCN from the BL or label'} /></label>
          <datalist id="dock-tcns">{tcns.map(t => <option key={t} value={t} />)}</datalist>
          {note.type === 'damaged' && <label>Damage<select value={note.detail} onChange={e => setNote({ ...note, detail: e.target.value })}>
            <option value="">Choose</option>{Object.entries(DAMAGE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select></label>}
          <button type="button" onClick={() => { act(s => addNote(s, { ...note, tcn: note.tcn.trim() })); setNote({ ...note, tcn: '', detail: '' }); }}
            disabled={(note.type !== 'seal' && !note.tcn.trim()) || (note.type === 'damaged' && !note.detail)}>Add exception</button>
        </div>}
      </fieldset>

      <label className="dock-wide">Remarks<textarea rows={2} value={r.remarks} disabled={done} onChange={e => act(s => editReceipt(s, 'remarks', e.target.value))} /></label>
      <div className="dock-grid">
        {field('printedName', 'Your printed name')}
        {field('signature', 'Your signature')}
      </div>

      <div className="dock-actions">
        <button type="button" onClick={() => act(driverSign)} disabled={done}>{state.driverSigned ? `Driver ${sc.carrier.driver} signed` : 'Ask the driver to sign'}</button>
        {damaged && !state.inspection && !done && <span className="dock-inline">
          <input aria-label="Carrier representative" value={contact} onChange={e => setContact(e.target.value)} placeholder="Carrier rep contacted" />
          <button type="button" onClick={() => act(s => requestInspection(s, contact))} disabled={!contact.trim()}>Request carrier inspection</button>
        </span>}
        {state.inspection && <span className="dock-mark">Inspection requested from {state.inspection.contact} at {fmtTime(state.inspection.at)}</span>}
      </div>
    </div>
  );
}

function Dd1907({ state, act, done }) {
  const sc = state.scenario, f = sc.docs.dd1907, c = state.dd1907;
  const [finding, setFinding] = useState('');
  const [name, setName] = useState('');
  return (
    <div className="dock-doc" aria-label="DD Form 1907">
      <p className="cth-hint">Signature and Tally Record. Compare it with the BL, the REPSHIP and the trailer at the door, then sign for custody and give the driver the original (DTR Part II, Ch 205 para O.6).</p>
      <div className="dock-doc-head">
        <div><small>1. Shipper / origin</small><strong>{f.shipper}</strong></div>
        <div><small>2. Protective service</small><strong>{f.service}</strong></div>
        <div><small>3. Bill of lading</small><strong>{sc.bl.number}</strong></div>
        <div><small>4. Consignee</small><strong>{HOME.dodaac}</strong></div>
        <div><small>6. TCN</small><strong>{f.tcn}</strong></div>
        <div><small>8. Weight</small><strong>{f.weight} lb</strong></div>
        <div><small>13. Pieces</small><strong>{f.pieces}</strong></div>
        <div><small>14. Conveyance / seal</small><strong>TRL {f.trailer} · seal {f.seal}</strong></div>
      </div>
      <div className="cth-scroll"><table className="dock-table">
        <caption>16. Custody record</caption>
        <thead><tr><th>Printed name</th><th>Place</th><th>Signature</th><th>Time</th><th>Date</th></tr></thead>
        <tbody>
          {f.custody.map((x, i) => <tr key={i}><td>{x.name}</td><td>{x.place}</td><td><em>{x.name}</em></td><td>{x.time}</td><td>{x.date}</td></tr>)}
          {c.signedAt != null && <tr><td>{c.signedBy}</td><td>{HOME.dodaac}</td><td><em>{c.signedBy}</em></td><td>{fmtTime(c.signedAt)}</td><td>6{sc.day}</td></tr>}
        </tbody>
      </table></div>
      {c.review ? <p className="dock-verdict">Your finding: {CUSTODY_FINDINGS[c.review]}.</p> : <fieldset className="dock-choice" disabled={done}>
        <legend>Your finding</legend>
        {Object.entries(CUSTODY_FINDINGS).map(([k, v]) => <label key={k}><input type="radio" name="custody" checked={finding === k} onChange={() => setFinding(k)} /> {v}</label>)}
        <button type="button" onClick={() => act(s => reviewCustody(s, finding))} disabled={!finding}>Record finding</button>
      </fieldset>}
      <div className="dock-actions">
        {c.signedAt == null ? <span className="dock-inline">
          <input aria-label="Your name for the DD 1907" value={name} onChange={e => setName(e.target.value)} placeholder="Your printed name" disabled={done} />
          <button type="button" onClick={() => act(s => signCustody(s, name))} disabled={done || !name.trim()}>Sign for custody</button>
        </span> : <span className="dock-mark">Custody accepted at {fmtTime(c.signedAt)}</span>}
        <button type="button" onClick={() => act(giveOriginal1907)} disabled={done || c.originalToDriver}>{c.originalToDriver ? 'Original given to the driver, copy kept' : 'Give the driver the original, keep a copy'}</button>
      </div>
    </div>
  );
}

function Repship({ state, act, done }) {
  const sc = state.scenario, r = sc.docs.repship;
  return (
    <div className="dock-doc" aria-label="REPSHIP">
      <p className="cth-hint">Report of Shipment sent ahead by the shipping TO. When the freight is in, confirm receipt back to the shipper electronically (DTR Part II, Ch 205 para L.4).</p>
      <div className="dock-doc-head">
        <div><small>From</small><strong>{r.shipper}</strong></div>
        <div><small>Carrier</small><strong>{r.carrier}</strong></div>
        <div><small>Service</small><strong>{r.service}</strong></div>
        <div><small>Shipped</small><strong>{r.shipped}</strong></div>
        <div><small>ETA</small><strong>{r.eta}</strong></div>
        <div><small>Pieces / weight</small><strong>{r.pieces} · {r.weight} lb</strong></div>
        <div><small>Trailer / seal</small><strong>TRL {r.trailer} · seal {r.seal}</strong></div>
      </div>
      <p>TCNs: {r.tcns.map(t => <code key={t}>{t} </code>)}</p>
      <button type="button" onClick={() => act(confirmRepship)} disabled={done || state.repshipAt != null}>
        {state.repshipAt != null ? `Receipt confirmed to ${r.shipper} at ${fmtTime(state.repshipAt)}` : 'Confirm receipt to the shipping TO'}
      </button>
    </div>
  );
}

function Dd626({ state, act, done }) {
  const sc = state.scenario, d = sc.docs.dd626, rec = state.dd626;
  const [marks, setMarks] = useState({});
  return (
    <div className="dock-doc" aria-label="DD Form 626">
      <p className="cth-hint">Motor Vehicle Inspection (Transporting Hazardous & Sensitive Materials). The origin inspection was done at {sc.docs.dd1907.shipper} on {d.date}. Complete the destination portion before the vehicle is unloaded: for a commercial vehicle, headlights, taillights, brake lights, no visible leaks and tires (DTR Part II, Ch 204 para G.1).</p>
      <div className="cth-scroll"><table className="dock-table">
        <thead><tr><th>Item</th><th>Satisfactory</th><th>Unsatisfactory</th></tr></thead>
        <tbody>{VEHICLE_ITEMS.map(([id, label]) => <tr key={id}><td>{label}</td>
          {['sat', 'unsat'].map(v => <td key={v}><input type="radio" name={`v-${id}`} aria-label={`${label}: ${v === 'sat' ? 'satisfactory' : 'unsatisfactory'}`}
            checked={(rec ? rec.marks[id] : marks[id]) === v} disabled={done || !!rec} onChange={() => setMarks({ ...marks, [id]: v })} /></td>)}
        </tr>)}</tbody>
      </table></div>
      {rec ? <p className="dock-count">Destination inspection recorded at <strong>{fmtTime(rec.at)}</strong></p>
        : <button type="button" onClick={() => act(s => inspectVehicle(s, marks))} disabled={done || VEHICLE_ITEMS.some(([id]) => !marks[id])}>Record inspection</button>}
      {rec && Object.values(rec.marks).includes('unsat') && <div className="dock-actions">
        <button type="button" onClick={() => act(holdVehicle)} disabled={done || rec.held}>{rec.held ? 'Carrier told: vehicle stays off the highway until repaired' : 'Tell the carrier the vehicle stays off the highway until repaired'}</button>
      </div>}
    </div>
  );
}

function Daf4388({ state, act, done }) {
  return (
    <div className="dock-doc" aria-label="DAF Form 4388">
      <p className="cth-hint">Inbound Transportation Protective Service Materiel Worksheet, done with the in-check. The person who does the work cannot certify it (DAFI 24-602V2 para 4.9.3, as changed by DAFGM 2025-01).</p>
      <label>Certified by
        <select value={state.certifier || ''} disabled={done} onChange={e => act(s => certify4388(s, e.target.value))}>
          <option value="">Choose</option>
          {CERTIFIERS.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
      </label>
    </div>
  );
}

function Debrief({ state, onNew }) {
  const g = useMemo(() => gradeDock(state), [state]);
  const sc = state.scenario;
  return (
    <section className="cth-card dock-debrief" aria-label="Debrief">
      <h4>Debrief <span>{g.passed} of {g.total} · {g.pct}%</span></h4>
      <p>This truck had: {sc.problems.length ? sc.problems.map(p => PROBLEM_TEXT[p]).join(', ') : 'no discrepancies'}.</p>
      <ul className="dock-checks">{g.checks.map(c => <li key={c.id} className={c.ok ? 'is-ok' : 'is-miss'}>
        <strong>{c.ok ? '✓' : '✗'} {c.label}</strong><span>{c.detail}</span><small>{c.cite}</small>
      </li>)}</ul>
      <button type="button" className="is-primary" onClick={onNew}>Next truck</button>
    </section>
  );
}

// `initial` starts a given truck (used by tests); otherwise the saved session or a new truck.
export default function InboundDockTrainer({ initial }) {
  const [state, setState] = useState(() => initial || load() || newDockState());
  const [selected, setSelected] = useState(null);
  const [tab, setTab] = useState('bl');
  useEffect(() => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: VERSION, state })); } catch { /* storage full or blocked */ } }, [state]);

  const act = f => setState(s => f(s));
  const now = phase(state);
  const done = now === 'done';
  const guided = state.mode === 'guided';
  const fresh = mode => { setState(newDockState({ mode })); setSelected(null); setTab('bl'); };
  const putAway = zone => {
    if (!selected || selected.type !== 'piece') return;
    act(s => place(s, selected.id, zone));
  };

  return (
    <div className="dock">
      <header className="dock-bar">
        <div className="dock-modes" role="group" aria-label="Mode">
          {[['guided', 'Guided'], ['test', 'Test']].map(([m, t]) => <button type="button" key={m} aria-pressed={state.mode === m} onClick={() => state.mode !== m && fresh(m)}>{t}</button>)}
        </div>
        <ol className="dock-steps" aria-label="Steps">
          {phasesFor(state).map(([id, t], idx, steps) => {
            const cur = steps.findIndex(x => x[0] === now);
            return <li key={id} className={idx < cur ? 'is-done' : idx === cur ? 'is-current' : ''} aria-current={idx === cur ? 'step' : undefined}>{t}</li>;
          })}
        </ol>
        <button type="button" onClick={() => fresh(state.mode)}>New truck</button>
      </header>

      {guided && !done && <div className="dock-hint" role="note"><strong>What to do now</strong><p>{hint(state)}</p></div>}
      {guided && state.warnings.map((w, i) => <div key={i} className="dock-warning" role="alert">
        <p>{w}</p><button type="button" className="dock-link" onClick={() => act(s => dismissWarning(s, i))}>Got it</button>
      </div>)}

      <div className="dock-main">
        <div className="dock-stage">
          <DockScene state={state} selected={selected} onSelect={setSelected} onZone={putAway} />
          <div className="dock-actions">
            <button type="button" onClick={() => act(openDoors)} disabled={state.doorsOpenedAt != null || done}>Open trailer doors</button>
            <button type="button" onClick={() => act(refuse)} disabled={done}>Refuse delivery</button>
            <button type="button" className="is-primary" onClick={() => { act(release); setSelected(null); }} disabled={done}>Release the truck</button>
          </div>
        </div>
        <Inspector state={state} selected={selected} act={act} />
      </div>

      {done && <Debrief state={state} onNew={() => fresh(state.mode)} />}

      <section className="cth-card dock-papers" aria-label="Paperwork">
        <div className="dock-tabs" role="tablist" aria-label="Paperwork">
          {[['bl', 'Bill of lading'], ['duein', 'Due-in list'], ['tally', 'Tally sheet'], ['receipt', 'Delivery receipt'],
            ...(state.scenario.docs ? [['repship', 'REPSHIP'], ['dd1907', 'DD 1907'], ...(state.scenario.docs.dd626 ? [['dd626', 'DD 626']] : []), ['daf4388', 'DAF 4388']] : [])].map(([id, t]) =>
            <button type="button" role="tab" key={id} aria-selected={tab === id} onClick={() => setTab(id)}>{t}</button>)}
        </div>
        {tab === 'bl' && <BillOfLading state={state} act={act} />}
        {tab === 'duein' && <DueIns sc={state.scenario} />}
        {tab === 'tally' && <Tally state={state} act={act} done={done} />}
        {tab === 'receipt' && <Receipt state={state} act={act} done={done} />}
        {state.scenario.docs && <>
          {tab === 'repship' && <Repship state={state} act={act} done={done} />}
          {tab === 'dd1907' && <Dd1907 state={state} act={act} done={done} />}
          {tab === 'dd626' && state.scenario.docs.dd626 && <Dd626 state={state} act={act} done={done} />}
          {tab === 'daf4388' && <Daf4388 state={state} act={act} done={done} />}
        </>}
      </section>
    </div>
  );
}
