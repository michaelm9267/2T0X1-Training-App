/* Inbound dock: a commercial truck arrives and is offloaded. This file holds the scenario generator,
   the trainee's actions (pure: each returns a new state) and the grading.
   Sources: DAFI 24-602V2 paras 3.2 and A9.2.1.1 (with DAFGM 2025-01); DTR 4500.9-R Part II Ch 209
   para D and Figure 209-2 (Receiving Checklist), Ch 210 para K. */

export const HOME = { dodaac: 'FB5000', unit: '673 LRS LGRM', place: 'JBER, AK' };
export const MISDIRECTED_TO = 'FB5004';
const SHIPPERS = ['FB2037', 'FB4802', 'FB4425', 'FB4497', 'FB3010', 'FB4479', 'FB4608'];
// Fictional carriers.
const CARRIERS = [
  { name: 'Northern Lights Freight', scac: 'NLFX', driver: 'R. Okafor' },
  { name: 'Cook Inlet Transport', scac: 'CKIT', driver: 'D. Lindqvist' },
  { name: 'Chugach Line Haul', scac: 'CHLH', driver: 'M. Reyes' },
];

export const ZONES = [
  { id: 'tps', label: 'TPS cage', blurb: 'Classified and protected (TPS) freight, locked up' },
  { id: 'hazmat', label: 'Hazmat', blurb: 'Hazardous materials, by hazard class' },
  { id: 'priority', label: '999 / MICAP', blurb: 'Priority freight, processed first' },
  { id: 'osd', label: 'OS&D hold', blurb: 'Damaged, overage and misdirected freight' },
  { id: 'general', label: 'General', blurb: 'Everything else' },
];
export const zoneLabel = id => (ZONES.find(z => z.id === id) || {}).label || id;

const GOODS = [
  { kind: 'crate', desc: 'AIRCRAFT PARTS', weight: [180, 420] },
  { kind: 'pallet', desc: 'BOXED SUPPLIES', weight: [350, 900] },
  { kind: 'box', desc: 'ELECTRONIC COMPONENTS', weight: [20, 70] },
  { kind: 'box', desc: 'TOOL KIT', weight: [30, 90] },
  { kind: 'crate', desc: 'GROUND SUPPORT EQUIPMENT PARTS', weight: [150, 380] },
  { kind: 'pallet', desc: 'TIRES', weight: [400, 800] },
];
const HAZMAT = [
  { kind: 'drum', desc: 'PAINT', hazmat: '3', hazLabel: 'FLAMMABLE LIQUID', un: 'UN1263', weight: [400, 480] },
  { kind: 'box', desc: 'BATTERIES, WET, FILLED WITH ACID', hazmat: '8', hazLabel: 'CORROSIVE', un: 'UN2794', weight: [60, 140] },
];
// TPS loads, one kind per truck. AA&E under TPS also brings a DD Form 626 (DTR Part II, Ch 204 para G.1);
// both need a DD Form 1907 because DDP and PSS include Signature and Tally Record service (Ch 205 para O.6).
export const TPS_LOADS = {
  aae: { kind: 'crate', desc: 'CARBINE, 5.56 MM', weight: [180, 320], tps: 'PSS', tpsText: 'Protective Security Service (PSS) with SNS', aae: true },
  classified: { kind: 'crate', desc: 'RADAR SET COMPONENTS', weight: [90, 220], tps: 'DDP', tpsText: 'Dual Driver Protective Service (DDP) with SNS', aae: false },
};
// A second driver for the two-driver services (fictional names).
const CO_DRIVERS = ['T. Aguilar', 'S. Whitehorse', 'K. Brennan'];
// DD Form 626 destination inspection of a commercial vehicle: the cursory checks in DTR Part II, Ch 204 para G.1.c(2)(b).
export const VEHICLE_ITEMS = [
  ['headlights', 'Headlights', 'Both headlights work.', 'The left headlight is out.'],
  ['taillights', 'Taillights', 'Both taillights work.', 'The right taillight is out and its lens is cracked.'],
  ['brakeLights', 'Brake lights', 'Both brake lights come on.', 'The right brake light does not come on.'],
  ['leaks', 'No visible fluid leaks', 'Nothing dripping under the tractor or trailer.', 'Fresh oil is dripping under the tractor.'],
  ['tires', 'Tires inflated, not bald', 'All tires look inflated, with good tread.', 'The left rear outer tire is bald.'],
];
// Who can certify the DAF Form 4388: a 2T0 with a primary AFSC of 2T051, or a supervisor or technical
// specialist, and never the person who did the work (DAFI 24-602V2 para 4.9.3, DAFGM 2025-01). Fictional names.
export const CERTIFIERS = [
  { id: 'self', label: 'You (you did the in-check)', ok: false },
  { id: 'a1c', label: 'A1C J. Pruitt, PAFSC 2T031', ok: false },
  { id: 'ssgt', label: 'SSgt A. Castellano, PAFSC 2T051', ok: true },
  { id: 'tsgt', label: 'TSgt B. Navarro, 2T071, section supervisor', ok: true },
];
export const CUSTODY_FINDINGS = {
  ok: 'Matches the BL, the REPSHIP and the truck at the door',
  'one-driver': 'Only one driver signed for a two-driver service',
  pieces: 'Piece count does not match the BL and REPSHIP',
  trailer: 'Trailer number does not match the trailer at the door',
};

const SEAL_REPLACERS = [
  { by: 'Officer R. Tanaka, badge 3381, state DOT inspection station', reason: 'DOT roadside inspection of the load' },
  { by: 'Sgt K. Morrow, badge 1197, county sheriff', reason: 'Law enforcement inspection at a traffic stop' },
  { by: 'L. Ferris, carrier terminal manager (authorized by the TO)', reason: 'Load shifted; reblocked at the carrier terminal' },
];

export const DAMAGE = { crushed: 'Crushed', punctured: 'Punctured', wet: 'Water damaged', torn: 'Torn packaging', leaking: 'Leaking' };
export const NOTE_TYPES = { short: 'Short', over: 'Over', damaged: 'Damaged', misdirected: 'Misdirected (not for this base)', seal: 'Seal problem' };
export const SEAL_CONDITIONS = {
  intact: 'Intact, matches the BL', replaced: 'Intact, matches a replacement seal entered on the BL',
  mismatch: 'Intact, number does not match the BL', broken: 'Broken or cut',
};
// 'seal-replaced' is not a discrepancy: the seal was replaced en route and the change is written on the BL.
export const PROBLEMS = ['short', 'over', 'damage', 'misdirected', 'seal-mismatch', 'seal-broken', 'seal-replaced', 'custody', 'vehicle'];
// A truck whose whole bill of lading is consigned to another installation. It stands alone: nothing is offloaded.
export const WRONG_ADDRESS = 'wrong-address';
export const PROBLEM_TEXT = {
  short: 'Shortage', over: 'Overage', damage: 'Damaged freight', misdirected: 'Misdirected freight',
  'seal-mismatch': 'Seal number mismatch', 'seal-broken': 'Broken seal', 'seal-replaced': 'Seal replaced en route (entered on the BL)',
  custody: 'DD Form 1907 custody record discrepancy', vehicle: 'Vehicle deficiency on the DD Form 626 inspection',
  [WRONG_ADDRESS]: 'Bill of lading addressed to another installation',
};

/* Seeded random numbers, so a scenario can be replayed and tested. */
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const fmtTime = min => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}${String(min % 60).padStart(2, '0')}`;
export const parseTime = s => (/^([01]\d|2[0-3])[0-5]\d$/.test(String(s || '').trim()) ? +s.slice(0, 2) * 60 + +s.slice(2) : null);

// A TPS truck carries only TPS freight, so it can come short, damaged or with a bad seal, but it has
// no stray LTL boxes (over or misdirected). An LTL truck has no seal, so it has no seal problems.
const TPS_PROBLEMS = ['short', 'damage', 'seal-mismatch', 'seal-broken', 'seal-replaced', 'custody', 'vehicle'];
const tpsOnly = p => p.startsWith('seal') || p === 'custody' || p === 'vehicle';
const LTL_PROBLEMS = PROBLEMS.filter(p => !tpsOnly(p));
const problemsFor = (list, tpsTruck) => list.filter(p => p === WRONG_ADDRESS || (tpsTruck ? TPS_PROBLEMS : LTL_PROBLEMS).includes(p));

function randomProblems(r, tpsTruck) {
  const pool = tpsTruck ? TPS_PROBLEMS : LTL_PROBLEMS;
  const n = [0, 1, 1, 2][Math.floor(r() * 4)];
  const out = [];
  while (out.length < n) {
    const p = pool[Math.floor(r() * pool.length)];
    if (out.includes(p) || (p.startsWith('seal') && out.some(x => x.startsWith('seal')))) continue;
    out.push(p);
  }
  return out;
}

/* A truck and its load. `problems` and `features` can be given to build a specific case. */
export function newDockScenario({ random = Math.random, problems, features } = {}) {
  const r = random;
  const int = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  const pick = a => a[Math.floor(r() * a.length)];
  const shuffle = a => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  // Two kinds of truck. TPS freight is never mixed with other LTL freight: it comes on its own sealed
  // truck (DAFI 24-602V2 para 4.9; DTR Part II, Ch 205). Everything else comes on an unsealed LTL truck.
  const feat = { ...(features ?? { priority: r() < 0.5, hazmat: r() < 0.6, tps: r() < 0.2 }) };
  const wrongAddress = problems ? problems.includes(WRONG_ADDRESS) : !feat.tps && r() < 0.12;
  // A seal problem means a sealed truck, and only TPS trucks are sealed. A misaddressed truck is always LTL.
  const tpsTruck = !wrongAddress && (!!feat.tps || !!problems?.some(tpsOnly));
  const chosen = wrongAddress ? [WRONG_ADDRESS] : problemsFor(problems ?? randomProblems(r, tpsTruck), tpsTruck);
  const consignee = wrongAddress ? MISDIRECTED_TO : HOME.dodaac;
  const carrier = pick(CARRIERS);
  const day = int(318, 338);
  const trailer = String(int(40000, 59999));
  // A vehicle deficiency is a DD 626 finding, and the DD 626 comes with AA&E.
  const load = tpsTruck ? (chosen.includes('vehicle') || feat.aae ? TPS_LOADS.aae : feat.aae === false ? TPS_LOADS.classified : pick([TPS_LOADS.aae, TPS_LOADS.classified])) : null;
  const usedTcns = new Set();
  // A MILSTRIP TCN is the requisition document number (the ordering base's DoDAAC, the Julian date
  // ordered and a serial) followed by XXX, so it starts with the DoDAAC of the base it ships to.
  const tcnFor = consignee => {
    let t;
    do t = `${consignee}6${day - int(5, 40)}${String(int(1, 9999)).padStart(4, '0')}XXX`; while (usedTcns.has(t));
    usedTcns.add(t);
    return t;
  };

  const specs = [];
  if (tpsTruck) {
    // Exclusive use: only the TPS shipment is on board. At least two pieces, so one can come up short.
    const count = Math.max(int(1, 3), chosen.includes('short') ? 2 : 1);
    while (specs.length < count) specs.push({ ...load });
  } else {
    if (feat.hazmat) specs.push({ ...pick(HAZMAT) });
    const count = Math.max(int(3, 5), specs.length + (feat.priority ? 1 : 0));
    while (specs.length < count) specs.push({ ...pick(GOODS) });
    if (feat.priority) specs.find(s => !s.hazmat).priority = true;
  }

  // A TPS truck is a single line haul from one shipper.
  const tpsShipper = pick(SHIPPERS);
  const lines = shuffle(specs).map(s => {
    const shipper = tpsTruck ? tpsShipper : pick(SHIPPERS);
    const pieces = s.kind === 'pallet' || (s.kind === 'box' && !s.hazmat) ? (r() < 0.35 ? 2 : 1) : 1;
    const weightEach = int(...s.weight);
    return {
      tcn: tcnFor(consignee), shipper, desc: s.desc, kind: s.kind, pieces, weightEach, weight: weightEach * pieces,
      hazmat: s.hazmat || null, hazLabel: s.hazLabel || null, un: s.un || null, tps: s.tps || null, tpsText: s.tpsText || null,
      tp: s.priority ? '1' : pick(['1', '2', '3']), rdd: s.priority ? '999' : `6${day + int(10, 40)}`,
    };
  });
  let pieces = lines.flatMap(l => Array.from({ length: l.pieces }, (_, i) => ({
    id: `${l.tcn}-${i + 1}`, tcn: l.tcn, piece: i + 1, of: l.pieces, kind: l.kind, desc: l.desc, weight: l.weightEach,
    shipper: l.shipper, consignee, tp: l.tp, rdd: l.rdd, hazmat: l.hazmat, hazLabel: l.hazLabel, un: l.un,
    tps: l.tps, onBl: true, damage: null,
  })));

  const missing = [];
  if (chosen.includes('short')) {
    const victim = pick(pieces);
    missing.push(victim.id);
    pieces = pieces.filter(p => p.id !== victim.id);
  }
  if (chosen.includes('damage')) {
    const hit = pick(pieces);
    hit.damage = hit.kind === 'drum' ? 'leaking' : pick(['crushed', 'punctured', 'wet', 'torn']);
  }
  const extra = consignee => {
    const s = pick(GOODS.filter(g => g.kind === 'box'));
    const shipper = pick(SHIPPERS);
    const tcn = tcnFor(consignee);
    return {
      id: `${tcn}-1`, tcn, piece: 1, of: 1, kind: s.kind, desc: s.desc, weight: int(...s.weight), shipper, consignee,
      tp: pick(['2', '3']), rdd: `6${day + int(10, 40)}`, hazmat: null, hazLabel: null, un: null, tps: null, onBl: false, damage: null,
    };
  };
  if (chosen.includes('over')) pieces.push(extra(HOME.dodaac));
  if (chosen.includes('misdirected')) pieces.push(extra(MISDIRECTED_TO));

  // Only TPS trucks are sealed and need the seal checked (DTR Part II, Ch 205 para H).
  const sealed = tpsTruck;
  const blSeal = sealed ? String(int(1000000, 9999999)) : null;
  let doorSeal = blSeal;
  if (sealed && (chosen.includes('seal-mismatch') || chosen.includes('seal-replaced'))) do doorSeal = String(int(1000000, 9999999)); while (doorSeal === blSeal);
  // An authorized replacement en route is entered on the BL: who required it, the new seal, when and why (DTR Part II, Ch 205 para H.3).
  const sealReplaced = sealed && chosen.includes('seal-replaced') ? {
    ...pick(SEAL_REPLACERS), number: doorSeal, date: `6${day - int(1, 3)}`, time: fmtTime(int(6 * 60, 20 * 60)),
  } : null;

  const arrival = int(7 * 60, 10 * 60 + 30);
  const docs = tpsTruck ? tpsDocs({ r, int, pick, chosen, carrier, day, trailer, blSeal, lines, load, shipper: tpsShipper, arrival }) : null;

  return {
    carrier, day, trailer, tps: tpsTruck, docs, arrival, problems: chosen, missing,
    seal: sealed ? { number: doorSeal, broken: chosen.includes('seal-broken') } : null,
    bl: {
      number: `${carrier.scac}${int(1000000, 9999999)}`, consignee, seal: blSeal, sealReplaced, lines,
      totalPieces: lines.reduce((s, l) => s + l.pieces, 0), totalWeight: lines.reduce((s, l) => s + l.weight, 0),
    },
    dueIns: wrongAddress ? [] : lines.map(l => l.tcn),
    pieces: shuffle(pieces),
  };
}

/* The papers that ride with a TPS truck: the REPSHIP sent ahead by the shipper, the DD 1907 custody record
   and, for AA&E, the DD 626 vehicle inspection done at origin. */
function tpsDocs({ int, pick, chosen, carrier, day, trailer, blSeal, lines, load, shipper, arrival }) {
  const pieces = lines.reduce((a, l) => a + l.pieces, 0);
  const weight = lines.reduce((a, l) => a + l.weight, 0);
  const drivers = [carrier.driver, pick(CO_DRIVERS)];
  const shipDate = `6${day - int(4, 6)}`;
  const tendered = fmtTime(int(6 * 60, 16 * 60));
  const custodyIssue = chosen.includes('custody') ? pick(['one-driver', 'pieces', 'trailer']) : null;
  let otherTrailer;
  do otherTrailer = String(int(40000, 59999)); while (otherTrailer === trailer);
  const dd1907 = {
    shipper, service: load.tpsText, tcn: lines[0].tcn, weight, seal: blSeal,
    pieces: custodyIssue === 'pieces' ? pieces + 1 : pieces,
    trailer: custodyIssue === 'trailer' ? otherTrailer : trailer,
    custody: (custodyIssue === 'one-driver' ? drivers.slice(0, 1) : drivers).map(name => ({ name, place: shipper, date: shipDate, time: tendered })),
    issue: custodyIssue,
  };
  const repship = {
    shipper, tcns: lines.map(l => l.tcn), pieces, weight, seal: blSeal, trailer, service: load.tpsText, carrier: carrier.name,
    shipped: shipDate, eta: `6${day} ${fmtTime(arrival - (arrival % 60))}`,
  };
  const deficient = chosen.includes('vehicle') ? pick(VEHICLE_ITEMS)[0] : null;
  const dd626 = load.aae ? { inspector: 'Origin inspector, ' + shipper, date: shipDate, deficient } : null;
  return { drivers, dd1907, repship, dd626 };
}

/* ---------- Expected answers ---------- */

export function expectedZone(p) {
  if (p.tps) return 'tps';
  if (p.hazmat) return 'hazmat';
  if (p.damage || !p.onBl || p.consignee !== HOME.dodaac) return 'osd';
  if (p.rdd === '999') return 'priority';
  return 'general';
}
export function expectedSeal(sc) {
  if (!sc.seal) return null;
  if (sc.seal.broken) return 'broken';
  if (sc.seal.number === sc.bl.seal) return 'intact';
  return sc.bl.sealReplaced && sc.bl.sealReplaced.number === sc.seal.number ? 'replaced' : 'mismatch';
}
/* A broken seal, or one that does not match the BL and is not explained by a replacement entry, is a sign of
   possible tampering: photograph the seal, inventory at once, note it on the receipt and report it. */
export const sealSuspect = sc => ['broken', 'mismatch'].includes(expectedSeal(sc));
/* Pieces actually received for each line of the BL: the answer to the immediate inventory. */
export const receivedByTcn = sc => Object.fromEntries(sc.bl.lines.map(l => [l.tcn, sc.pieces.filter(p => p.tcn === l.tcn).length]));
export function expectedNotes(sc) {
  const all = [...sc.pieces];
  const notes = sc.missing.map(id => ({ type: 'short', tcn: id.replace(/-\d+$/, '') }));
  for (const p of all) {
    if (p.consignee !== HOME.dodaac) notes.push({ type: 'misdirected', tcn: p.tcn });
    else if (!p.onBl) notes.push({ type: 'over', tcn: p.tcn });
    if (p.damage) notes.push({ type: 'damaged', tcn: p.tcn, detail: p.damage });
  }
  return notes;
}

/* ---------- State and actions ---------- */

export const expectedCustody = sc => (sc.docs ? sc.docs.dd1907.issue || 'ok' : null);
export const expectedVehicle = sc => Object.fromEntries(VEHICLE_ITEMS.map(([id]) => [id, sc.docs.dd626.deficient === id ? 'unsat' : 'sat']));

export const emptyReceipt = () => ({ arrived: '', departed: '', sealNumber: '', sealCondition: '', pieces: '', notes: [], remarks: '', printedName: '', signature: '', tdr: false });

export function newDockState({ random = Math.random, mode = 'guided', problems, features } = {}) {
  const scenario = newDockScenario({ random, problems, features });
  return {
    scenario, mode, clock: scenario.arrival,
    blCheckedAt: null, blDecision: null, sealCheckedAt: null, doorsOpenedAt: null, photos: {}, dock: {}, receipt: emptyReceipt(),
    driverSigned: false, notesAtSigning: null, inspection: null, inventory: null, dd626: null, dd1907: { review: null, signedBy: '', signedAt: null, originalToDriver: false }, repshipAt: null, certifier: null, refused: 0, releasedAt: null, warnings: [],
  };
}

const warn = (s, text) => (s.mode === 'guided' ? { ...s, warnings: [...s.warnings, text] } : s);
const tick = (s, min) => ({ ...s, clock: s.clock + min });

export const onTruck = s => s.scenario.pieces.filter(p => !s.dock[p.id]);
export const onDock = s => s.scenario.pieces.filter(p => s.dock[p.id]);
export const pieceById = (s, id) => s.scenario.pieces.find(p => p.id === id);

export const addressedHere = sc => sc.bl.consignee === HOME.dodaac;

/* First task: read the consignee on the bill of lading. 'ours' carries on; 'redirect' sends the driver to the
   installation the BL names, without opening the truck. */
export function verifyBl(s, decision) {
  if (s.blCheckedAt != null) return s;
  const ours = addressedHere(s.scenario);
  let n = tick({ ...s, blCheckedAt: s.clock, blDecision: decision }, 2);
  if (decision === 'ours' && !ours) n = warn(n, `Look again at the consignee block: this bill of lading is addressed to ${s.scenario.bl.consignee}, not ${HOME.dodaac}. Freight for another installation is not offloaded here.`);
  if (decision === 'redirect' && ours) n = warn(n, `This bill of lading is addressed to ${HOME.dodaac}, your installation. Accept it and carry on with the in-check (DTR Part II, Ch 209 para D.1.a).`);
  if (decision === 'redirect') n = release(n);
  return n;
}

export function checkSeal(s) {
  if (!s.scenario.seal || s.sealCheckedAt != null) return s;
  let n = tick({ ...s, sealCheckedAt: s.clock }, 2);
  if (s.doorsOpenedAt != null) n = warn(n, 'Check the seal before the doors are opened: once they are open, the seal is cut and can no longer be verified (DTR Part II, Figure 209-2).');
  return n;
}

export function openDoors(s) {
  if (s.doorsOpenedAt != null) return s;
  let n = tick({ ...s, doorsOpenedAt: s.clock }, 1);
  if (s.blCheckedAt == null) n = warn(n, 'The doors were opened before the bill of lading was checked. First make sure the freight is addressed to your installation, then open the truck.');
  if (s.scenario.seal && s.sealCheckedAt == null) n = warn(n, 'This is a TPS truck and the doors were opened before the seal was checked. Check seal integrity and write the seal number down before opening the trailer (DTR Part II, Figure 209-2).');
  else if (s.scenario.docs?.dd626 && !s.dd626) n = warn(n, 'This is AA&E under TPS: complete the destination portion of the DD 626 before the vehicle is unloaded (DTR Part II, Ch 204 para G.1.b).');
  else if (sealSuspect(s.scenario) && !s.photos.seal) n = warn(n, 'The seal was broken or did not match the BL, and the doors were opened without a photo of it. Photograph the seal while it is still on the doors: it is evidence for the TDR (DTR Part II, Table 210-4).');
  return n;
}

/* `id` is a piece id, or 'seal' for the seal on the trailer doors. */
export function photograph(s, id) {
  if (s.photos[id]) return s;
  const shot = id === 'seal' ? { beforeOpen: s.doorsOpenedAt == null } : { beforeOffload: !s.dock[id] };
  return tick({ ...s, photos: { ...s.photos, [id]: shot } }, 1);
}

/* DD 626 destination inspection, done before the vehicle is unloaded (DTR Part II, Ch 204 para G.1). */
export function inspectVehicle(s, marks) {
  if (!s.scenario.docs?.dd626 || s.dd626) return s;
  let n = tick({ ...s, dd626: { marks: { ...marks }, at: s.clock, held: false } }, 6);
  if (s.doorsOpenedAt != null) n = warn(n, 'The DD 626 destination inspection comes before the vehicle is unloaded (DTR Part II, Ch 204 para G.1.b).');
  return n;
}
/* A deficient vehicle is still unloaded, but does not go back on the highway until the carrier fixes it. */
export function holdVehicle(s) {
  if (!s.dd626) return s;
  return { ...s, dd626: { ...s.dd626, held: true } };
}
export function reviewCustody(s, finding) {
  if (s.dd1907.review) return s;
  let n = tick({ ...s, dd1907: { ...s.dd1907, review: finding } }, 2);
  const want = expectedCustody(s.scenario);
  if (finding !== want) n = warn(n, want === 'ok'
    ? 'Look again: the DD 1907 matches the BL, the REPSHIP and the trailer at the door, and both drivers signed.'
    : `Look again at the DD 1907: ${CUSTODY_FINDINGS[want].toLowerCase()}. Report a custody discrepancy under Chapter 210 (DTR Part II, Ch 205 para O.6.c).`);
  return n;
}
export function signCustody(s, name) {
  if (s.dd1907.signedAt != null || !String(name).trim()) return s;
  return { ...s, dd1907: { ...s.dd1907, signedBy: String(name).trim(), signedAt: s.clock } };
}
export function giveOriginal1907(s) {
  let n = { ...s, dd1907: { ...s.dd1907, originalToDriver: true } };
  if (s.dd1907.signedAt == null) n = warn(n, 'Sign for custody on the DD 1907 first, then give the driver the original and keep a copy (DTR Part II, Ch 205 para O.6.d).');
  return n;
}
export function confirmRepship(s) {
  if (s.repshipAt != null) return s;
  return tick({ ...s, repshipAt: s.clock }, 2);
}
export function certify4388(s, id) {
  let n = { ...s, certifier: id };
  const c = CERTIFIERS.find(x => x.id === id);
  if (c && !c.ok) n = warn(n, id === 'self'
    ? 'The person who does the work cannot certify it. Have someone else certify the DAF Form 4388 (DAFI 24-602V2 para 4.9.3).'
    : 'The DAF Form 4388 certifier must have a primary AFSC of 2T051, or be a supervisor or technical specialist (DAFI 24-602V2 para 4.9.3).');
  return n;
}

/* The immediate inventory after a broken or mismatched seal: pieces counted for each TCN on the BL (DTR Part II, Ch 205 para H.7). */
export function recordInventory(s, counts) {
  if (s.doorsOpenedAt == null || s.inventory) return s;
  const clean = Object.fromEntries(s.scenario.bl.lines.map(l => [l.tcn, String(counts[l.tcn] ?? '').trim()]));
  let n = tick({ ...s, inventory: { at: s.clock, counts: clean } }, 10);
  if (onTruck(s).length) n = warn(n, 'Some pieces are still on the truck. Offload everything before you count, or the inventory will come up short.');
  return n;
}

export function offload(s, id) {
  if (s.doorsOpenedAt == null || s.dock[id]) return s;
  const p = pieceById(s, id);
  let n = tick({ ...s, dock: { ...s.dock, [id]: { zone: null, condition: null } } }, 3);
  if (p.damage && !s.photos[id]) n = warn(n, `That piece is damaged (${DAMAGE[p.damage].toLowerCase()}) and came off without a photo. Photograph damage before offloading (DAFI 24-602V2 para 3.2.2.1).`);
  return n;
}

export function setCondition(s, id, condition) {
  if (!s.dock[id]) return s;
  return { ...s, dock: { ...s.dock, [id]: { ...s.dock[id], condition } } };
}

export function place(s, id, zone) {
  if (!s.dock[id]) return s;
  const p = pieceById(s, id);
  let n = { ...s, dock: { ...s.dock, [id]: { ...s.dock[id], zone } } };
  const want = expectedZone(p);
  if (zone !== want) n = warn(n, `${p.desc} (${p.tcn}) belongs in ${zoneLabel(want)}, not ${zoneLabel(zone)}. ${ZONE_WHY[want]}`);
  return n;
}
export const ZONE_WHY = {
  tps: 'It moves under a protective service (see the BL and the DD 1387-2), so it is secured first and handled only by authorized people (DAFI 24-602V2 paras 3.1.1 and 4.9).',
  hazmat: 'Cargo is segregated by hazard class (DAFI 24-602V2 para 3.2.2.4). Leaking hazmat is kept with the hazmat, away from other freight.',
  priority: '999/MICAP/NMCS freight is segregated and receipted ahead of everything else (DAFI 24-602V2 paras 3.1.1 and 3.3.4).',
  osd: 'Damaged, overage and misdirected freight is set apart from the rest until the discrepancy is resolved (DTR Part II, Ch 209 para D.1.d).',
  general: 'It has no special handling, so it is segregated by transportation priority with the general freight (DAFI 24-602V2 para 3.2.2.4).',
};

export function editReceipt(s, field, value) {
  return { ...s, receipt: { ...s.receipt, [field]: value } };
}
export function addNote(s, note) {
  return { ...s, receipt: { ...s.receipt, notes: [...s.receipt.notes, note] } };
}
export function removeNote(s, i) {
  return { ...s, receipt: { ...s.receipt, notes: s.receipt.notes.filter((_, j) => j !== i) } };
}

export function driverSign(s) {
  let n = { ...s, driverSigned: true, notesAtSigning: JSON.stringify(s.receipt.notes) };
  if (!s.receipt.printedName.trim() || !s.receipt.signature.trim()) n = warn(n, 'Sign the receipt yourself first: legible printed name and signature, then have the driver acknowledge your notes (DAFI 24-602V2 paras 3.2.2.3.1 and 3.2.2.3.2).');
  return n;
}

export function requestInspection(s, contact) {
  return { ...s, inspection: { contact: contact.trim(), at: s.clock } };
}

export function refuse(s) {
  if (!addressedHere(s.scenario)) return warn({ ...s, refused: s.refused + 1 }, `This freight is not addressed to ${HOME.dodaac}, so it is not yours to accept or refuse. On the bill of lading, choose to send the driver to the consignee it names.`);
  return warn({ ...s, refused: s.refused + 1 }, 'Never refuse DoD freight. Accept the load, put questionable freight in a designated area and annotate the delivery receipt (DTR Part II, Ch 209 para D.1.a and D.1.n).');
}

export function release(s) {
  if (s.releasedAt != null) return s;
  return { ...s, releasedAt: s.clock + 5, clock: s.clock + 5 };
}

export function dismissWarning(s, i) {
  return { ...s, warnings: s.warnings.filter((_, j) => j !== i) };
}

/* Where the trainee is: the next thing to do. */
export function phase(s) {
  if (s.releasedAt != null) return 'done';
  if (s.blCheckedAt == null && s.doorsOpenedAt == null) return 'bl';
  if (s.doorsOpenedAt == null) return s.scenario.seal && s.sealCheckedAt == null ? 'seal' : s.scenario.docs?.dd626 && !s.dd626 ? 'vehicle' : 'open';
  if (onTruck(s).length || onDock(s).some(p => !s.dock[p.id].zone || !s.dock[p.id].condition)) return 'offload';
  return 'paperwork';
}
export const phasesFor = s => PHASES.filter(([id]) => (id !== 'seal' || s.scenario.seal) && (id !== 'vehicle' || s.scenario.docs?.dd626));
export const PHASES = [
  ['bl', 'Check the bill of lading'], ['seal', 'Check the seal'], ['vehicle', 'Inspect the vehicle (DD 626)'], ['open', 'Open the doors'], ['offload', 'Offload, tally and segregate'],
  ['paperwork', 'Annotate the receipt'], ['done', 'Release the truck'],
];

export function hint(s) {
  const p = phase(s), sc = s.scenario;
  if (p === 'bl') return `The driver has handed you the bill of lading. Before anything else, check the consignee on it: is this freight addressed to your installation, ${HOME.dodaac} ${HOME.unit}, ${HOME.place}? If it is, write the arrival time on the receipt and carry on. If it is addressed somewhere else, do not open the truck: send the driver to the consignee on the BL.`;
  if (p === 'seal') return 'This truck carries TPS freight, so it is sealed. Select the seal on the trailer doors and check it against the seal number on the BL before anything else. If the numbers differ, look on the BL for a replacement entry: a seal replaced en route is written there with who required it, the new number, when and why.';
  if (p === 'vehicle') return 'This is AA&E under TPS, so the vehicle gets a DD Form 626 inspection before anything is unloaded. Select the truck to look it over, then mark each item on the DD 626 tab. A deficient vehicle is still unloaded, but it does not go back on the highway until the carrier fixes it.';
  if (p === 'open') return sc.seal
    ? 'Write the seal number on the door and its condition on the receipt. If the seal is broken, or does not match the BL and no replacement is entered on it, treat it as possible tampering: photograph the seal before you open the doors. Then open up and look over the load before anything comes off.'
    : 'The freight is addressed to you. Write the arrival time on the receipt if you have not, then open the doors and look over the load before anything comes off: photograph any damage while it is still on the truck.';
  if (p === 'offload') {
    const damaged = onTruck(s).find(x => x.damage && !s.photos[x.id]);
    if (damaged) return 'One of the pieces still on the truck is damaged. Select it and take a photo before you offload it.';
    return 'Offload one piece at a time. For each one, read the label (TCN, piece count, consignee), mark its condition on the tally and put it in the right area: TPS first, then hazmat, damaged or not-ours freight in OS&D hold, 999 in priority, the rest in general.';
  }
  if (p === 'paperwork') return `${sc.docs ? 'TPS papers: compare the DD 1907 to the BL, the REPSHIP and the trailer, sign for custody and give the driver the original; confirm receipt to the shipper through the REPSHIP process; have the DAF Form 4388 certified by someone else. ' : ''}${sc.seal ? 'If the seal was broken or did not match, record an immediate inventory on the tally sheet, add a "Seal problem" exception and flag the seal discrepancy for reporting. ' : ''}Compare the tally to the BL (${sc.bl.totalPieces} pieces listed). On the delivery receipt write the pieces received and every overage, shortage or damage with its TCN, sign and print your name, then have the driver sign. If anything is damaged, ask the carrier for an inspection before the truck leaves. Never write "subject to count and inspection".`;
  return '';
}

/* ---------- Grading ---------- */

const ALT_NAMES = { FB5004: '354 LRS, Eielson AFB' };
const dodaacName = d => ALT_NAMES[d] || d;
const near = (typed, actual, tol) => { const t = parseTime(typed); return t != null && Math.abs(t - actual) <= tol; };
// A misdirected piece is also an overage, so either note covers it.
const sameNote = (a, b) => (a.type === b.type || (b.type === 'misdirected' && a.type === 'over')) && a.tcn.trim().toUpperCase() === b.tcn && (b.type !== 'damaged' || !b.detail || a.detail === b.detail);

export function gradeDock(s) {
  const sc = s.scenario, r = s.receipt, checks = [];
  const add = (id, label, ok, detail, cite) => checks.push({ id, label, ok: !!ok, detail, cite });
  const fig = 'DTR Part II, Figure 209-2';
  const blCheck = ok => add('blFirst', 'Bill of lading checked before the truck was opened', ok,
    s.blCheckedAt == null ? 'The bill of lading was never checked.' : s.doorsOpenedAt != null && s.doorsOpenedAt < s.blCheckedAt ? 'The doors were opened before the BL was checked.' : 'Checked first.',
    'DAFI 24-602V2 para A9.2.1.1; DTR Part II, Figure 209-2');

  // A BL addressed to another installation: the right answer is to leave the truck closed and redirect the driver.
  if (!addressedHere(sc)) {
    blCheck(s.blCheckedAt != null && (s.doorsOpenedAt == null || s.blCheckedAt <= s.doorsOpenedAt));
    add('redirect', 'Sent the driver to the consignee on the BL', s.blDecision === 'redirect',
      s.blDecision === 'redirect' ? `Right: the BL is consigned to ${sc.bl.consignee} (${dodaacName(sc.bl.consignee)}), not ${HOME.dodaac}.` : `The BL is consigned to ${sc.bl.consignee}, not your installation, but the truck was treated as yours.`,
      'DTR Part II, Ch 209 para D.1.e; Figure 209-2');
    add('closed', 'Truck left closed and nothing offloaded', s.doorsOpenedAt == null && !Object.keys(s.dock).length,
      s.doorsOpenedAt == null ? 'The doors stayed closed.' : `The doors were opened${Object.keys(s.dock).length ? ` and ${Object.keys(s.dock).length} pieces offloaded` : ''}: none of this freight is yours to in-check.`,
      'DAFI 24-602V2 para 3.2.1');
    const passed = checks.filter(c => c.ok).length;
    return { checks, passed, total: checks.length, pct: Math.round((passed / checks.length) * 100) };
  }

  blCheck(s.blCheckedAt != null && s.blDecision === 'ours' && (s.doorsOpenedAt == null || s.blCheckedAt <= s.doorsOpenedAt));

  add('refuse', 'Accepted the freight (never refused it)', s.refused === 0 && s.blDecision !== 'redirect',
    s.blDecision === 'redirect' ? 'The freight was addressed to your installation, but the driver was sent away.' : s.refused ? 'You tried to refuse delivery. DoD freight is always accepted, then annotated.' : 'Accepted.', 'DTR Part II, Ch 209 para D.1.a');
  add('arrived', 'Arrival time on the receipt', near(r.arrived, sc.arrival, 5),
    `Truck arrived at ${fmtTime(sc.arrival)}; you wrote ${r.arrived || 'nothing'}.`, fig);
  if (sc.seal) {
  add('sealFirst', 'Seal checked before the doors were opened', s.sealCheckedAt != null && (s.doorsOpenedAt == null || s.sealCheckedAt <= s.doorsOpenedAt),
    s.sealCheckedAt == null ? 'The seal was never checked.' : s.sealCheckedAt <= s.doorsOpenedAt ? 'Checked first.' : 'Checked after the doors were opened.', fig);
  add('sealNumber', 'Seal number on the receipt', r.sealNumber.trim() === sc.seal.number,
    `Seal on the door: ${sc.seal.number}; you wrote ${r.sealNumber || 'nothing'}.`, 'DTR Part II, Ch 209 para D.1.e');
  const sealWant = expectedSeal(sc);
  add('sealCondition', 'Seal condition on the receipt', r.sealCondition === sealWant,
    `The seal was: ${SEAL_CONDITIONS[sealWant].toLowerCase()}${sealWant === 'mismatch' ? ` (BL shows ${sc.bl.seal}, with no replacement entered)` : sealWant === 'replaced' ? ` (${sc.bl.sealReplaced.reason.toLowerCase()})` : ''}.`,
    sealWant === 'replaced' ? 'DTR Part II, Ch 205 para H.3; Figure 209-2' : fig);
  if (sealSuspect(sc)) {
    const shot = s.photos.seal;
    add('sealPhoto', 'Seal photographed before the doors were opened', shot && shot.beforeOpen,
      !shot ? 'No photo of the seal. It is evidence for the TDR.' : shot.beforeOpen ? 'Photographed on the doors.' : 'Photographed only after the doors were opened.',
      'DTR Part II, Table 210-4');
    const actual = receivedByTcn(sc);
    const off = s.inventory ? sc.bl.lines.filter(l => s.inventory.counts[l.tcn] !== String(actual[l.tcn])) : [];
    add('inventory', 'Immediate inventory before the truck left', s.inventory && !off.length,
      !s.inventory ? 'No inventory was recorded. Signs of tampering call for an immediate inventory to find the extent of any loss.'
        : off.length ? `Counted wrong: ${off.map(l => `${l.tcn} counted ${s.inventory.counts[l.tcn] || 'blank'}, received ${actual[l.tcn]}`).join('; ')}.`
          : `Recorded at ${fmtTime(s.inventory.at)}; every line counted right.`,
      'DTR Part II, Ch 205 para H.7; DAFI 24-602V2 para 4.9.4');
    add('sealNote', 'Seal problem written as an exception on the receipt', r.notes.some(n => n.type === 'seal'),
      r.notes.some(n => n.type === 'seal') ? 'Annotated.' : 'The seal problem is not among the exceptions on the receipt.', 'DTR Part II, Ch 209 para D.1.f');
  }
  const why = 'A broken, missing or improper seal is a carrier discrepancy that is reported even when nothing is lost: with a loss it goes on the TDR, without one through the GFM Carrier Performance Module.';
  add('tdr', sealSuspect(sc) ? 'Seal discrepancy flagged for reporting' : 'No seal discrepancy reported', !!r.tdr === sealSuspect(sc),
    sealSuspect(sc)
      ? `${r.tdr ? 'Flagged.' : 'Not flagged.'} ${why}`
      : (r.tdr ? `Flagged, but the seal was ${sealWant === 'replaced' ? 'an authorized replacement entered on the BL' : 'intact and matched the BL'}: there is no seal discrepancy to report.` : 'Right: the seal was in order.'),
    'DTR Part II, Ch 210 paras B.2.d and K');
  }

  if (sc.docs) {
    const d = sc.docs;
    if (d.dd626) {
      const want = expectedVehicle(sc);
      add('vehicleFirst', 'DD 626 destination inspection before unloading', s.dd626 && (s.doorsOpenedAt == null || s.dd626.at <= s.doorsOpenedAt),
        !s.dd626 ? 'The vehicle was never inspected.' : s.doorsOpenedAt != null && s.dd626.at > s.doorsOpenedAt ? 'Inspected after the doors were opened.' : 'Inspected first.', 'DTR Part II, Ch 204 para G.1.b');
      const wrong = s.dd626 ? VEHICLE_ITEMS.filter(([id]) => s.dd626.marks[id] !== want[id]) : VEHICLE_ITEMS;
      add('vehicleMarks', 'Each DD 626 item marked right', s.dd626 && !wrong.length,
        !s.dd626 ? 'Nothing recorded.' : wrong.length ? `Wrong: ${wrong.map(([id, label, , bad]) => `${label} (${want[id] === 'unsat' ? bad.toLowerCase().replace(/\.$/, '') : 'it was satisfactory'})`).join('; ')}.` : 'All marked right.',
        'DTR Part II, Ch 204 para G.1.c-d');
      if (d.dd626.deficient) add('vehicleHold', 'Deficient vehicle kept off the highway', s.dd626 && s.dd626.held,
        s.dd626 && s.dd626.held ? 'The carrier was told the vehicle does not go back on the highway until it is fixed.' : 'The vehicle had a deficiency, but the carrier was not told to keep it off the highway.',
        'DTR Part II, Ch 204 para G.1.b');
    }
    const custody = expectedCustody(sc);
    add('custodyReview', 'DD 1907 compared to the BL, REPSHIP and truck', s.dd1907.review === custody,
      !s.dd1907.review ? 'The DD 1907 was never reviewed.' : s.dd1907.review === custody ? `Right: ${CUSTODY_FINDINGS[custody].toLowerCase()}.` : `It was: ${CUSTODY_FINDINGS[custody].toLowerCase()}. You said: ${CUSTODY_FINDINGS[s.dd1907.review].toLowerCase()}.`,
      'DTR Part II, Ch 205 para O.6.c');
    add('custodySigned', 'Signed the DD 1907 for custody', s.dd1907.signedAt != null, s.dd1907.signedAt != null ? `Signed by ${s.dd1907.signedBy} at ${fmtTime(s.dd1907.signedAt)}.` : 'Not signed.', 'DTR Part II, Ch 205 para O.6.d; Figure 205-2');
    add('custodyOriginal', 'Original DD 1907 given to the delivering carrier', s.dd1907.originalToDriver, s.dd1907.originalToDriver ? 'Given to the driver; a copy kept with the BL.' : 'The driver left without the original.', 'DTR Part II, Ch 205 para O.6.d');
    add('repship', 'Receipt confirmed to the shipper (REPSHIP process)', s.repshipAt != null, s.repshipAt != null ? `Confirmed at ${fmtTime(s.repshipAt)}.` : 'The shipping TO was never told the shipment arrived.', 'DTR Part II, Ch 205 para L.4; DAFI 24-602V2 para 4.5');
    const c = CERTIFIERS.find(x => x.id === s.certifier);
    add('daf4388', 'DAF Form 4388 certified by a qualified second person', c && c.ok,
      !c ? 'The worksheet was not certified.' : c.ok ? `Certified by ${c.label}.` : c.id === 'self' ? 'You certified your own work.' : `${c.label} cannot certify it.`, 'DAFI 24-602V2 para 4.9.3 (DAFGM 2025-01)');
  }

  const damaged = sc.pieces.filter(p => p.damage);
  if (damaged.length) {
    const missed = damaged.filter(p => !(s.photos[p.id] && s.photos[p.id].beforeOffload));
    add('photos', 'Damage photographed before offloading', !missed.length,
      missed.length ? `Not photographed on the truck: ${missed.map(p => p.tcn).join(', ')}.` : 'Photographed before it came off.', 'DAFI 24-602V2 paras 3.2.2.1 and A9.2.1.1');
  }

  const left = onTruck(s);
  add('offloaded', 'Every piece offloaded', !left.length, left.length ? `${left.length} still on the truck.` : 'All offloaded.', 'DAFI 24-602V2 para A9.2.1.1');
  const wrongCond = sc.pieces.filter(p => s.dock[p.id] && s.dock[p.id].condition !== (p.damage ? 'damaged' : 'good'));
  add('condition', 'Condition marked on the tally for each piece', !wrongCond.length && !left.length,
    wrongCond.length ? `Wrong or missing condition: ${wrongCond.map(p => `${p.tcn} piece ${p.piece}`).join('; ')}.` : 'Every piece marked correctly.', 'DTR Part II, Ch 209 para D.1.e');
  const wrongZone = sc.pieces.filter(p => s.dock[p.id] && s.dock[p.id].zone !== expectedZone(p));
  add('zones', 'Freight segregated into the right areas', !wrongZone.length && !left.length,
    wrongZone.length ? wrongZone.map(p => `${p.desc} (${p.tcn}): ${zoneLabel(s.dock[p.id].zone) || 'not placed'}, should be ${zoneLabel(expectedZone(p))}`).join('; ') + '.' : 'All in the right areas.',
    'DAFI 24-602V2 para 3.2.2.4; DTR Part II, Ch 209 para D.1.d');

  add('pieces', 'Pieces received on the receipt', String(r.pieces).trim() === String(sc.pieces.length),
    `${sc.pieces.length} pieces came off the truck (BL lists ${sc.bl.totalPieces}); you wrote ${r.pieces || 'nothing'}.`, 'DAFI 24-602V2 para 3.2.2.3');
  const want = expectedNotes(sc);
  const missedNotes = want.filter(w => !r.notes.some(n => sameNote(n, w)));
  const extraNotes = r.notes.filter(n => (n.type === 'seal' ? !sealSuspect(sc) : !want.some(w => sameNote(n, w))));
  add('notes', 'Every overage, shortage and damage annotated with its TCN', !missedNotes.length,
    missedNotes.length ? `Missing: ${missedNotes.map(n => `${NOTE_TYPES[n.type]} ${n.tcn}${n.detail ? ` (${DAMAGE[n.detail].toLowerCase()})` : ''}`).join('; ')}.` : want.length ? 'All annotated.' : 'Nothing to annotate: the load matched the BL.',
    'DAFI 24-602V2 para 3.2.2.3.1; DTR Part II, Ch 209 para D.1.f');
  add('falseNotes', 'No exceptions that did not happen', !extraNotes.length,
    extraNotes.length ? `Not supported by the load: ${extraNotes.map(n => `${NOTE_TYPES[n.type] || n.type} ${n.tcn}`).join('; ')}.` : 'None.', 'DAFI 24-602V2 para 3.2.2.3.1');
  add('subjectTo', 'No "subject to count and inspection"', !/subject\s+to\s+(count|inspection)/i.test(r.remarks),
    /subject\s+to/i.test(r.remarks) ? 'The remarks say "subject to count and inspection". The DTR does not allow it: count and inspect while the driver is there.' : 'Not used.', 'DTR Part II, Ch 209 para D.1.f(4)');
  add('signed', 'Your printed name and signature', r.printedName.trim() && r.signature.trim(), r.printedName.trim() && r.signature.trim() ? 'Signed.' : 'Printed name or signature missing.', 'DAFI 24-602V2 para 3.2.2.3.1');
  add('driver', 'Driver acknowledged the notes', s.driverSigned && s.notesAtSigning === JSON.stringify(r.notes),
    !s.driverSigned ? 'The driver never signed.' : s.notesAtSigning !== JSON.stringify(r.notes) ? 'Notes were changed after the driver signed, so the driver never acknowledged them.' : 'Signed after your notes.',
    'DAFI 24-602V2 para 3.2.2.3.2; DTR Part II, Ch 209 para D.1.f(3)');
  if (damaged.length) add('inspection', 'Carrier inspection requested for the damage', s.inspection && s.inspection.contact,
    s.inspection ? `Requested from ${s.inspection.contact || '(no name recorded)'} at ${fmtTime(s.inspection.at)}. The carrier has up to 7 calendar days to inspect.` : 'No inspection requested.', 'DTR Part II, Ch 209 paras D.1.h-i; Figure 209-2');
  add('departed', 'Departure time on the receipt', s.releasedAt != null && near(r.departed, s.releasedAt, 15),
    s.releasedAt == null ? 'The truck has not left.' : `Truck left at ${fmtTime(s.releasedAt)}; you wrote ${r.departed || 'nothing'}.`, fig);

  const passed = checks.filter(c => c.ok).length;
  return { checks, passed, total: checks.length, pct: Math.round((passed / checks.length) * 100) };
}
