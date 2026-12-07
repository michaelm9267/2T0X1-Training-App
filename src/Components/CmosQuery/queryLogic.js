/* CMOS Query Builder logic: table relations, ready queries, quick flags and the Oracle SQL builder.
   The table dictionary (schema.json) comes from the CMOS Oracle data tables document (DCN 0005ASDD016*.01,
   10 May 2019). Each column is [name, key (1 primary, 2 foreign, 3 other, 5 view), parent table, length, type, required].
   Every function here works on plain JSON state and returns new state, so the UI can store it as-is. */

export const DESC = {SHP_ITEM:'Outbound shipment units by TCN',SHP_IND:'Outbound TCN indicators',SHP_PROC:'Outbound TCN processing',SHP_SED:'Export (EEI/SED) data by TCN',SHP_SVC:'Accessorial services on a TCN',SHP_TRAL:'Outbound trailer-card details',SHP_SEAL:'Seals on outbound TCNs',INB_ITEM:'Inbound shipment units by TCN',INB_DOC:'Inbound movement documents',INB_PAL:'Inbound pallets',INB_PROC:'Inbound processing and REPSHIP',INB_IND:'Inbound TCN indicators',INB_TRAL:'Inbound trailer-card details',BOL:'Bills of lading',BOL_SVC:'Bill of lading services and charges',BOL_STOP:'Bill of lading stop-offs',CNVYANCE:'Conveyances on a bill of lading',SUR_MAN:'Surface manifests and GBLs',SUR_ADD:'Surface manifest addresses',AIR_MAN:'Air manifests',PALLET:'Air pallets',FLIGHT:'Flights and missions',PASSENGR:'Passengers',PAX_MAN:'Passenger manifests',CARRIER:'Carriers by SCAC',CAR_MODE:'Carrier tenders by mode',CAR_PERF:'Carrier performance incidents',CARGO_PC:'Cargo pieces and dimensions',HAZ_TCN:'Hazardous material by piece',HZ_ITEM:'Hazmat item templates',STATUS:'TCN status events',CON_HIST:'Shipment history',FRUS_CRG:'Frustrated cargo',OA:'Obligation authority',OA_TRANS:'Obligation authority transactions',DOD_MAIN:'DODAAC addresses',SF361:'Transportation discrepancy reports (SF 361)',OSD_DOC:'Over, short and damaged documents',OSD_ITEM:'Over, short and damaged items',RO_ITEM:'Routing orders',RO_CARR:'Routing order carrier offers',RO_GROUP:'Routing order equipment groups',ETRR:'Export traffic release requests',ETRR_TCN:'TCNs on an ETRR',TDC_ITEM:'Consolidation center items',TDC_DOC:'Consolidation center documents',VAN:'Vans and containers',CONS_CTN:'Consolidated containers',SPE_TCN:'Small package express shipments',SMALPTCN:'Small parcel shipments',DD1149:'DD Form 1149 requests',DD1348_1:'DD Form 1348-1 data',TURNOVER:'Turnovers to customers',CONVOY:'Convoys',NSN_ITEM:'NSN item templates',AMMO_LOT:'Ammunition lots',PERS_PR:'Personal property',INDVDL:'CMOS users',UDL_ITEM:'Unit deployment lists',DTCI_ITM:'DTCI shipment requests',LOAD_TCN:'Load-plan TCNs',ASSET:'Serialized assets',CARGO_TG:'RF tags on pieces',RF_TAGS:'RF tags'};
export const TYPE = {AN:'text',A:'letters',N:'number',D:'date',T:'timestamp',BLB:'blob'};
export const desc = n => DESC[n] || (n.endsWith('_REF') ? 'Reference copy' : n.endsWith('_A') || n.endsWith('_V') ? 'View / archive' : '');
export const isDate = c => !!c && (c[4] === 'D' || c[4] === 'T');

const clone = s => JSON.parse(JSON.stringify(s));
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addD = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const midnight = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/* The dictionary plus the joins its foreign keys imply. */
export function createDictionary(T) {
  const col = (t, c) => T[t] && T[t].cols.find(x => x[0] === c);
  const REL = [];
  for (const [cn, ct] of Object.entries(T)) {
    const byP = {};
    for (const c of ct.cols) if (c[2] && T[c[2]]) (byP[c[2]] = byP[c[2]] || []).push(c);
    const hasAcc = !!col(cn, 'ACCESS_DODAAC');
    for (const [p, cs] of Object.entries(byP)) {
      const pn = new Set(T[p].cols.map(c => c[0]));
      const acc = hasAcc && pn.has('ACCESS_DODAAC') ? [['ACCESS_DODAAC', 'ACCESS_DODAAC']] : [];
      const same = cs.filter(c => pn.has(c[0]) && c[0] !== 'ACCESS_DODAAC').map(c => [c[0], c[0]]);
      if (same.length) REL.push({c: cn, p, pairs: acc.concat(same), via: same.map(x => x[0]).join(' + ')});
      const pk = T[p].cols.filter(c => c[1] === 1 && c[0] !== 'ACCESS_DODAAC');
      for (const m of cs.filter(c => !pn.has(c[0]))) {
        const cand = pk.length === 1 ? pk : pk.filter(c => c[3] === m[3]);
        if (cand.length === 1) REL.push({c: cn, p, pairs: acc.concat([[m[0], cand[0][0]]]), via: m[0]});
      }
    }
  }
  const isView = n => T[n].cols.every(c => c[1] === 5);
  return {T, REL, col, isView};
}

export const blankAgg = () => ({by: [], m: [{fn: 'key', col: ''}], pct: false, total: false, sort: 'measure'});
export const blank = () => ({tables: [], dodaac: '', date: {col: '', from: '', to: '', p: '30'}, filters: [], order: {col: '', dir: 'DESC'}, lim: '1000', lims: 'fetch', mode: 'rows', agg: blankAgg(), dist: false, fmt: false, semi: false, owner: '', preset: ''});

const tOf = (S, a) => S.tables.find(t => t.alias === a);
export const ref = (D, S, s) => { const [a, c] = String(s).split('.'); const t = tOf(S, a); return t ? D.col(t.name, c) : null; };
export const dateCols = (D, S) => S.tables.flatMap(t => D.T[t.name].cols.filter(isDate).map(c => t.alias + '.' + c[0]));
export const allCols = (D, S) => S.tables.flatMap(t => D.T[t.name].cols.map(c => t.alias + '.' + c[0]));
export const findCol = (D, S, n) => { for (const t of S.tables) if (D.col(t.name, n)) return t.alias + '.' + n; return ''; };
function newAlias(S) { let i = 1; while (tOf(S, 't' + i)) i++; return 't' + i; }

function defaultCols(D, n, base) {
  const cs = D.T[n].cols;
  if (!base) return cs.filter(c => /(_NAME|_DESC|DESCRIPTION)$/.test(c[0])).slice(0, 3).map(c => c[0]);
  const keys = cs.filter(c => c[1] === 1 || c[1] === 2).map(c => c[0]);
  const rest = cs.filter(c => c[1] > 2).map(c => c[0]);
  return [...keys, ...rest].slice(0, 10);
}
function pickDate(D, S) {
  const ds = dateCols(D, S);
  const pref = ['RELEASED_TO_CARRIER_DATE', 'MOVEMENT_DOC_RECEIPT_DATE', 'ACTUAL_ACTION_DATE', 'SHIPMENT_RECEIPT_DATE', 'DATE_SHIPPED', 'CREATE_DATE'];
  for (const p of pref) { const f = ds.find(d => d.endsWith('.' + p)); if (f) return f; }
  return ds[0] || '';
}

/* ---------- mutating helpers (used on a clone) ---------- */
function setBaseM(D, S, n, keepCols) {
  S.tables = [{alias: 't1', name: n, cols: keepCols || defaultCols(D, n, true), open: true}];
  S.filters = S.filters.filter(f => f.col.startsWith('t1.') && ref(D, S, f.col));
  S.date.col = pickDate(D, S); S.order.col = S.date.col;
}
function addTableM(D, S, n, rel, from, dir) {
  const a = newAlias(S); let on;
  if (rel) on = rel.pairs.map(p => dir === 'up' ? {l: from + '.' + p[0], r: a + '.' + p[1]} : {l: from + '.' + p[1], r: a + '.' + p[0]});
  else {
    const ft = tOf(S, from).name, fn = new Set(D.T[ft].cols.map(c => c[0]));
    let sh = D.T[n].cols.filter(c => fn.has(c[0]) && (c[1] === 1 || D.col(ft, c[0])[1] === 1));
    if (!sh.length) sh = D.T[n].cols.filter(c => c[0] === 'ACCESS_DODAAC' && fn.has(c[0]));
    on = sh.map(c => ({l: from + '.' + c[0], r: a + '.' + c[0]}));
  }
  S.tables.push({alias: a, name: n, cols: defaultCols(D, n, false), open: true, join: {from, type: 'LEFT', on, via: rel ? rel.via : 'shared columns'}});
}
function ensure(D, S, n, jm) {
  let r = findCol(D, S, n); if (r) return r;
  const base = S.tables[0].name, jt = jm && jm[base];
  if (!jt || S.tables.some(t => t.name === jt)) return '';
  let rel = D.REL.find(x => x.c === base && x.p === jt), dir = 'up';
  if (!rel) { rel = D.REL.find(x => x.p === base && x.c === jt); dir = 'down'; }
  addTableM(D, S, jt, rel || null, 't1', dir); S.tables[S.tables.length - 1].cols = [];
  return findCol(D, S, n);
}
function datePresetM(S, k, now = new Date()) {
  const t = midnight(now); let f, e = t;
  if (k === '7') f = addD(t, -6); else if (k === '30') f = addD(t, -29); else if (k === '90') f = addD(t, -89);
  else if (k === 'm') f = new Date(t.getFullYear(), t.getMonth(), 1);
  else if (k === 'lm') { f = new Date(t.getFullYear(), t.getMonth() - 1, 1); e = new Date(t.getFullYear(), t.getMonth(), 0); }
  else if (k === 'fy' || k === 'lfy') { const y = t.getMonth() >= 9 ? t.getFullYear() : t.getFullYear() - 1; if (k === 'lfy') { f = new Date(y - 1, 9, 1); e = new Date(y, 8, 30); } else f = new Date(y, 9, 1); }
  else { S.date.from = ''; S.date.to = ''; S.date.p = 'none'; return; }
  S.date.from = ymd(f); S.date.to = ymd(e); S.date.p = k;
}
function setFlagM(D, S, k, on) {
  S.filters = S.filters.filter(f => f.flag !== k); if (S.filters[0]) S.filters[0].conn = 'AND';
  if (!on) return;
  const F = FLAGS.find(f => f.k === k);
  for (const x of F.f) { const c = ensure(D, S, x.c, F.j); if (c) S.filters.push({col: c, op: x.op, val: x.val, flag: k, conn: 'AND'}); }
  if (k === 'ns') { S.date.p = 'none'; S.date.from = ''; S.date.to = ''; }
}
function removeTableM(D, S, a) {
  const gone = new Set([a]); let ch = true;
  while (ch) { ch = false; for (const t of S.tables) if (t.join && gone.has(t.join.from) && !gone.has(t.alias)) { gone.add(t.alias); ch = true; } }
  S.tables = S.tables.filter(t => !gone.has(t.alias));
  const ok = s => !gone.has(s.split('.')[0]);
  S.filters = S.filters.filter(f => ok(f.col));
  if (S.filters[0]) S.filters[0].conn = 'AND';
  if (S.date.col && !ok(S.date.col)) S.date.col = pickDate(D, S);
  if (S.order.col && !ok(S.order.col)) S.order.col = '';
}

/* ---------- pure wrappers for the UI ---------- */
const pure = fn => (D, S, ...args) => { const n = clone(S); fn(D, n, ...args); return n; };
export const setBase = pure((D, S, n) => { S.preset = ''; setBaseM(D, S, n); S.filters = []; });
export const addTable = pure(addTableM);
export const removeTable = pure(removeTableM);
export const setFlag = pure((D, S, k, on) => { setFlagM(D, S, k, on); S.preset = ''; });
export const datePreset = (S, k, now) => { const n = clone(S); datePresetM(n, k, now); return n; };

const IND = {SHP_ITEM: 'SHP_IND', INB_ITEM: 'INB_IND'};
export const FLAGS = [
  {k: 'micap', n: 'MICAP', j: IND, f: [{c: 'MICAP_IND', op: '=', val: 'Y'}]},
  {k: 'tp1', n: 'TP1', f: [{c: 'TRANS_PRIORITY', op: '=', val: '1'}]},
  {k: 'haz', n: 'Hazmat', j: IND, f: [{c: 'HAZARD_IND', op: '=', val: 'Y'}]},
  {k: 'cls', n: 'Classified', f: [{c: 'ITEM_SECURITY_CLASS', op: '<>', val: 'U'}]},
  {k: 'aae', n: 'Sensitive / AA&E', f: [{c: 'ITEM_PROTECTION_CATEGORY', op: 'nn', val: ''}]},
  {k: 'hold', n: 'On hold', j: {INB_ITEM: 'INB_PROC'}, f: [{c: 'HOLD_CODE_ID', op: 'nn', val: ''}]},
  {k: 'ns', n: 'Not shipped', j: {SHP_ITEM: 'MOVE_REG'}, f: [{c: 'RELEASED_TO_CARRIER_DATE', op: 'null', val: ''}]},
  {k: 'rep', n: 'REPSHIP overdue', f: [{c: 'REPSHIP_OVERDUE_IND', op: '=', val: 'Y'}]},
];
export const flagAvail = (D, S, F) => S.tables.length > 0 && F.f.every(x => findCol(D, S, x.c) || (F.j && F.j[S.tables[0].name]));

const OUT = ['TCN','MOVEMENT_DOC_NBR','CONSIGNEE_DODAAC','MODE_CODE','TRANS_PRIORITY','RDD','TCN_PIECES','TCN_WT','TCN_CUBE','ITEM_ID_NOMENCLATURE','CURRENT_ACTION_STATUS'];
const INB = ['TCN','MOVEMENT_DOC_NBR','CONSIGNEE_DODAAC','CONSIGNOR_DODAAC','MODE_CODE','TRANS_PRIORITY','RDD','TCN_PIECES','TCN_WT','TCN_CUBE','CURRENT_ACTION_STATUS'];
const INBJ = [{t: 'INB_DOC', via: 'MOVEMENT_DOC_NBR', cols: ['MOVEMENT_DOC_RECEIPT_DATE', 'SCAC', 'CARRIER_NAME']}];
const SHIPD = {date: 'RELEASED_TO_CARRIER_DATE', dateJoin: {SHP_ITEM: 'MOVE_REG'}};
const BACK = {dateNone: true, order: ['TRANS_PRIORITY', 'ASC']};
export const PRESETS = [
  {g:'Outbound shipped',n:'MICAPs shipped',t:'SHP_ITEM',cols:OUT,flags:['micap'],...SHIPD},
  {g:'Outbound shipped',n:'MICAPs or TP1s shipped',t:'SHP_ITEM',cols:OUT,flags:['micap','tp1'],or:['tp1'],...SHIPD},
  {g:'Outbound shipped',n:'TP1s shipped',t:'SHP_ITEM',cols:OUT,flags:['tp1'],...SHIPD},
  {g:'Outbound shipped',n:'Classified shipped',t:'SHP_ITEM',cols:[...OUT,'ITEM_SECURITY_CLASS','CONTROLLED_ITEM_CODE'],flags:['cls'],...SHIPD},
  {g:'Outbound shipped',n:'Hazmat shipped',t:'SHP_ITEM',cols:OUT.slice(0,6),joins:[{t:'HAZ_TCN',type:'INNER',cols:['PIECE_NBR','HZ_ID_NBR','PROPER_SHIPPING_NAME_1','HAZARD_CLASS_1','HZ_PACK_GROUP','HZ_UOM_QUANTITY','HZ_UNIT_OF_MEASURE']}],...SHIPD},
  {g:'Outbound shipped',n:'Sensitive / AA&E shipped',t:'SHP_ITEM',cols:[...OUT,'ITEM_PROTECTION_CATEGORY','CONTROLLED_ITEM_CODE'],flags:['aae'],...SHIPD},
  {g:'Outbound shipped',n:'GBLs released',t:'SUR_MAN',cols:['MOVEMENT_DOC_NBR','MOVEMENT_DOC_TYPE','MOVEMENT_DOCUMENT_MODE_CODE','DELIVERING_SCAC','MOVEMENT_DOC_PIECES','MOVEMENT_DOC_WEIGHT','MOVEMENT_DOC_CUBE','GBL_STATUS','RELEASED_TO_CARRIER_DATE'],date:'RELEASED_TO_CARRIER_DATE',joins:[{t:'CARRIER',via:'DELIVERING_SCAC',cols:['CARRIER_NAME','CARRIER_PHONE']}]},
  {g:'Outbound shipped',n:'Small package',t:'SPE_TCN',cols:['TCN','SCAC','TRACKING_NBR','SERVICE_TYPE_CODE','DEST_CITY','RATED_WEIGHT','SPE_ESTIMATED_SHIPMENT_CHARGES','RELEASED_TO_CARRIER_DATE'],date:'RELEASED_TO_CARRIER_DATE'},
  {g:'Not shipped (backlog)',n:'All not shipped',t:'SHP_ITEM',cols:[...OUT,'HOLD_CODE_ID','ESTIMATED_RELEASE_DATE'],flags:['ns'],...BACK},
  {g:'Not shipped (backlog)',n:'MICAPs or TP1s not shipped',t:'SHP_ITEM',cols:OUT,flags:['micap','tp1','ns'],or:['tp1'],...BACK},
  {g:'Not shipped (backlog)',n:'MICAPs not shipped',t:'SHP_ITEM',cols:OUT,flags:['micap','ns'],...BACK},
  {g:'Not shipped (backlog)',n:'TP1s not shipped',t:'SHP_ITEM',cols:OUT,flags:['tp1','ns'],...BACK},
  {g:'Not shipped (backlog)',n:'Classified not shipped',t:'SHP_ITEM',cols:[...OUT,'ITEM_SECURITY_CLASS'],flags:['cls','ns'],...BACK},
  {g:'Not shipped (backlog)',n:'Hazmat not shipped',t:'SHP_ITEM',cols:OUT,flags:['haz','ns'],...BACK},
  {g:'Not shipped (backlog)',n:'Cargo on hold',t:'SHP_ITEM',cols:[...OUT,'HOLD_CODE_ID','FRUSTRATED_REASON_CODE'],flags:['hold'],...BACK},
  {g:'Not shipped (backlog)',n:'Open frustrated cargo',t:'FRUS_CRG',cols:['TCN','DATE_FRUSTRATED','FRUSTRATED_REASON_CODE','FRUSTRATED_CARGO_REMARKS','WORK_AREA_NAME','ITEM_IN_OUT_IND'],date:'DATE_FRUSTRATED',dateNone:true,order:['DATE_FRUSTRATED','ASC'],filters:[{col:'DATE_CLEARED',op:'null'}]},
  {g:'Not shipped (backlog)',n:'Export info missing ITN',t:'SHP_SED',cols:['TCN','SED_STATUS','ITN','ESTIMATED_DATE_OF_EXPORT','SED_DATE_DUE','SCHEDB_COMMODITY_CODE','USML_CODE','ISO_COUNTRY_CODE'],date:'SED_DATE_DUE',dateNone:true,order:['SED_DATE_DUE','ASC'],filters:[{col:'ITN',op:'null'}]},
  {g:'Inbound',n:'Items received',t:'INB_ITEM',cols:INB,joins:INBJ,date:'MOVEMENT_DOC_RECEIPT_DATE'},
  {g:'Inbound',n:'MICAPs or TP1s received',t:'INB_ITEM',cols:INB,joins:INBJ,date:'MOVEMENT_DOC_RECEIPT_DATE',flags:['micap','tp1'],or:['tp1']},
  {g:'Inbound',n:'MICAPs received',t:'INB_ITEM',cols:INB,joins:INBJ,date:'MOVEMENT_DOC_RECEIPT_DATE',flags:['micap']},
  {g:'Inbound',n:'TP1s received',t:'INB_ITEM',cols:INB,joins:INBJ,date:'MOVEMENT_DOC_RECEIPT_DATE',flags:['tp1']},
  {g:'Inbound',n:'Hazmat received',t:'INB_ITEM',cols:INB,joins:INBJ,date:'MOVEMENT_DOC_RECEIPT_DATE',flags:['haz']},
  {g:'Inbound',n:'Sensitive / AA&E received',t:'INB_ITEM',cols:[...INB,'ITEM_PROTECTION_CATEGORY'],joins:INBJ,date:'MOVEMENT_DOC_RECEIPT_DATE',flags:['aae']},
  {g:'Inbound',n:'REPSHIP overdue',t:'INB_ITEM',cols:[...INB,'REPSHIP_IND'],joins:INBJ,date:'MOVEMENT_DOC_RECEIPT_DATE',flags:['rep']},
  {g:'History and other',n:'Shipment history',t:'CON_HIST',cols:['TCN','ITEM_IN_OUT_IND','MOVEMENT_DOC_NBR','CONSIGNEE_DODAAC','MODE_CODE','TRANS_PRIORITY','MICAP_IND','HAZARD_IND','ITEM_SECURITY_CLASS','TCN_PIECES','TCN_WT','DATE_SHIPPED'],date:'DATE_SHIPPED'},
  {g:'History and other',n:'TCN status events',t:'STATUS',cols:['TCN','ACTION_TYPE','ACTUAL_ACTION_DATE','ACTUAL_ACTION_TIME','CUST_ID_NBR','USERID','STATUS_INFO'],date:'ACTUAL_ACTION_DATE'},
  {g:'History and other',n:'Discrepancy reports (SF 361)',t:'SF361',cols:['SF_361','MOVEMENT_DOC_NBR','CONSIGNOR_DODAAC','CONSIGNEE_DODAAC','SF361_REASON_CODE','DISPOSITION_CODE','SF361_OPEN_DATE','OSD_COMPLETION_DATE'],date:'SF361_OPEN_DATE'},
  {g:'History and other',n:'Passenger manifests',t:'PAX_MAN',cols:['PAX_MANIFEST_NBR','MISSION_NBR','PAX_MANIFEST_POD','PAX_MANIFEST_DATE','MANIFEST_TYPE','RELEASED_TO_CARRIER_DATE'],date:'PAX_MANIFEST_DATE',joins:[{t:'FLIGHT',via:'MISSION_NBR',cols:['FLIGHT_NBR','CARRIER_CODE','ACTUAL_FLIGHT_DEPARTURE_DATE']}]},
  {g:'Counts and totals',n:'Shipments per month this FY',t:'SHP_ITEM',cols:OUT,...SHIPD,range:'fy',sum:{by:[['date','month']],m:[['key'],['sum','TCN_PIECES'],['sum','TCN_WT'],['sum','TCN_CUBE']],sort:'group',total:true}},
  {g:'Counts and totals',n:'Shipments by mode and priority',t:'SHP_ITEM',cols:OUT,...SHIPD,sum:{by:[['MODE_CODE'],['TRANS_PRIORITY']],m:[['key'],['sum','TCN_WT']],sort:'group',total:true}},
  {g:'Counts and totals',n:'Top consignees shipped to',t:'SHP_ITEM',cols:OUT,...SHIPD,lim:'25',sum:{by:[['CONSIGNEE_DODAAC']],m:[['key'],['sum','TCN_WT']],sort:'measure',pct:true}},
  {g:'Counts and totals',n:'MICAPs shipped by consignee',t:'SHP_ITEM',cols:OUT,flags:['micap'],...SHIPD,sum:{by:[['CONSIGNEE_DODAAC']],m:[['key']],sort:'measure',pct:true}},
  {g:'Counts and totals',n:'Backlog by priority',t:'SHP_ITEM',cols:OUT,flags:['ns'],...BACK,sum:{by:[['TRANS_PRIORITY']],m:[['key'],['sum','TCN_WT'],['min','RDD']],sort:'group',total:true}},
  {g:'Counts and totals',n:'Inbound received per month this FY',t:'INB_ITEM',cols:INB,joins:INBJ,date:'MOVEMENT_DOC_RECEIPT_DATE',range:'fy',sum:{by:[['date','month']],m:[['key'],['sum','TCN_PIECES'],['sum','TCN_WT']],sort:'group',total:true}},
  {g:'Counts and totals',n:'Small package spend by month',t:'SPE_TCN',cols:['TCN','SCAC','RATED_WEIGHT','SPE_ESTIMATED_SHIPMENT_CHARGES','RELEASED_TO_CARRIER_DATE'],date:'RELEASED_TO_CARRIER_DATE',range:'fy',sum:{by:[['date','month']],m:[['key'],['sum','SPE_ESTIMATED_SHIPMENT_CHARGES'],['avg','SPE_ESTIMATED_SHIPMENT_CHARGES'],['sum','RATED_WEIGHT']],sort:'group',total:true}},
];

export function applyPreset(D, p, now) {
  const S = blank(); setBaseM(D, S, p.t, p.cols.slice()); S.filters = [];
  for (const j of p.joins || []) {
    const from = j.from || 't1', ft = tOf(S, from).name; let r = null, dir = 'up';
    if (j.via) { r = D.REL.find(x => x.c === ft && x.p === j.t && x.via === j.via); if (!r) { r = D.REL.find(x => x.p === ft && x.c === j.t && x.via === j.via); dir = 'down'; } }
    addTableM(D, S, j.t, r || null, from, dir); const nt = S.tables[S.tables.length - 1]; nt.cols = j.cols.slice(); if (j.type) nt.join.type = j.type;
  }
  S.date.col = p.date ? ensure(D, S, p.date, p.dateJoin) : '';
  if (S.date.col) { const [a, c] = S.date.col.split('.'), t = tOf(S, a); if (!t.cols.includes(c)) t.cols.push(c); }
  datePresetM(S, p.dateNone ? 'none' : p.range || '30', now);
  for (const k of p.flags || []) setFlagM(D, S, k, true);
  for (const f of S.filters) if ((p.or || []).includes(f.flag)) f.conn = 'OR';
  for (const f of p.filters || []) { const c = findCol(D, S, f.col); if (c) S.filters.push({col: c, op: f.op, val: f.val || '', conn: 'AND'}); }
  S.order = p.order ? {col: findCol(D, S, p.order[0]), dir: p.order[1]} : {col: S.date.col, dir: 'DESC'};
  if (p.lim) S.lim = p.lim;
  if (p.sum) {
    S.mode = 'summary';
    S.agg = {...blankAgg(), sort: p.sum.sort || 'measure', total: !!p.sum.total, pct: !!p.sum.pct,
      by: p.sum.by.map(([c, b]) => ({col: c === 'date' ? S.date.col : findCol(D, S, c), b: b || ''})).filter(x => x.col),
      m: p.sum.m.map(([fn, c]) => ({fn, col: c ? findCol(D, S, c) : ''})).filter(x => !MEASURES[x.fn].col || x.col)};
  }
  S.preset = p.n;
  return S;
}

/* Saved state is only trusted when every table it names is in the dictionary. */
export function restore(D, saved) {
  if (!saved || !Array.isArray(saved.tables) || !saved.tables.length || !saved.tables.every(t => D.T[t.name])) return null;
  const {count, ...rest} = saved; // the old "count rows" checkbox became Summarize mode
  return {...blank(), ...rest, agg: {...blankAgg(), ...(saved.agg || {})}};
}

/* ---------- table search ---------- */
export function searchTables(D, S, qs, joinMode) {
  qs = qs.trim().toUpperCase(); const out = [];
  if (joinMode) {
    for (const t of S.tables) {
      for (const r of D.REL) {
        let n, dir; if (r.c === t.name) { n = r.p; dir = 'up'; } else if (r.p === t.name) { n = r.c; dir = 'down'; } else continue;
        if (qs && !n.includes(qs) && !desc(n).toUpperCase().includes(qs)) continue;
        out.push({n, rel: r, from: t.alias, dir, v: `${t.alias} ${t.name} ${dir === 'up' ? '→' : '←'} via ${r.via}`});
      }
    }
    out.sort((a, b) => (DESC[b.n] ? 1 : 0) - (DESC[a.n] ? 1 : 0) || (D.isView(a.n) - D.isView(b.n)));
    if (qs) for (const n of Object.keys(D.T)) if (n.includes(qs) && !out.some(o => o.n === n)) out.push({n, from: 't1', v: 'Join on shared column names (check the condition)'});
    return out.slice(0, 60);
  }
  const names = Object.keys(D.T);
  const hit = n => !qs || n.includes(qs) || desc(n).toUpperCase().includes(qs);
  const res = names.filter(hit).map(n => ({n}));
  if (qs.length > 2) for (const n of names) if (!hit(n) && D.T[n].cols.some(c => c[0].includes(qs))) res.push({n, v: 'has ' + D.T[n].cols.filter(c => c[0].includes(qs)).slice(0, 3).map(c => c[0]).join(', ')});
  res.sort((a, b) => (!!a.v - !!b.v) || (DESC[b.n] ? 1 : 0) - (DESC[a.n] ? 1 : 0) || D.isView(a.n) - D.isView(b.n) || a.n.localeCompare(b.n));
  return res.slice(0, 60);
}

/* ---------- SQL ---------- */
const q = v => "'" + String(v).replace(/'/g, "''") + "'";
function lit(c, v) {
  v = String(v).trim();
  if (c && c[4] === 'N' && /^-?\d+(\.\d+)?$/.test(v)) return v;
  if (isDate(c)) return `TO_DATE(${q(v)},'YYYY-MM-DD')`;
  return q(v.toUpperCase());
}
function cond(D, S, f) {
  const c = ref(D, S, f.col); if (!c) return '';
  const v = (f.val || '').trim();
  switch (f.op) {
    case 'null': return `${f.col} IS NULL`;
    case 'nn': return `${f.col} IS NOT NULL`;
    case 'in': case 'nin': { const vs = v.split(/[\s,;]+/).filter(Boolean); if (!vs.length) return ''; return `${f.col} ${f.op === 'nin' ? 'NOT IN' : 'IN'} (${vs.map(x => lit(c, x)).join(', ')})`; }
    case 'like': return v ? `${f.col} LIKE ${q('%' + v.toUpperCase() + '%')}` : '';
    case 'sw': return v ? `${f.col} LIKE ${q(v.toUpperCase() + '%')}` : '';
    default: return v ? `${f.col} ${f.op} ${lit(c, v)}` : '';
  }
}

/* ---------- Summarize mode ---------- */
const fy = c => `ADD_MONTHS(${c},3)`;
export const BUCKETS = {
  day: {n: 'Day', al: 'BY_DAY', ex: c => `TO_CHAR(${c},'YYYY-MM-DD')`},
  week: {n: 'Week (starting Monday)', al: 'WEEK_OF', ex: c => `TO_CHAR(TRUNC(${c},'IW'),'YYYY-MM-DD')`},
  month: {n: 'Month', al: 'BY_MONTH', ex: c => `TO_CHAR(${c},'YYYY-MM')`},
  fq: {n: 'Fiscal quarter', al: 'FISCAL_QTR', ex: c => `'FY' || TO_CHAR(${fy(c)},'YYYY') || ' Q' || TO_CHAR(${fy(c)},'Q')`},
  fy: {n: 'Fiscal year', al: 'FISCAL_YEAR', ex: c => `'FY' || TO_CHAR(${fy(c)},'YYYY')`},
  year: {n: 'Calendar year', al: 'BY_YEAR', ex: c => `TO_CHAR(${c},'YYYY')`},
  dow: {n: 'Day of week', al: 'DAY_OF_WEEK', ex: c => `TO_CHAR(TRUNC(${c}) - TRUNC(${c},'IW') + 1) || '-' || TO_CHAR(${c},'DY','NLS_DATE_LANGUAGE=ENGLISH')`},
};
// col: the measure needs a column; num: that column must be a number.
export const MEASURES = {
  key: {n: 'Count of records (each once)'},
  rows: {n: 'Count of rows'},
  distinct: {n: 'Count of different values', col: true},
  sum: {n: 'Total (sum)', col: true, num: true},
  avg: {n: 'Average', col: true, num: true},
  min: {n: 'Lowest / earliest', col: true},
  max: {n: 'Highest / latest', col: true},
};
/* One-click breakouts. A date breakout uses the date-range column. */
export const QUICK_BY = [
  {k: 'total', n: 'Total only', by: () => []},
  ...['day', 'week', 'month', 'fq', 'fy'].map(b => ({k: b, n: 'By ' + BUCKETS[b].n.toLowerCase().replace(' (starting monday)', ''), by: (D, S) => { const c = S.date.col && ref(D, S, S.date.col) ? S.date.col : dateCols(D, S)[0]; return c ? [{col: c, b}] : null; }})),
  ...[['mode', 'By mode', ['MODE_CODE', 'MOVEMENT_DOCUMENT_MODE_CODE']], ['tp', 'By priority', ['TRANS_PRIORITY']], ['cee', 'By consignee', ['CONSIGNEE_DODAAC']], ['cor', 'By consignor', ['CONSIGNOR_DODAAC']],
    ['scac', 'By carrier', ['SCAC', 'DELIVERING_SCAC', 'CARRIER_CODE']], ['st', 'By status', ['CURRENT_ACTION_STATUS', 'GBL_STATUS', 'SED_STATUS']]]
    .map(([k, n, cs]) => ({k, n, by: (D, S) => { for (const c of cs) { const r = findCol(D, S, c); if (r) return [{col: r, b: ''}]; } return null; }})),
];
/* Weight, cube and piece columns on the main table, for the one-click totals. */
export function sizeCols(D, S) {
  const t = S.tables[0]; if (!t) return [];
  const nums = D.T[t.name].cols.filter(c => c[4] === 'N');
  return [/(_WT|WEIGHT)$/, /CUBE$/, /PIECES$/].map(re => nums.find(c => re.test(c[0]))).filter(Boolean).map(c => t.alias + '.' + c[0]);
}

/* The main table's key, without ACCESS_DODAAC: counting it once per value counts each shipment once. */
export const keyCols = (D, S) => S.tables.length ? D.T[S.tables[0].name].cols.filter(c => c[1] === 1 && c[0] !== 'ACCESS_DODAAC').map(c => c[0]) : [];
export const keyLabel = (D, S) => { const k = keyCols(D, S); return k.length === 1 ? `Count of ${k[0]}s (each once)` : MEASURES.key.n; };
/* Joined tables whose key is not fully matched by the join: one row above can meet several rows here. */
export function fanout(D, S) {
  return S.tables.slice(1).filter(t => {
    const pk = D.T[t.name].cols.filter(c => c[1] === 1).map(c => t.alias + '.' + c[0]);
    const on = new Set(t.join.on.map(o => o.r));
    return !pk.length || pk.some(c => !on.has(c));
  });
}
const cut = s => s.slice(0, 30);
function uniq(seen, al) { let a = cut(al), i = 2; while (seen.has(a)) a = cut(al.slice(0, 27)) + '_' + i++; seen.add(a); return a; }
const nameOf = r => r.split('.')[1];

function summary(D, S, W) {
  const A = S.agg, seen = new Set(), by = [], ms = [];
  for (const b of A.by) {
    const c = ref(D, S, b.col); if (!c) continue;
    const B = isDate(c) && BUCKETS[b.b];
    by.push(B ? {ex: B.ex(b.col), al: uniq(seen, B.al)} : {ex: b.col, al: uniq(seen, nameOf(b.col))});
  }
  const t1 = S.tables[0];
  for (const m of A.m) {
    const M = MEASURES[m.fn]; if (!M) continue;
    let ex, al;
    if (m.fn === 'key') {
      const k = keyCols(D, S);
      ex = !k.length ? 'COUNT(*)' : `COUNT(DISTINCT ${k.map(c => `${t1.alias}.${c}`).join(" || '|' || ")})`;
      al = k.length === 1 ? `${k[0]}_COUNT` : 'RECORD_COUNT';
    } else if (m.fn === 'rows') { ex = 'COUNT(*)'; al = 'ROW_COUNT'; }
    else {
      const c = ref(D, S, m.col);
      if (!c) { W.push(`${M.n} needs a column.`); continue; }
      if (M.num && c[4] !== 'N') { W.push(`${m.col} is not a number column, so its ${m.fn === 'sum' ? 'total' : 'average'} was left out.`); continue; }
      const cn = nameOf(m.col);
      if (m.fn === 'distinct') { ex = `COUNT(DISTINCT ${m.col})`; al = `DISTINCT_${cn}`; }
      else if (m.fn === 'avg') { ex = `ROUND(AVG(${m.col}),2)`; al = `AVG_${cn}`; }
      else { ex = `${m.fn.toUpperCase()}(${m.col})`; al = `${m.fn === 'sum' ? 'TOTAL' : m.fn.toUpperCase()}_${cn}`; if (S.fmt && isDate(c)) ex = `TO_CHAR(${ex},'DD-MON-YYYY HH24:MI')`; }
    }
    ms.push({ex, al: uniq(seen, al), fn: m.fn});
  }
  if (!ms.length) { ms.push({ex: 'COUNT(*)', al: uniq(seen, 'ROW_COUNT'), fn: 'rows'}); }
  const cols = [...by.map(b => b.ex.endsWith('.' + b.al) ? b.ex : `${b.ex} AS ${b.al}`), ...ms.map(m => `${m.ex} AS ${m.al}`)];
  const total = A.total && by.length > 0;
  if (A.pct && by.length) {
    const p = ms.find(m => ['key', 'rows', 'sum'].includes(m.fn));
    if (p) cols.push(`ROUND(100 * ${p.ex} / NULLIF(${total ? 'MAX' : 'SUM'}(${p.ex}) OVER (), 0), 1) AS ${uniq(seen, 'PCT_OF_TOTAL')}`);
    else W.push('Percent of total needs a count or a total measure.');
  }
  const tail = [];
  if (by.length) tail.push(total ? ` GROUP BY ROLLUP(${by.map(b => b.ex).join(',\n                 ')})` : ' GROUP BY ' + by.map(b => b.ex).join(',\n          '));
  if (by.length) tail.push(A.sort === 'group' ? ' ORDER BY ' + by.map(b => b.al).join(', ') : ` ORDER BY ${ms[0].al} DESC`);
  if (total) W.push('Subtotal and grand total rows show a blank in the column they total over.');
  const bad = fanout(D, S);
  if (bad.length && ms.some(m => ['rows', 'sum', 'avg'].includes(m.fn)))
    W.push(`${bad.map(t => `${t.alias} ${t.name}`).join(', ')} can match several rows for each row it joins to, so row counts, totals and averages can come out too high. "Count of records (each once)" and "Count of different values" are not affected.`);
  return {cols, tail};
}

export function buildSql(D, S) {
  const W = [];
  if (!S.tables.length) return {sql: '', W: ['Choose a main table.']};
  const sum = S.mode === 'summary';
  const own = S.owner.trim() ? S.owner.trim().toUpperCase().replace(/\.$/, '') + '.' : '';
  let cols, tail = [];
  if (sum) ({cols, tail} = summary(D, S, W));
  else {
    const seen = {}; cols = [];
    for (const t of S.tables) for (const cn of D.T[t.name].cols.map(c => c[0]).filter(c => t.cols.includes(c))) {
      const c = D.col(t.name, cn); let ex = `${t.alias}.${cn}`; let al = '';
      if (seen[cn]) al = (t.name.replace(/_/g, '') + '_' + cn).slice(0, 30);
      seen[cn] = 1;
      if (S.fmt && isDate(c)) { ex = `TO_CHAR(${ex},'DD-MON-YYYY HH24:MI')`; al = al || cn; }
      cols.push(al ? `${ex} AS ${al}` : ex);
    }
    if (!cols.length) cols.push('t1.*');
    const oc = S.order.col && ref(D, S, S.order.col);
    if (oc) tail.push(` ORDER BY ${S.order.col} ${S.order.dir}`);
  }
  const lines = ['SELECT ' + (S.dist && !sum ? 'DISTINCT ' : '') + cols.join(',\n       ')];
  const b = S.tables[0];
  lines.push(`  FROM ${own}${b.name} ${b.alias}`);
  for (const t of S.tables.slice(1)) {
    lines.push(`  ${t.join.type} JOIN ${own}${t.name} ${t.alias}`);
    const on = t.join.on.filter(o => o.l && o.r);
    if (!on.length) { W.push(`${t.alias} ${t.name} has no join condition, so every row would pair with every row. Add one.`); lines.push('    ON 1 = 1'); }
    on.forEach((o, i) => lines.push(`    ${i ? 'AND' : 'ON '} ${o.r} = ${o.l}`));
  }
  const wh = [];
  if (S.dodaac.trim() && D.col(b.name, 'ACCESS_DODAAC')) wh.push(`${b.alias}.ACCESS_DODAAC = ${q(S.dodaac.trim().toUpperCase())}`);
  const dc = S.date.col && ref(D, S, S.date.col);
  if (dc && S.date.p !== 'none') {
    if (S.date.from) wh.push(`${S.date.col} >= TO_DATE(${q(S.date.from)},'YYYY-MM-DD')`);
    if (S.date.to) wh.push(`${S.date.col} <  TO_DATE(${q(S.date.to)},'YYYY-MM-DD') + 1`);
    if (S.date.from && S.date.to && S.date.from > S.date.to) W.push('The From date is after the To date, so no rows will match.');
  }
  const groups = [];
  for (const f of S.filters) {
    const c = cond(D, S, f);
    if (!c) { if (f.col && !['null', 'nn'].includes(f.op)) W.push(`Filter on ${f.col} has no value and was left out.`); continue; }
    if (f.conn === 'OR' && groups.length) groups[groups.length - 1].push(c); else groups.push([c]);
  }
  for (const g of groups) wh.push(g.length > 1 ? '(\n        ' + g.join('\n     OR ') + '\n       )' : g[0]);
  if (wh.length) lines.push(' WHERE ' + wh.join('\n   AND '));
  lines.push(...tail);
  let sql = lines.join('\n');
  const n = parseInt(S.lim, 10);
  if (n > 0) {
    if (S.lims === 'fetch') sql += `\n FETCH FIRST ${n} ROWS ONLY`;
    else sql = `SELECT *\n  FROM (\n${sql.split('\n').map(l => '    ' + l).join('\n')}\n       )\n WHERE ROWNUM <= ${n}`;
  }
  if (S.semi) sql += ';';
  if (S.date.p === 'none' || !dc) W.push('No date range is set, so the query reads the whole table. On large tables this can be slow.');
  if (S.tables.some(t => D.isView(t.name))) W.push('A selected table is a view or archive (every column marked key 5 in the data tables). Check that your CMOS role can query it.');
  if (S.filters.some(f => ['micap', 'haz', 'rep'].includes(f.flag))) W.push("Indicator flags match the value 'Y'. If your site's data uses another value, edit that filter.");
  if (S.filters.some(f => f.flag === 'cls')) W.push("Classified means security class is set and is not 'U' (unclassified). Check the codes your site uses.");
  if (S.filters.some(f => f.flag === 'ns') && b.name === 'SHP_ITEM') W.push('Not shipped means the TCN has no movement document in the movement register, or that document has no released-to-carrier date.');
  return {sql, W};
}

/* Splits SQL into highlighted tokens: [kind, text], kind one of kw, fn, st, nu or ''. */
export function tokenize(s) {
  const out = []; const re = /('(?:[^']|'')*')|\b(SELECT|DISTINCT|FROM|LEFT|INNER|JOIN|ON|AND|OR|WHERE|ORDER|GROUP|BY|ASC|DESC|FETCH|FIRST|ROWS|ONLY|AS|IS|NOT|NULL|IN|LIKE|HAVING)\b|\b(TO_DATE|TO_CHAR|COUNT|ROWNUM|SUM|AVG|MIN|MAX|ROUND|TRUNC|ADD_MONTHS|NULLIF|ROLLUP|OVER)\b|(\b\d+\b)/g;
  let last = 0, m;
  while ((m = re.exec(s))) {
    if (m.index > last) out.push(['', s.slice(last, m.index)]);
    out.push([m[1] ? 'st' : m[2] ? 'kw' : m[3] ? 'fn' : 'nu', m[0]]);
    last = re.lastIndex;
  }
  if (last < s.length) out.push(['', s.slice(last)]);
  return out;
}
