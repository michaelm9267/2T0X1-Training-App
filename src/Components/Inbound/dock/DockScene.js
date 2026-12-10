import { ZONES, fmtTime, onDock, onTruck } from './dockLogic';

/* The receiving dock, side view: the trailer backed up to the dock door on the left, the dock floor
   with its holding areas on the right. Pieces are buttons; so are the seal and the holding areas. */

const W = 66, H = 56;            // a piece in the trailer
const FLOOR = 300;               // trailer floor and dock height
const TRAILER = { x: 30, rear: 560, top: 110 };
const STAGE = { x: 585, w: 120 };
const BAY = { x: 715, w: 74, top: 150 };

function activate(handler) {
  return {
    onClick: handler,
    onKeyDown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handler(); } },
  };
}

const heightOf = p => (p.kind === 'drum' ? 60 : p.kind === 'box' ? 44 : H);

/* One piece of freight, drawn at (x, y) = its bottom-left corner, scaled by k. */
export function Piece({ p, x, y, k = 1, selected, onSelect, label }) {
  const w = W * k, h = heightOf(p) * k;
  const top = y - h;
  const body = {
    crate: <><rect x={x} y={top} width={w} height={h} fill="#a9824e" stroke="#5c4422" strokeWidth={k} />
      {[0.33, 0.66].map(f => <line key={f} x1={x} y1={top + h * f} x2={x + w} y2={top + h * f} stroke="#6e532c" strokeWidth={k} />)}
      <line x1={x} y1={top} x2={x + w} y2={top + h} stroke="#6e532c" strokeWidth={k} /></>,
    pallet: <><rect x={x} y={y - 6 * k} width={w} height={6 * k} fill="#7a5a33" />
      {[0.1, 0.45, 0.8].map(f => <rect key={f} x={x + w * f} y={y - 6 * k} width={5 * k} height={6 * k} fill="#2b2016" opacity=".55" />)}
      <rect x={x + 2 * k} y={top} width={w - 4 * k} height={h - 6 * k} fill="#c9a46c" stroke="#7d6038" strokeWidth={k} />
      {[0.25, 0.5, 0.75].map(f => <line key={f} x1={x + 2 * k} y1={top + (h - 6 * k) * f} x2={x + w - 2 * k} y2={top + (h - 6 * k) * f} stroke="#e8e2d0" strokeWidth={0.8 * k} opacity=".7" />)}</>,
    box: <><rect x={x + 4 * k} y={top} width={w - 8 * k} height={h} fill="#c59a62" stroke="#7d6038" strokeWidth={k} />
      <line x1={x + w / 2} y1={top} x2={x + w / 2} y2={top + h * 0.35} stroke="#9d7a4c" strokeWidth={2 * k} /></>,
    drum: <><rect x={x + 6 * k} y={top} width={w - 12 * k} height={h} rx={4 * k} fill="#4d6c8a" stroke="#253747" strokeWidth={k} />
      {[0.33, 0.66].map(f => <line key={f} x1={x + 6 * k} y1={top + h * f} x2={x + w - 6 * k} y2={top + h * f} stroke="#253747" strokeWidth={1.5 * k} />)}</>,
  }[p.kind];
  const damage = p.damage && {
    crushed: <polyline points={`${x + w * 0.55},${top} ${x + w * 0.68},${top + h * 0.22} ${x + w * 0.8},${top + h * 0.08} ${x + w * 0.92},${top + h * 0.3} ${x + w},${top + h * 0.18}`} fill="none" stroke="#2a1a0a" strokeWidth={2 * k} />,
    punctured: <><circle cx={x + w * 0.35} cy={top + h * 0.5} r={4 * k} fill="#1a120a" />
      <path d={`M${x + w * 0.35 - 7 * k},${top + h * 0.5 - 5 * k} l${4 * k},${3 * k} M${x + w * 0.35 + 7 * k},${top + h * 0.5 + 5 * k} l${-4 * k},${-3 * k}`} stroke="#1a120a" strokeWidth={k} /></>,
    wet: <ellipse cx={x + w * 0.45} cy={top + h * 0.65} rx={w * 0.3} ry={h * 0.25} fill="#3c5a78" opacity=".55" />,
    torn: <path d={`M${x + w * 0.6},${top + 2 * k} l${8 * k},${10 * k} l${-6 * k},${4 * k} z`} fill="#f2ead8" stroke="#7d6038" strokeWidth={0.8 * k} />,
    leaking: <><ellipse cx={x + w / 2} cy={y + 1} rx={w * 0.6} ry={3 * k} fill="#2f2a1c" opacity=".8" />
      <path d={`M${x + w * 0.7},${top + h * 0.6} q${2 * k},${8 * k} 0 ${h * 0.4}`} stroke="#2f2a1c" strokeWidth={2.5 * k} fill="none" /></>,
  }[p.damage];
  return (
    <g className={`dock-piece${selected ? ' is-selected' : ''}`} role="button" tabIndex={0} aria-label={label} aria-pressed={!!selected} {...activate(onSelect)}>
      {body}
      <rect x={x + w * 0.12} y={top + h * 0.45} width={14 * k} height={10 * k} fill="#f8f8f2" stroke="#333" strokeWidth={0.5 * k} />
      <line x1={x + w * 0.12 + 2 * k} y1={top + h * 0.45 + 3 * k} x2={x + w * 0.12 + 12 * k} y2={top + h * 0.45 + 3 * k} stroke="#111" strokeWidth={k} />
      {p.hazmat && <g transform={`translate(${x + w * 0.78} ${top + 8 * k}) rotate(45)`}><rect x={-5 * k} y={-5 * k} width={10 * k} height={10 * k} fill={p.hazmat === '3' ? '#d8432c' : '#f2f2f2'} stroke="#111" strokeWidth={0.6 * k} /></g>}
      {p.rdd === '999' && <text x={x + w * 0.55} y={top + h * 0.9} fontSize={10 * k} fontWeight="700" fill="#c4161c">999</text>}
      {p.tps && <rect x={x + w * 0.62} y={top + h * 0.5} width={13 * k} height={9 * k} fill="#f4d35e" stroke="#7a5f00" strokeWidth={0.6 * k} />}
      {damage}
      {selected && <rect x={x - 3} y={top - 3} width={w + 6} height={h + 6} fill="none" stroke="var(--accent)" strokeWidth="2.5" rx="3" />}
    </g>
  );
}

const pieceLabel = (p, where) => `${p.desc}, TCN ${p.tcn}, piece ${p.piece} of ${p.of}, ${where}`;

export default function DockScene({ state, selected, onSelect, onZone }) {
  const sc = state.scenario;
  const open = state.doorsOpenedAt != null;
  const truck = onTruck(state);
  const dock = onDock(state);
  const staged = dock.filter(p => !state.dock[p.id].zone);
  const isSel = (type, id) => selected && selected.type === type && selected.id === id;
  const pieceSelected = selected && selected.type === 'piece' && state.dock[selected.id] ? selected.id : null;

  // The load stacks two high from the rear (by the dock) toward the nose; what is left restacks, so nothing floats.
  const slot = i => ({ x: TRAILER.rear - 14 - (Math.floor(i / 2) + 1) * (W + 8), y: FLOOR - (i % 2 ? heightOf(truck[i - 1]) + 2 : 0) });

  return (
    <svg className="dock-scene" viewBox="0 0 1100 420" role="group" aria-label={`Receiving dock. ${sc.carrier.name} trailer at the door. Dock clock ${fmtTime(state.clock)}.`}>
      <defs>
        <pattern id="dock-mesh" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M0 0L8 8M8 0L0 8" stroke="#7f8c99" strokeWidth=".7" /></pattern>
        <pattern id="dock-stripe" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="12" fill="#e2b93b" /><rect x="6" width="6" height="12" fill="#222" /></pattern>
      </defs>
      {/* yard and building */}
      <rect x="0" y="0" width="1100" height="420" fill="#1b2533" />
      <rect x="0" y="372" width="570" height="48" fill="#3a3f45" />
      <rect x="570" y="40" width="530" height="380" fill="#26303c" />
      <rect x="570" y={FLOOR} width="530" height="120" fill="#4a5058" />
      <rect x="570" y={FLOOR} width="530" height="6" fill="url(#dock-stripe)" />
      <text x="1088" y="30" textAnchor="end" fontSize="13" fill="#b5c2d4">Inbound Cargo dock · {sc.carrier.name}</text>
      <g aria-hidden="true">
        <rect x="1000" y="52" width="82" height="30" rx="4" fill="#0b0f14" stroke="#4d5a68" />
        <text x="1041" y="73" textAnchor="middle" fontSize="18" fontFamily="monospace" fill="#ff5b4f">{fmtTime(state.clock)}</text>
      </g>

      {/* trailer */}
      <rect x={TRAILER.x} y={TRAILER.top} width={TRAILER.rear - TRAILER.x} height={FLOOR - TRAILER.top} fill={open ? '#11161c' : '#d7dbe0'} stroke="#8d969f" strokeWidth="2" />
      {!open && <text x={(TRAILER.x + TRAILER.rear) / 2} y={TRAILER.top + 80} textAnchor="middle" fontSize="26" fontWeight="700" fill="#4d5966">{sc.carrier.name.toUpperCase()}</text>}
      {!open && <text x={(TRAILER.x + TRAILER.rear) / 2} y={TRAILER.top + 108} textAnchor="middle" fontSize="13" fill="#5f6b78">{sc.tps ? 'TPS: exclusive use, doors sealed' : 'LTL: doors closed'}</text>}
      {!open && <text x={TRAILER.x + 12} y={FLOOR - 10} fontSize="12" fontFamily="monospace" fill="#5f6b78">TRL {sc.trailer}</text>}
      <g className={`dock-vehicle${isSel('vehicle') ? ' is-selected' : ''}`} role="button" tabIndex={0} aria-label={`Truck and trailer ${sc.trailer}. Select to look the vehicle over.`}
        aria-pressed={isSel('vehicle')} {...activate(() => onSelect({ type: 'vehicle' }))}>
        <rect x={TRAILER.x} y={FLOOR} width={TRAILER.rear - TRAILER.x} height="54" fill="transparent" />
        <rect x={TRAILER.x} y={FLOOR} width={TRAILER.rear - TRAILER.x} height="14" fill="#5b6168" />
        {[400, 455, 510].map(cx => <circle key={cx} cx={cx} cy={FLOOR + 32} r="20" fill="#16181a" stroke="#3a3e42" strokeWidth="5" />)}
        {isSel('vehicle') && <rect x={TRAILER.x - 2} y={FLOOR - 2} width={TRAILER.rear - TRAILER.x + 4} height="58" fill="none" stroke="var(--accent)" strokeWidth="2.5" rx="3" />}
      </g>
      <rect x="110" y={FLOOR + 14} width="8" height="44" fill="#5b6168" />
      {open && truck.map(p => {
        const { x, y } = slot(truck.indexOf(p));
        return <Piece key={p.id} p={p} x={x} y={y} selected={isSel('piece', p.id)} onSelect={() => onSelect({ type: 'piece', id: p.id })} label={pieceLabel(p, 'on the truck')} />;
      })}
      {/* rear doors and seal */}
      <rect x={TRAILER.rear - 6} y={TRAILER.top} width="12" height={FLOOR - TRAILER.top} fill={open ? '#9aa3ab' : '#c2c8ce'} stroke="#6f7881" />
      {sc.seal && <g className={`dock-seal${isSel('seal') ? ' is-selected' : ''}`} role="button" tabIndex={0} aria-label="Door seal. Select to inspect it." aria-pressed={isSel('seal')} {...activate(() => onSelect({ type: 'seal' }))}>
        <rect x={TRAILER.rear - 14} y="196" width="28" height="44" fill="transparent" />
        <line x1={TRAILER.rear} y1="200" x2={TRAILER.rear} y2="214" stroke={open ? '#777' : '#e8c547'} strokeWidth="3" strokeDasharray={open || sc.seal.broken ? '4 4' : undefined} />
        <rect x={TRAILER.rear - 8} y="214" width="16" height="22" rx="2" fill={open ? '#777' : '#e8c547'} stroke="#6b5a12" />
        {isSel('seal') && <rect x={TRAILER.rear - 13} y="195" width="26" height="46" fill="none" stroke="var(--accent)" strokeWidth="2.5" rx="3" />}
      </g>}

      {/* staging area by the door */}
      <rect x={STAGE.x} y={BAY.top} width={STAGE.w} height={FLOOR - BAY.top} fill="none" stroke="#6c7886" strokeDasharray="5 4" />
      <text x={STAGE.x + STAGE.w / 2} y={BAY.top - 8} textAnchor="middle" fontSize="12" fill="#b5c2d4">Staging</text>
      {staged.map((p, i) => <Piece key={p.id} p={p} x={STAGE.x + 6 + (i % 2) * 56} y={FLOOR - 2 - Math.floor(i / 2) * 36} k={0.6}
        selected={isSel('piece', p.id)} onSelect={() => onSelect({ type: 'piece', id: p.id })} label={pieceLabel(p, 'in staging')} />)}

      {/* holding areas */}
      {ZONES.map((z, zi) => {
        const x = BAY.x + zi * BAY.w;
        const inZone = dock.filter(p => state.dock[p.id].zone === z.id);
        return (
          <g key={z.id}>
            <g className={`dock-zone${pieceSelected ? ' is-target' : ''}`} role="button" tabIndex={pieceSelected ? 0 : -1} aria-disabled={!pieceSelected}
              aria-label={`${z.label} area${pieceSelected ? ': put the selected piece here' : ''}. ${inZone.length} pieces.`} {...activate(() => pieceSelected && onZone(z.id))}>
              <rect x={x + 2} y={BAY.top} width={BAY.w - 4} height={FLOOR - BAY.top} fill={z.id === 'tps' ? 'url(#dock-mesh)' : z.id === 'hazmat' ? 'rgba(216,67,44,.12)' : z.id === 'osd' ? 'rgba(242,193,78,.1)' : 'rgba(255,255,255,.03)'} stroke="#6c7886" />
              <text x={x + BAY.w / 2} y={BAY.top - 8} textAnchor="middle" fontSize="11" fill="#d6dee8">{z.label}</text>
            </g>
            {inZone.map((p, i) => <Piece key={p.id} p={p} x={x + 5 + (i % 2) * 33} y={FLOOR - 2 - Math.floor(i / 2) * 30} k={0.46}
              selected={isSel('piece', p.id)} onSelect={() => onSelect({ type: 'piece', id: p.id })} label={pieceLabel(p, `in ${z.label}`)} />)}
          </g>
        );
      })}
    </svg>
  );
}
