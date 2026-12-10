import { useEffect, useMemo, useState } from 'react';
import { fmtDate } from './cthLogic';
import { computeShelfLife, fsc8040, ITC, slcInfo, SRC } from './shelfLife';
import './cthDecoder.css';

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const monthYear = d => (d ? `${MONTHS[d.getMonth()]} ${d.getFullYear()}` : '');
const toDate = ({ m, y }) => (m && /^\d{4}$/.test(y) ? new Date(+y, +m - 1, 1) : null);
const isoToday = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const fromIso = v => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || ''); return m ? new Date(+m[1], m[2] - 1, +m[3]) : null; };

/* Month and year, the way ILS-S takes shelf-life dates (MMYYYY); the day is always the 1st. */
function MonthYear({ id, label, value, onChange }) {
  return (
    <fieldset className="shelf-my">
      <legend>{label}</legend>
      <select id={`${id}-m`} aria-label={`${label} month`} value={value.m} onChange={e => onChange({ ...value, m: e.target.value })}>
        <option value="">Month</option>
        {MONTHS.map((n, i) => <option key={n} value={i + 1}>{String(i + 1).padStart(2, '0')} {n}</option>)}
      </select>
      <input id={`${id}-y`} aria-label={`${label} year`} inputMode="numeric" maxLength={4} placeholder="YYYY" value={value.y} onChange={e => onChange({ ...value, y: e.target.value.replace(/\D/g, '') })} />
    </fieldset>
  );
}

export default function ShelfLifeCalculator() {
  const [I, setI] = useState(null);
  const [code, setCode] = useState('');
  const [months, setMonths] = useState('');
  const [item, setItem] = useState('');
  const [dom, setDom] = useState({ m: '', y: '' });
  const [shipped, setShipped] = useState({ m: '', y: '' });
  const [useShipped, setUseShipped] = useState(false);
  const [asOf, setAsOf] = useState(isoToday);
  const [errcd, setErrcd] = useState('');
  const [hazardous, setHazardous] = useState(false);
  const [location, setLocation] = useState('warehouse');
  const [itc, setItc] = useState('');
  const [extMonths, setExtMonths] = useState('');
  const [maxExt, setMaxExt] = useState('');
  const [extDone, setExtDone] = useState('0');
  const [lab, setLab] = useState({ m: '', y: '' });

  useEffect(() => {
    let live = true;
    import('./inqCodes.json').then(m => { if (live) setI(m.default || m); });
    return () => { live = false; };
  }, []);

  const fsc = item.replace(/\D/g, '').slice(0, 4);
  const is8040 = fsc8040(fsc);
  const slc = I && code ? slcInfo(I, code) : null;
  const r = useMemo(() => (I && code ? computeShelfLife(I, {
    code, months, fsc, useShipped, errcd, hazardous, location, itc, extMonths, maxExt, extDone,
    startMonth: toDate(dom), shippedMonth: toDate(shipped), labMonth: toDate(lab), asOf: fromIso(asOf) || new Date(),
  }) : null), [I, code, months, fsc, useShipped, errcd, hazardous, location, itc, extMonths, maxExt, extDone, dom, shipped, lab, asOf]);

  if (!I) return <p className="cth-hint">Loading shelf-life codes…</p>;
  const codes = Object.keys(I.shelf).map(c => slcInfo(I, c));
  const group = t => codes.filter(c => c.type === t);

  return (
    <div className="cth shelf" data-glossary="supply">
      <header className="cth-header">
        <h3>Shelf Life Calculator</h3>
        <p>Enter the shelf-life code and the date of manufacture. The calculator works out the expiration (Type I) or next inspect/test date (Type II) the way ILS-S does, how much shelf life is left, the condition code, and what Inbound Cargo does with the receipt.</p>
        <p className="cth-privacy">Everything runs in this browser. Nothing you enter is sent anywhere or saved.</p>
      </header>

      <section className="cth-card shelf-form" aria-label="Item and dates" data-tour="shelf-form">
        <div className="shelf-grid">
          <label>Shelf-life code (SLC)
            <select value={code} onChange={e => setCode(e.target.value)}>
              <option value="">Pick a code</option>
              <optgroup label="Type I: not extendable (letters)">{group(1).map(c => <option key={c.code} value={c.code}>{c.code}: {c.text.replace(/ \(Type I, not extendible\)/, '')}</option>)}</optgroup>
              <optgroup label="Type II: extendable (numbers, X)">{group(2).map(c => <option key={c.code} value={c.code}>{c.code}: {c.text.replace(/ \(Type II, extendible\)/, '')}</option>)}</optgroup>
              <optgroup label="No shelf life">{group(0).map(c => <option key={c.code} value={c.code}>{c.code}: {c.text}</option>)}</optgroup>
            </select>
          </label>
          {slc && slc.type !== 0 && slc.months == null && <label>Shelf-life months
            <input inputMode="numeric" value={months} onChange={e => setMonths(e.target.value.replace(/\D/g, ''))} placeholder={code === 'X' ? 'over 60' : 'e.g. 90'} />
          </label>}
          <label>NSN or FSC <small>(optional)</small>
            <input value={item} onChange={e => setItem(e.target.value)} placeholder="8040-00-123-4567 or 8040" />
          </label>
          <label>Check date <small>(today, or the day it arrived)</small>
            <input type="date" value={asOf} onChange={e => setAsOf(e.target.value)} />
          </label>
        </div>

        <div className="shelf-grid">
          <MonthYear id="shelf-dom" label="Date of manufacture (DOM)" value={dom} onChange={setDom} />
          {is8040 && <div className="shelf-8040">
            <label className="shelf-check"><input type="checkbox" checked={useShipped} onChange={e => setUseShipped(e.target.checked)} /> Start from the date shipped instead of the DOM</label>
            {useShipped && <MonthYear id="shelf-shipped" label="Date shipped" value={shipped} onChange={setShipped} />}
            <small>FSC 8040 only. For selected FSC 8040 items, ILS-S starts the shelf life at the date shipped instead of the DOM ({SRC.start}).</small>
          </div>}
        </div>
        <p className="cth-hint">The DOM is any date that starts the shelf life: date cured, packed, packaged or assembled. ILS-S takes it as month and year and counts from the 1st of that month.</p>

        {slc && slc.type === 2 && <details className="shelf-more" open={!!itc}>
          <summary>Extensions (Type II) <span>from the SLIER: inspection type and extension months</span></summary>
          <div className="shelf-grid">
            <label>Inspection Type Code (ITC)
              <select value={itc} onChange={e => setItc(e.target.value)}>
                <option value="">None / unknown</option>
                {Object.entries(ITC).map(([k, [m]]) => <option key={k} value={k}>{k}: {m}</option>)}
              </select>
            </label>
            {itc && itc !== 'L' && <label>Extension months
              <input value={extMonths} onChange={e => setExtMonths(e.target.value.replace(/[^\d, ]/g, ''))} placeholder="12 or 30,20,10" />
            </label>}
            {itc && <label>Max extensions
              <input inputMode="numeric" maxLength={1} value={maxExt} onChange={e => setMaxExt(e.target.value.replace(/\D/g, ''))} placeholder="e.g. 3" />
            </label>}
            {itc && <label>Extensions done
              <input inputMode="numeric" maxLength={1} value={extDone} onChange={e => setExtDone(e.target.value.replace(/\D/g, ''))} />
            </label>}
            {itc === 'L' && extDone > 0 && <MonthYear id="shelf-lab" label="Lab next inspect/test date (SLCER)" value={lab} onChange={setLab} />}
          </div>
          {itc && <p className="cth-hint">{ITC[itc][1]}</p>}
        </details>}

        <details className="shelf-more" open={!!(errcd || hazardous || location === 'detail')}>
          <summary>ERRCD, hazard and where it is held <span>needed to pick the condition code when the item has expired</span></summary>
          <div className="shelf-grid">
            <label>Held on
              <select value={location} onChange={e => setLocation(e.target.value)}>
                <option value="warehouse">Warehouse (item record balance)</option>
                <option value="detail">A detail (RSP, MSK, WRM, SP, unserviceable)</option>
              </select>
            </label>
            <label>ERRCD
              <input value={errcd} maxLength={3} onChange={e => setErrcd(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} placeholder="XB3" />
            </label>
            <label className="shelf-check"><input type="checkbox" checked={hazardous} onChange={e => setHazardous(e.target.checked)} /> Hazardous (Health Hazard Flag or IEX 9)</label>
          </div>
        </details>
      </section>

      {r && r.error && <p className="cth-hint shelf-error" role="alert">{r.error}</p>}
      {r && r.none && <section className="cth-card cth-story" aria-label="Result"><p>Code 0: non-deteriorative. No shelf life applies, so there is nothing to compute.</p></section>}

      {r && r.end && <>
        <section className={`cth-card shelf-result ${r.expired ? 'shelf-expired' : r.slar.cc === 'A' ? 'shelf-good' : 'shelf-warn'}`} aria-label="Result" role="status">
          <div className="shelf-big">
            <span>{r.endLabel}</span>
            <strong>{monthYear(r.end)}</strong>
            <em>{r.expired ? 'Expired' : `${r.monthsLeft} ${r.monthsLeft === 1 ? 'month' : 'months'} left (${r.left} days)`}</em>
          </div>
          <dl className="cth-parts">
            <div><dt>Shelf life</dt><dd><code>{r.slc.code}</code><span>{r.period} months, Type {r.slc.type === 1 ? 'I (not extendable)' : 'II (extendable)'}</span></dd></div>
            <div><dt>Starts</dt><dd><code>{monthYear(r.start)}</code><span>{r.basis}, counted from {fmtDate(r.start)}</span></dd></div>
            <div><dt>{r.endLabel}</dt><dd><code>{monthYear(r.end)}</code><span>{r.ext && r.ext.done ? `Original date ${monthYear(r.ext.origEnd)} (start + ${r.period} months), extended ${r.ext.done} ${r.ext.done === 1 ? 'time' : 'times'}` : `Start + ${r.period} months`} ({fmtDate(r.end)}). {SRC.end}.</span></dd></div>
            <div><dt>Shelf life remaining</dt><dd><code>{r.pct.toFixed(1)}%</code><span className="shelf-bar" aria-hidden="true"><i style={{ width: `${r.pct}%` }} /></span></dd></div>
          </dl>
        </section>

        <div className="cth-split">
          <section className="cth-card" aria-label="Condition code">
            <h4>Condition code in ILS-S <span>CC {r.slar.cc}</span></h4>
            <p>{r.slar.why}</p>
            {r.expired && !errcd && <p className="cth-hint">Enter the ERRCD (and whether it is hazardous) to narrow this down. Expired items go to J, F or H depending on type, ERRCD and hazard.</p>}
            <p className="cth-hint">ILS-S reviews every shelf-life record on the 1st of each month: A with 6 months or more left, B with 3 to 6, C with under 3, then F, J or H once expired. {SRC.cc}.</p>
          </section>
          <section className="cth-card" aria-label="Receiving">
            <h4>At receiving</h4>
            <ul className="shelf-steps">{r.receipt.map(t => <li key={t}>{t}</li>)}</ul>
            <p className="cth-hint">Segregate shelf-life items in Inbound Cargo and tell the Materiel Management designated section about items that need action. {SRC.receipt}.</p>
          </section>
        </div>

        {r.ext && <section className="cth-card" aria-label="Extensions">
          <h4>Extensions <span>ITC {r.ext.itc}</span></h4>
          <p>{r.ext.meaning}. {r.ext.done ? `${r.ext.done} done` : 'None done yet'}{r.ext.max != null ? ` of ${r.ext.max} allowed; ${r.ext.left} left.` : '.'}</p>
          {r.next && <p><strong>{r.next.what}</strong> {r.next.now ? 'is due now' : 'is due'} from {fmtDate(r.next.due)}, before the next inspect/test date of {fmtDate(r.end)}.</p>}
          {r.expired && r.ext.left === 0 && <p>No extensions remain, so the date cannot be extended again: the item is downgraded.</p>}
          {r.expired && r.ext.left !== 0 && <p>The date has passed. Check for extension paperwork with the item; if there is none, check the SLIER and SLCER in ILS-S, then DLA SLES.</p>}
          <p className="cth-hint">ILS-S adds each extension to the original next inspect/test date, not to the day the inspection was done; an inspection done early does not shorten the life. The DD Form 2477 extension label authority is <code>{r.ext.authority}</code> ({r.ext.itc === 'L' ? 'lab tested' : 'all ITCs except L'}). {SRC.itc}.</p>
        </section>}

        <section className="cth-card" aria-label="Direct vendor delivery">
          <h4>Direct vendor delivery: 85% check <span>{r.dvdOk ? 'Meets 85%' : 'Under 85%'}</span></h4>
          <p>{r.dvdOk
            ? `${r.pct.toFixed(1)}% of the shelf life remains, so a receipt straight from a vendor meets the 85% standard.`
            : `${r.pct.toFixed(1)}% of the shelf life remains. Items received directly from a vendor should have at least 85% left. If the items are still usable, submit an informational SDR to the source of supply and pass the inspection; do not fail it only because less than 85% remains. Fail it only if the items are unserviceable.`}</p>
          <p className="cth-hint">{SRC.dvd}.</p>
        </section>
      </>}
    </div>
  );
}
