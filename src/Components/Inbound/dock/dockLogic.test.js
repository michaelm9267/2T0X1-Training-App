import {
  HOME, MISDIRECTED_TO, addNote, checkSeal, driverSign, editReceipt, expectedNotes, expectedSeal, expectedZone, fmtTime, gradeDock,
  newDockScenario, newDockState, offload, onTruck, openDoors, parseTime, phase, photograph, place, refuse, release, requestInspection,
  CERTIFIERS, certify4388, confirmRepship, expectedCustody, expectedVehicle, giveOriginal1907, holdVehicle, inspectVehicle, reviewCustody, signCustody, TPS_LOADS,
  receivedByTcn, recordInventory, sealSuspect, seeded, setCondition, verifyBl, WRONG_ADDRESS,
} from './dockLogic';

const calm = { priority: false, hazmat: false, tps: false };
const tps = { ...calm, tps: true };

/* Works a truck the right way: the reference answer for the grader. */
function workPerfectly(s) {
  const sc = s.scenario;
  s = verifyBl(s, 'ours');
  s = editReceipt(s, 'arrived', fmtTime(sc.arrival));
  if (sc.seal) {
    s = checkSeal(s);
    s = editReceipt(s, 'sealNumber', sc.seal.number);
    s = editReceipt(s, 'sealCondition', expectedSeal(sc));
    if (sealSuspect(sc)) s = photograph(s, 'seal');
  }
  if (sc.docs?.dd626) {
    s = inspectVehicle(s, expectedVehicle(sc));
    if (sc.docs.dd626.deficient) s = holdVehicle(s);
  }
  s = openDoors(s);
  for (const p of sc.pieces) {
    if (p.damage) s = photograph(s, p.id);
    s = offload(s, p.id);
    s = setCondition(s, p.id, p.damage ? 'damaged' : 'good');
    s = place(s, p.id, expectedZone(p));
  }
  s = editReceipt(s, 'pieces', String(sc.pieces.length));
  for (const n of expectedNotes(sc)) s = addNote(s, n);
  if (sealSuspect(sc)) {
    s = recordInventory(s, receivedByTcn(sc));
    s = addNote(s, { type: 'seal', tcn: sc.seal.number });
    s = editReceipt(s, 'tdr', true);
  }
  s = editReceipt(s, 'printedName', 'SSGT DOE');
  s = editReceipt(s, 'signature', 'J Doe');
  s = editReceipt(s, 'departed', fmtTime(s.clock + 5));
  s = driverSign(s);
  if (sc.pieces.some(p => p.damage)) s = requestInspection(s, 'Terminal manager');
  if (sc.docs) {
    s = reviewCustody(s, expectedCustody(sc));
    s = signCustody(s, 'SSGT DOE');
    s = giveOriginal1907(s);
    s = confirmRepship(s);
    s = certify4388(s, 'ssgt');
  }
  return release(s);
}

describe('scenario', () => {
  test('is repeatable from a seed and matches the BL when there are no problems', () => {
    const a = newDockScenario({ random: seeded(7), problems: [] });
    expect(newDockScenario({ random: seeded(7), problems: [] })).toEqual(a);
    expect(a.pieces).toHaveLength(a.bl.totalPieces);
    expect(a.pieces.every(p => p.consignee === HOME.dodaac && p.onBl && /^FB50006\d{3}\d{4}XXX$/.test(p.tcn))).toBe(true);
  });

  test('only TPS trucks are sealed, and a seal problem brings TPS freight', () => {
    const plain = newDockScenario({ random: seeded(7), problems: [], features: calm });
    expect(plain.seal).toBeNull();
    expect(plain.bl.seal).toBeNull();
    const guarded = newDockScenario({ random: seeded(7), problems: [], features: tps });
    expect(guarded.seal.number).toBe(guarded.bl.seal);
    expect(expectedSeal(guarded)).toBe('intact');
    const broken = newDockScenario({ random: seeded(7), problems: ['seal-broken'], features: calm });
    expect(broken.pieces.some(p => p.tps)).toBe(true);
    expect(expectedSeal(broken)).toBe('broken');
  });

  test('TPS freight rides alone: a TPS truck carries only TPS, an LTL truck never does', () => {
    const guarded = newDockScenario({ random: seeded(7), problems: [], features: { priority: true, hazmat: true, tps: true } });
    expect(guarded.tps).toBe(true);
    expect(guarded.pieces.every(p => p.tps)).toBe(true);
    for (let i = 1; i <= 200; i++) {
      const sc = newDockScenario({ random: seeded(i) });
      expect(sc.pieces.filter(p => p.onBl).every(p => !!p.tps === sc.tps)).toBe(true);
      expect(!!sc.seal).toBe(sc.tps);
      expect(sc.tps && sc.problems.some(p => p === 'over' || p === 'misdirected')).toBe(false);
    }
  });

  test('each problem shows up in the load', () => {
    const sc = newDockScenario({ random: seeded(3), problems: ['short', 'over', 'misdirected', 'damage'], features: calm });
    expect(sc.pieces).toHaveLength(sc.bl.totalPieces + 1);   // one short, two extra
    expect(sc.missing).toHaveLength(1);
    expect(sc.pieces.filter(p => !p.onBl)).toHaveLength(2);
    expect(sc.pieces.some(p => p.consignee === MISDIRECTED_TO)).toBe(true);
    expect(sc.pieces.every(p => p.tcn.startsWith(p.consignee))).toBe(true);
    expect(sc.dueIns.every(t => t.startsWith(HOME.dodaac))).toBe(true);
    expect(sc.pieces.filter(p => p.damage)).toHaveLength(1);
    expect(expectedSeal(sc)).toBeNull();
    expect(expectedNotes(sc).map(n => n.type).sort()).toEqual(['damaged', 'misdirected', 'over', 'short']);
  });

  test('a TPS truck can come short, damaged or with a bad seal, but not with stray LTL boxes', () => {
    const sc = newDockScenario({ random: seeded(3), problems: ['short', 'over', 'misdirected', 'damage', 'seal-mismatch'], features: calm });
    expect(sc.tps).toBe(true);
    expect(sc.problems).toEqual(['short', 'damage', 'seal-mismatch']);
    expect(sc.pieces).toHaveLength(sc.bl.totalPieces - 1);
    expect(sc.pieces.every(p => p.tps && p.onBl)).toBe(true);
    expect(sc.pieces.filter(p => p.damage)).toHaveLength(1);
    expect(expectedSeal(sc)).toBe('mismatch');
  });

  test('special freight goes to its own area', () => {
    const ltl = newDockScenario({ random: seeded(11), problems: [], features: { priority: true, hazmat: true, tps: false } });
    const zones = ltl.pieces.map(expectedZone);
    expect(zones).toContain('hazmat');
    expect(zones).toContain('priority');
    expect(zones).not.toContain('tps');
    const guarded = newDockScenario({ random: seeded(11), problems: [], features: tps });
    expect(new Set(guarded.pieces.map(expectedZone))).toEqual(new Set(['tps']));
  });

  test('times read and print as HHMM', () => {
    expect(fmtTime(8 * 60 + 5)).toBe('0805');
    expect(parseTime('0805')).toBe(485);
    expect(parseTime('2460')).toBeNull();
  });
});

describe('TPS papers', () => {
  test('every TPS truck brings a REPSHIP and a DD 1907; only AA&E brings a DD 626', () => {
    const aae = newDockScenario({ random: seeded(4), problems: [], features: { ...tps, aae: true } });
    expect(aae.docs.dd626).not.toBeNull();
    expect(aae.pieces.every(p => p.desc === TPS_LOADS.aae.desc)).toBe(true);
    expect(aae.docs.dd1907.custody).toHaveLength(2);
    expect(aae.docs.dd1907).toMatchObject({ pieces: aae.bl.totalPieces, trailer: aae.trailer, seal: aae.bl.seal });
    expect(aae.docs.repship.tcns).toEqual(aae.bl.lines.map(l => l.tcn));
    const cls = newDockScenario({ random: seeded(4), problems: [], features: { ...tps, aae: false } });
    expect(cls.docs.dd626).toBeNull();
    expect(cls.docs.dd1907.service).toMatch(/DDP/);
    expect(newDockScenario({ random: seeded(4), problems: [], features: calm }).docs).toBeNull();
  });

  test('a custody discrepancy shows on the DD 1907 and has to be found', () => {
    const seen = new Set();
    for (let i = 1; i <= 30; i++) {
      const sc = newDockScenario({ random: seeded(i), problems: ['custody'], features: tps });
      const f = sc.docs.dd1907, issue = expectedCustody(sc);
      seen.add(issue);
      expect([f.custody.length === 1, f.pieces !== sc.bl.totalPieces, f.trailer !== sc.trailer].filter(Boolean)).toHaveLength(1);
      expect({ 'one-driver': f.custody.length === 1, pieces: f.pieces !== sc.bl.totalPieces, trailer: f.trailer !== sc.trailer }[issue]).toBe(true);
    }
    expect(seen).toEqual(new Set(['one-driver', 'pieces', 'trailer']));
  });

  test('the grader catches TPS paperwork mistakes', () => {
    let s = newDockState({ random: seeded(3), problems: ['vehicle', 'custody'], features: tps });
    const sc = s.scenario;
    expect(sc.docs.dd626.deficient).toBeTruthy();
    s = verifyBl(s, 'ours');
    s = checkSeal(s);
    s = openDoors(s);
    s = inspectVehicle(s, Object.fromEntries(Object.keys(expectedVehicle(sc)).map(k => [k, 'sat'])));
    expect(s.warnings.some(w => /before the vehicle is unloaded/.test(w))).toBe(true);
    s = reviewCustody(s, 'ok');
    expect(s.warnings.some(w => /Look again at the DD 1907/.test(w))).toBe(true);
    s = giveOriginal1907(s);
    s = certify4388(s, 'self');
    s = release(s);
    const failed = gradeDock(s).checks.filter(c => !c.ok).map(c => c.id);
    expect(failed).toEqual(expect.arrayContaining(['vehicleFirst', 'vehicleMarks', 'vehicleHold', 'custodyReview', 'custodySigned', 'repship', 'daf4388']));
    expect(CERTIFIERS.filter(c => c.ok).map(c => c.id)).toEqual(['ssgt', 'tsgt']);
  });

  test('a classified load skips the DD 626 step', () => {
    const s = verifyBl(checkSeal(newDockState({ random: seeded(4), problems: [], features: { ...tps, aae: false } })), 'ours');
    expect(phase(s)).toBe('open');
    const a = checkSeal(verifyBl(newDockState({ random: seeded(4), problems: [], features: { ...tps, aae: true } }), 'ours'));
    expect(phase(a)).toBe('vehicle');
  });
});

describe('seal problems', () => {
  test('a replacement seal entered on the BL explains a different number; nothing to report', () => {
    const sc = newDockScenario({ random: seeded(8), problems: ['seal-replaced'], features: tps });
    expect(sc.seal.number).not.toBe(sc.bl.seal);
    expect(sc.bl.sealReplaced.number).toBe(sc.seal.number);
    expect(sc.bl.sealReplaced.by && sc.bl.sealReplaced.reason && sc.bl.sealReplaced.time).toBeTruthy();
    expect(expectedSeal(sc)).toBe('replaced');
    expect(sealSuspect(sc)).toBe(false);
    let s = workPerfectly(newDockState({ random: seeded(8), problems: ['seal-replaced'], features: tps }));
    expect(gradeDock(s).checks.map(c => c.id)).not.toContain('inventory');
    s = { ...s, receipt: { ...s.receipt, tdr: true, notes: [...s.receipt.notes, { type: 'seal', tcn: '' }] } };
    const failed = gradeDock(s).checks.filter(c => !c.ok).map(c => c.id);
    expect(failed).toEqual(expect.arrayContaining(['tdr', 'falseNotes']));
  });

  test('an unexplained mismatch needs a seal photo, an immediate inventory, an exception and a report', () => {
    let s = newDockState({ random: seeded(6), problems: ['seal-mismatch', 'short'], features: { ...tps, aae: false } });
    const sc = s.scenario;
    expect(sc.bl.sealReplaced).toBeNull();
    s = verifyBl(s, 'ours');
    s = checkSeal(s);
    s = openDoors(s);
    expect(s.warnings.some(w => /without a photo of it/.test(w))).toBe(true);
    for (const p of sc.pieces) s = offload(s, p.id);
    s = recordInventory(s, Object.fromEntries(sc.bl.lines.map(l => [l.tcn, String(l.pieces)])));   // copied the BL instead of counting
    s = release(s);
    const failed = gradeDock(s).checks.filter(c => !c.ok).map(c => c.id);
    expect(failed).toEqual(expect.arrayContaining(['sealPhoto', 'inventory', 'sealNote', 'tdr']));
    expect(gradeDock(s).checks.find(c => c.id === 'inventory').detail).toMatch(/Counted wrong/);
  });
});

describe('working the truck', () => {
  test('a perfect run scores 100% for every kind of problem', () => {
    for (const [problems, features] of [[[], calm], [[], tps], [['short'], calm], [['over'], calm], [['misdirected'], tps], [['damage'], calm], [['short', 'damage'], tps], [['seal-broken'], calm], [['seal-mismatch', 'damage'], calm], [['seal-mismatch', 'short'], tps], [['seal-replaced'], tps], [['custody'], tps], [['vehicle', 'damage'], tps], [[], { ...tps, aae: true }], [[], { ...tps, aae: false }]]) {
      const s = workPerfectly(newDockState({ random: seeded(5), problems, features }));
      const g = gradeDock(s);
      expect({ problems, failed: g.checks.filter(c => !c.ok).map(c => c.id) }).toEqual({ problems, failed: [] });
      expect(phase(s)).toBe('done');
    }
  });

  test('phases follow the work; only a TPS truck starts with the seal', () => {
    const plain = newDockState({ random: seeded(2), problems: [], features: calm });
    expect(phase(plain)).toBe('bl');
    expect(phase(verifyBl(plain, 'ours'))).toBe('open');
    let s = newDockState({ random: seeded(2), problems: [], features: tps });
    expect(phase(s)).toBe('bl');
    s = verifyBl(s, 'ours');
    expect(phase(s)).toBe('seal');
    s = checkSeal(s);
    expect(phase(s)).toBe('open');
    s = openDoors(s);
    expect(phase(s)).toBe('offload');
    const p = s.scenario.pieces[0];
    s = offload(s, p.id);
    expect(onTruck(s)).toHaveLength(s.scenario.pieces.length - 1);
  });

  test('guided mode warns about steps out of order; test mode stays quiet', () => {
    expect(openDoors(verifyBl(newDockState({ random: seeded(4), problems: [], features: calm }), 'ours')).warnings).toEqual([]);
    let g = openDoors(verifyBl(newDockState({ random: seeded(4), problems: ['damage'], features: tps }), 'ours'));
    expect(g.warnings[0]).toMatch(/before the seal was checked/);
    const hit = g.scenario.pieces.find(p => p.damage);
    g = offload(g, hit.id);
    expect(g.warnings[1]).toMatch(/without a photo/);
    g = refuse(g);
    expect(g.warnings[2]).toMatch(/Never refuse/);
    const t = refuse(openDoors(newDockState({ random: seeded(4), mode: 'test', problems: ['damage'], features: calm })));
    expect(t.warnings).toEqual([]);
  });

  test('the grader catches the common mistakes', () => {
    let s = newDockState({ random: seeded(9), problems: ['damage', 'short'], features: tps });
    s = refuse(s);
    s = openDoors(s);
    for (const p of s.scenario.pieces) { s = offload(s, p.id); s = setCondition(s, p.id, 'good'); s = place(s, p.id, 'general'); }
    s = editReceipt(s, 'remarks', 'Subject to count and inspection');
    s = driverSign(s);
    s = addNote(s, { type: 'damaged', tcn: s.scenario.pieces.find(p => p.damage).tcn, detail: 'crushed' });
    s = release(s);
    const failed = gradeDock(s).checks.filter(c => !c.ok).map(c => c.id);
    for (const id of ['refuse', 'blFirst', 'arrived', 'sealFirst', 'sealNumber', 'photos', 'condition', 'zones', 'pieces', 'notes', 'subjectTo', 'signed', 'driver', 'inspection', 'departed']) expect(failed).toContain(id);
  });

  test('an overage note covers a misdirected piece, but invented exceptions are wrong', () => {
    let s = newDockState({ random: seeded(6), problems: ['misdirected'], features: calm });
    const stray = s.scenario.pieces.find(p => !p.onBl);
    s = addNote(s, { type: 'over', tcn: stray.tcn });
    s = addNote(s, { type: 'short', tcn: s.scenario.bl.lines[0].tcn });
    const g = gradeDock(s);
    expect(g.checks.find(c => c.id === 'notes').ok).toBe(true);
    expect(g.checks.find(c => c.id === 'falseNotes').ok).toBe(false);
  });

  test('the bill of lading is checked first: opening the truck before it is a mistake', () => {
    const s = openDoors(newDockState({ random: seeded(12), problems: [], features: calm }));
    expect(s.warnings[0]).toMatch(/before the bill of lading was checked/);
    expect(gradeDock(s).checks.find(c => c.id === 'blFirst').ok).toBe(false);
  });

  test('a BL addressed to another installation: redirect the driver and leave the truck closed', () => {
    const fresh = () => newDockState({ random: seeded(13), problems: [WRONG_ADDRESS] });
    const sc = fresh().scenario;
    expect(sc.bl.consignee).toBe(MISDIRECTED_TO);
    expect(sc.pieces.every(p => p.tcn.startsWith(MISDIRECTED_TO))).toBe(true);
    expect(sc.dueIns).toEqual([]);

    const right = verifyBl(fresh(), 'redirect');
    expect(phase(right)).toBe('done');
    expect(gradeDock(right)).toMatchObject({ pct: 100 });

    let wrong = verifyBl(fresh(), 'ours');
    expect(wrong.warnings[0]).toMatch(/not FB5000/);
    wrong = release(offload(openDoors(wrong), sc.pieces[0].id));
    const failed = gradeDock(wrong).checks.filter(c => !c.ok).map(c => c.id);
    expect(failed).toEqual(['redirect', 'closed']);
  });

  test('sending away freight that is ours counts as refusing it', () => {
    const s = verifyBl(newDockState({ random: seeded(14), problems: [], features: calm }), 'redirect');
    expect(s.warnings[0]).toMatch(/your installation/);
    const failed = gradeDock(s).checks.filter(c => !c.ok).map(c => c.id);
    expect(failed).toContain('refuse');
    expect(failed).toContain('blFirst');
  });
});
