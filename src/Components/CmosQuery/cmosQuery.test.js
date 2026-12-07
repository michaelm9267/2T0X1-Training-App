import { render, screen, within, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import schema from './schema.json';
import { PRESETS, FLAGS, applyPreset, buildSql, createDictionary, datePreset, flagAvail, removeTable, restore, searchTables, setBase, setFlag, tokenize } from './queryLogic';
import ToolsCenter from '../Tools/ToolsCenter';

const D = createDictionary(schema);
const NOW = new Date(2026, 11, 6);
const preset = name => applyPreset(D, PRESETS.find(p => p.n === name), NOW);

beforeEach(() => window.localStorage.clear());

test('every ready query builds against the dictionary with all its tables joined', () => {
  for (const p of PRESETS) {
    const S = applyPreset(D, p, NOW);
    const { sql, W } = buildSql(D, S);
    expect(sql).toMatch(new RegExp(`FROM ${p.t} t1`));
    expect(W.join(' ')).not.toMatch(/no join condition|has no value|too high|not a number|needs a column/);
    expect(S.agg.m).toHaveLength(p.sum ? p.sum.m.length : 1);
    for (const f of p.flags || []) expect(S.filters.some(x => x.flag === f)).toBe(true);
  }
});

test('MICAPs or TP1s shipped joins the indicator and movement tables and groups the OR filters', () => {
  const S = preset('MICAPs or TP1s shipped');
  expect(S.tables.map(t => t.name)).toEqual(expect.arrayContaining(['SHP_ITEM', 'SHP_IND', 'MOVE_REG']));
  const { sql } = buildSql(D, S);
  expect(sql).toMatch(/\(\n\s+t\d\.MICAP_IND = 'Y'\n\s+OR t1\.TRANS_PRIORITY = 1\n\s+\)/);
  expect(sql).toContain("RELEASED_TO_CARRIER_DATE >= TO_DATE('2026-11-07','YYYY-MM-DD')");
  expect(sql).toContain("RELEASED_TO_CARRIER_DATE <  TO_DATE('2026-12-06','YYYY-MM-DD') + 1");
  expect(sql).toMatch(/FETCH FIRST 1000 ROWS ONLY$/);
});

test('not-shipped backlog drops the date limit and warns it reads the whole table', () => {
  const S = preset('All not shipped');
  const { sql, W } = buildSql(D, S);
  expect(sql).toMatch(/RELEASED_TO_CARRIER_DATE IS NULL/);
  expect(sql).not.toMatch(/TO_DATE/);
  expect(W.join(' ')).toMatch(/No date range is set/);
  expect(sql).toMatch(/ORDER BY t1\.TRANS_PRIORITY ASC/);
});

test('values are quoted safely, lists become IN, and ROWNUM wraps the query', () => {
  let S = preset('Items received');
  S = { ...S, dodaac: 'fb5294', owner: 'cmos.', lims: 'rownum', lim: '50', semi: true,
    filters: [{ col: 't1.CONSIGNEE_DODAAC', op: 'in', val: "fb5294, o'brien", conn: 'AND' }, { col: 't1.TCN_PIECES', op: '>', val: '3', conn: 'AND' }] };
  const { sql } = buildSql(D, S);
  expect(sql).toContain("t1.ACCESS_DODAAC = 'FB5294'");
  expect(sql).toContain("t1.CONSIGNEE_DODAAC IN ('FB5294', 'O''BRIEN')");
  expect(sql).toContain('FROM CMOS.INB_ITEM t1');
  expect(sql).toMatch(/^SELECT \*\n {2}FROM \(\n/);
  expect(sql).toMatch(/WHERE ROWNUM <= 50;$/);
});

test('removing a table removes the tables joined through it and their filters', () => {
  let S = preset('MICAPs shipped');
  const ind = S.tables.find(t => t.name === 'SHP_IND').alias;
  S = removeTable(D, S, ind);
  expect(S.tables.some(t => t.name === 'SHP_IND')).toBe(false);
  expect(S.filters.some(f => f.col.startsWith(ind + '.'))).toBe(false);
});

test('flags only apply to tables that carry the column, and toggle off cleanly', () => {
  let S = setBase(D, preset('MICAPs shipped'), 'CARRIER');
  expect(flagAvail(D, S, FLAGS.find(f => f.k === 'micap'))).toBe(false);
  S = setBase(D, S, 'SHP_ITEM');
  S = setFlag(D, S, 'tp1', true);
  expect(S.filters).toHaveLength(1);
  S = setFlag(D, S, 'tp1', false);
  expect(S.filters).toHaveLength(0);
});

test('table search finds tables by column name and suggests keyed joins', () => {
  const S = preset('Items received');
  expect(searchTables(D, S, 'REPSHIP_OVERDUE', false).length).toBeGreaterThan(0);
  const joins = searchTables(D, S, '', true);
  expect(joins.some(o => o.n === 'INB_IND' && o.rel)).toBe(true);
});

test('fiscal-year date range runs 1 Oct to today', () => {
  const S = datePreset(preset('Items received'), 'fy', NOW);
  expect([S.date.from, S.date.to]).toEqual(['2026-10-01', '2026-12-06']);
  const L = datePreset(S, 'lfy', NOW);
  expect([L.date.from, L.date.to]).toEqual(['2025-10-01', '2026-09-30']);
});

test('saved state with an unknown table is ignored', () => {
  expect(restore(D, { tables: [{ name: 'NOPE' }] })).toBeNull();
  expect(restore(D, preset('Shipment history')).tables[0].name).toBe('CON_HIST');
});

test('tokenize keeps every character of the SQL', () => {
  const { sql } = buildSql(D, preset('Hazmat shipped'));
  expect(tokenize(sql).map(t => t[1]).join('')).toBe(sql);
});

test('the Tools tab opens the CMOS Query Builder and a ready query changes the SQL', async () => {
  render(<ToolsCenter />);
  expect(screen.getByRole('heading', { name: 'CMOS Query Builder' })).toBeInTheDocument();
  const sqlBox = await screen.findByTestId('cmos-sql');
  expect(sqlBox.textContent).toMatch(/FROM SHP_ITEM t1/);
  const ready = screen.getByRole('navigation', { name: 'Ready queries' });
  userEvent.click(within(ready).getByRole('button', { name: 'Open frustrated cargo' }));
  expect(screen.getByTestId('cmos-sql').textContent).toMatch(/FROM FRUS_CRG t1[\s\S]*DATE_CLEARED IS NULL/);
  fireEvent.click(screen.getByLabelText('End with a semicolon'));
  expect(screen.getByTestId('cmos-sql').textContent).toMatch(/;$/);
  expect(JSON.parse(window.localStorage.getItem('transitiq.cmosQuery')).tables[0].name).toBe('FRUS_CRG');
});

test('summary ready queries count each TCN once and total weight, with a rollup by month', () => {
  const S = preset('Shipments per month this FY');
  const { sql, W } = buildSql(D, S);
  expect(sql).toContain("TO_CHAR(t2.RELEASED_TO_CARRIER_DATE,'YYYY-MM') AS BY_MONTH");
  expect(sql).toContain('COUNT(DISTINCT t1.TCN) AS TCN_COUNT');
  expect(sql).toContain('SUM(t1.TCN_WT) AS TOTAL_TCN_WT');
  expect(sql).toMatch(/GROUP BY ROLLUP\(TO_CHAR\(t2\.RELEASED_TO_CARRIER_DATE,'YYYY-MM'\)\)\n ORDER BY BY_MONTH/);
  expect(sql).toContain("TO_DATE('2026-10-01','YYYY-MM-DD')");
  expect(W.join(' ')).not.toMatch(/too high/);
});

test('every summary measure builds, and percent of total uses the first count', () => {
  let S = preset('Items received');
  S = { ...S, mode: 'summary', agg: { by: [{ col: 't1.MODE_CODE', b: '' }, { col: 't2.MOVEMENT_DOC_RECEIPT_DATE', b: 'fy' }], pct: true, total: false, sort: 'measure',
    m: [{ fn: 'rows' }, { fn: 'key' }, { fn: 'distinct', col: 't1.CONSIGNEE_DODAAC' }, { fn: 'sum', col: 't1.TCN_CUBE' }, { fn: 'avg', col: 't1.TCN_WT' }, { fn: 'min', col: 't2.MOVEMENT_DOC_RECEIPT_DATE' }, { fn: 'max', col: 't1.TCN_PIECES' }] } };
  const { sql } = buildSql(D, S);
  expect(sql).toMatch(/^SELECT t1\.MODE_CODE,\n {7}'FY' \|\| TO_CHAR\(ADD_MONTHS\(t2\.MOVEMENT_DOC_RECEIPT_DATE,3\),'YYYY'\) AS FISCAL_YEAR,/);
  for (const part of ['COUNT(*) AS ROW_COUNT', 'COUNT(DISTINCT t1.CONSIGNEE_DODAAC) AS DISTINCT_CONSIGNEE_DODAAC', 'ROUND(AVG(t1.TCN_WT),2) AS AVG_TCN_WT', 'MIN(t2.MOVEMENT_DOC_RECEIPT_DATE) AS MIN_MOVEMENT_DOC_RECEIPT_DATE', 'MAX(t1.TCN_PIECES) AS MAX_TCN_PIECES',
    'ROUND(100 * COUNT(*) / NULLIF(SUM(COUNT(*)) OVER (), 0), 1) AS PCT_OF_TOTAL', ' ORDER BY ROW_COUNT DESC']) expect(sql).toContain(part);
});

test('summing a text column is refused, and a piece-level join warns that totals inflate', () => {
  let S = preset('Hazmat shipped');
  S = { ...S, mode: 'summary', agg: { ...S.agg, by: [], m: [{ fn: 'key' }, { fn: 'sum', col: 't1.TCN' }, { fn: 'sum', col: 't1.TCN_WT' }] } };
  const { sql, W } = buildSql(D, S);
  expect(sql).not.toContain('SUM(t1.TCN)');
  expect(sql).not.toMatch(/GROUP BY|ORDER BY/);
  expect(W.join(' ')).toMatch(/t1\.TCN is not a number column/);
  expect(W.join(' ')).toMatch(/HAZ_TCN can match several rows/);
});

test('a saved state from the old count checkbox still loads', () => {
  const old = { ...preset('Shipment history'), count: true };
  delete old.mode; delete old.agg;
  const S = restore(D, old);
  expect(S.mode).toBe('rows');
  expect(S.count).toBeUndefined();
  expect(S.agg.m).toEqual([{ fn: 'key', col: '' }]);
});

test('Count and total in the Tools tab switches to a summary and quick breakouts apply', async () => {
  render(<ToolsCenter />);
  await screen.findByTestId('cmos-sql');
  userEvent.click(screen.getByRole('button', { name: 'Count and total' }));
  expect(screen.getByTestId('cmos-sql').textContent).toMatch(/^SELECT COUNT\(DISTINCT t1\.TCN\) AS TCN_COUNT\n/);
  userEvent.click(screen.getByRole('button', { name: 'By mode' }));
  userEvent.click(screen.getByRole('button', { name: 'Add pieces, weight and cube totals' }));
  const sql = screen.getByTestId('cmos-sql').textContent;
  expect(sql).toMatch(/GROUP BY t1\.MODE_CODE/);
  expect(sql).toContain('SUM(t1.TCN_WT) AS TOTAL_TCN_WT');
});
