"""Build src/Components/Inbound/cthCodes.json and inqCodes.json from the Supply Quick Reference Data workbook.

Usage: python3 -I scripts/build_cth_codes.py "/path/to/Supply Quick Reference Data 4.12.xlsm"

Reads only cell values (no macros run) with the standard library, and keeps only the
code tables the CTH decoder needs. Re-run it when a new edition of the workbook comes out.
"""
import json
import os
import re
import sys
import xml.etree.ElementTree as ET
import zipfile

NS = {'m': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main',
      'r': 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'}
OUT = os.path.join(os.path.dirname(__file__), '..', 'src', 'Components', 'Inbound', 'cthCodes.json')
INQ_OUT = os.path.join(os.path.dirname(__file__), '..', 'src', 'Components', 'Inbound', 'inqCodes.json')


def load(path):
    z = zipfile.ZipFile(path)
    strings = []
    if 'xl/sharedStrings.xml' in z.namelist():
        for si in ET.fromstring(z.read('xl/sharedStrings.xml')).findall('m:si', NS):
            strings.append(''.join(t.text or '' for t in si.iter('{%s}t' % NS['m'])))
    book = ET.fromstring(z.read('xl/workbook.xml'))
    rels = {r.get('Id'): r.get('Target') for r in ET.fromstring(z.read('xl/_rels/workbook.xml.rels'))}
    sheets = {}
    for s in book.find('m:sheets', NS):
        target = rels[s.get('{%s}id' % NS['r'])].lstrip('/')
        target = target if target.startswith('xl/') else 'xl/' + target
        rows = []
        for r in ET.fromstring(z.read(target)).find('m:sheetData', NS):
            row = {}
            for c in r:
                v, t = c.find('m:v', NS), c.get('t')
                if t == 'inlineStr':
                    val = ''.join(x.text or '' for x in c.iter('{%s}t' % NS['m']))
                elif v is None:
                    continue
                else:
                    val = strings[int(v.text)] if t == 's' else v.text
                val = clean(val)
                if val:
                    row[re.match(r'[A-Z]+', c.get('r')).group()] = val
            if row:
                rows.append(row)
        sheets[s.get('name').strip()] = rows
    return sheets


def clean(s):
    s = s.replace('lnsulat', 'Insulat')
    s = s.replace('‐', '-').replace('‑', '-').replace('–', '-').replace('—', '-').replace('―', '-')
    s = s.replace('‘', "'").replace('’', "'").replace('“', '"').replace('”', '"').replace('‑', '-')
    return re.sub(r'\s+', ' ', s.replace('\xa0', ' ')).strip()


def source(rows):
    return next((v for v in rows[0].values() if v != 'Home'), '') if rows else ''


def table(rows, key='A', fields=('B',), code=r'^[A-Z0-9]{1,4}$', strip='*'):
    out = {}
    for r in rows:
        k = r.get(key, '').strip(strip).strip()
        if not re.match(code, k) or not any(r.get(f) for f in fields):
            continue
        out.setdefault(k, []).append([r.get(f, '') for f in fields])
    return out


AFI_24_203 = {
    '1SI': 'DAFI 24-602V2, para A9.5.1.2',
    ('REC', 'Bin Notice'): 'DAFI 24-602V2, paras A9.4.4 and A9.6',
    ('REC', 'Receipt'): 'DAFI 24-602V2, Attachment 9, para A9.4 (Table A9.2)',
    ('REC', 'Local Purchase Receiving Document'): 'DAFI 24-602V2, para A9.8.1.2 (Table A9.5)',
    ('REC', 'Notice To Stock'): 'DAFI 24-602V2, para A9.6 (Table A9.3)',
    ('REC', 'Due-In Cancellation Request'): 'DAFI 24-602V2, Attachment 9; AFH 23-123 V1, Table 2.110 (REC TEX E)',
    'DRA': "ILS-S User's Manual App 12, para 3.3.1.3.1",
    'DRB': "ILS-S User's Manual App 12, para 3.3.1.3.3",
    'DRF': "ILS-S User's Manual App 12, para 3.3.1.3.2",
    'DXB': "ILS-S User's Manual App 12, para 3.3.1.4.2",
}


def main(path):
    S = load(path)
    tric = {}
    for r in S['39.TRIC']:
        raw, title = r.get('A', ''), r.get('B', '')
        if not title or not re.match(r'^[A-Z0-9*]{1,3}([,\s]+[A-Z0-9*]{1,3})*,?$', raw):
            continue
        for code in [c for c in re.split(r'[,\s]+', raw) if c]:
            entry = [title, re.sub(r'(\w)- (\w)', r'\1-\2', r.get('C', '')), r.get('D', '')]
            if entry not in tric.setdefault(code, []):
                tric[code].append(entry)
    # AFI 24-203 was superseded by DAFI 24-602V2 (20 Dec 2023); MRA moved to the ILS-S User's Manual App 12 (Sep 2025).
    for code, entries in tric.items():
        for e in entries:
            if e[1].strip() == 'AFI 24-203':
                e[1] = AFI_24_203.get((code, e[0]), AFI_24_203.get(code, 'DAFI 24-602V2, Attachment 9 (replaced AFI 24-203)'))
    ttpc = {k: v[0] for k, v in table(S['38.TTPC'], fields=('B', 'C'), code=r'^[0-9][A-Z0-9]$').items()}
    errcd = {k: v[0] for k, v in table(S['14.ERRCD Cd'], fields=('B', 'C', 'D', 'E', 'F', 'G'), code=r'^(X[BDF][123]|N[DF])$').items()}
    org = []
    for r in S['23.Org Codes']:
        a = r.get('A', '')
        m = re.search(r'Organization Codes? (\d{3})(?:-(\d{3}))?', a) or re.match(r'^(\d{1,3})(?:-(\d{3}))?(?:\s|$)', a)
        if m and r.get('B'):
            lo = int(m.group(1)); hi = int(m.group(2) or m.group(1))
            org.append([lo, hi, r['B']])
    data = {
        'source': os.path.basename(path),
        'tables': {
            'tric': source(S['39.TRIC']), 'ttpc': source(S['38.TTPC']), 'errcd': source(S['14.ERRCD Cd']),
            'ciic': source(S['7.CIIC']), 'fsc': source(S['17.FSCs']), 'shop': source(S['32.Shop Cd']),
            'org': source(S['23.Org Codes']), 'freeze': source(S['74. Freeze Code List']),
            'activity': source(S['1. Activity Cd']),
        },
        'activity': {k: v[0][0] for k, v in table(S['1. Activity Cd'], code=r'^[A-Z]$').items()},
        'tric': tric,
        'ttpc': ttpc,
        'errcd': errcd,
        'ciic': {k: [x[0] for x in v] for k, v in table(S['7.CIIC'], code=r'^[A-Z0-9]$').items()},
        'fsc': {k: v[0][0] for k, v in table(S['17.FSCs'], code=r'^\d{4}$').items()},
        'shop': {k: v[0][0] for k, v in table(S['32.Shop Cd'], code=r'^[A-Z0-9]{2}$').items()},
        'org': org,
        'freeze': {k: v[0][0] for k, v in table(S['74. Freeze Code List'], code=r'^[A-Z]$').items()},
    }
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'), sort_keys=True)
    print(f"Wrote {os.path.relpath(OUT)}: {len(tric)} TRICs, {len(data['ttpc'])} TTPCs, {len(data['errcd'])} ERRCDs, "
          f"{len(data['ciic'])} CIICs, {len(data['fsc'])} FSCs, {len(data['shop'])} shop codes, {len(org)} org code ranges, "
          f"{len(data['freeze'])} freeze codes, {len(data['activity'])} activity codes, {os.path.getsize(OUT) // 1024} KB")

    inq(S, path)


def multi(rows, key='A', text='B', code=r'^[A-Z0-9/]{1,3}$', start=0, stop=None):
    """Code tables where an entry's text runs on in the rows below it (no code in the key column)."""
    out, last = {}, None
    for r in rows[start:stop]:
        k = r.get(key, '').strip().rstrip('#').strip()
        if re.match(code, k):
            last = k
            if r.get(text):
                out[k] = r[text].rstrip(' #')
        elif last and not k and r.get(text):
            out[last] = (out.get(last, '') + ' ' + r[text]).strip()
    return out


def first_sentences(text, n=2):
    """The first sentence or two of a long explanation, without a leading "(1)"."""
    text = re.sub(r'^\(1\)\s*', '', text).split(' (2)')[0]
    return ' '.join(re.split(r'(?<=\.)\s+', text)[:n])


def inq(S, path):
    retr = S['20. Inq-retrv Cd']
    split = next(i for i, r in enumerate(retr) if 'Table 4.11' in r.get('A', ''))
    tlf, tlf_long = {}, {}
    req = ''
    for r in S['47. TLF']:
        if re.match(r'^[A-E]$', r.get('F', '')):
            req = r.get('B') or req
            tlf[r['F']] = f"{req}; automatic deletion: {r.get('C', '')}; sustainment: {r.get('D', '')}" + (f"; reorder point: {r['E']}" if r.get('E') else '')
        if re.match(r'^[A-E]$', r.get('B', '')) and r.get('C'):
            tlf_long[r['B']] = r['C']
    ljc_rows = S['80.  LJC, LAF, LAC']
    approval_at = next(i for i, r in enumerate(ljc_rows) if 'Table 2.31' in r.get('A', ''))
    spc_rows = S['46. SPC']
    head = spc_rows[3]
    spc = {}
    for r in spc_rows[4:24]:
        c = r.get('A', '')
        when = next((head[k] for k in 'BCDEFG' if r.get(k) == 'x'), '').replace('Initail', 'Initial')
        spc[c] = (f"Assigned when: {when}. Downgraded over time if no demand: {r.get('H', '')}" +
                  (f" (after {r['I']} days since the last demand)" if r.get('I', 'N/A') != 'N/A' else '') +
                  f". MACR edit bypassed: {r.get('J', '')}. Funded requirement cards: {r.get('K', '')}.")
    xcs = {}
    for r in S['77. Excess Cause Id']:
        m = re.match(r'^(\w)\((.)\)$', r.get('A', ''))
        if m and r.get('C'):
            xcs[m.group(1)] = xcs[m.group(2)] = r['C'] + (f" ({r['B']})" if r.get('B') else '')
    qup = {}
    for r in S['26.QUP'][2:]:
        for a, b in (('A', 'B'), ('C', 'D')):
            if r.get(a):
                qup[r[a]] = r.get(b, '')
    qup['0'] = 'Multiple (recognized by application programs as 001)'
    shelf = {}
    for r in S['30.Shelf Life Cd'][3:29]:
        for col, kind in (('C', 'Type I, not extendible'), ('E', 'Type II, extendible')):
            v = r.get(col, '').replace(' (zero)', '')
            if re.match(r'^[A-Z0-9]$', v):
                shelf[v] = r['A'] if v == '0' else f"{r['A']} ({kind})"
    data = {
        'source': os.path.basename(path),
        'tables': {k: source(S[v]) for k, v in {
            'retrieval': '20. Inq-retrv Cd', 'detail': '21.Inq-Det No.', 'aac': '2. AACs', 'budget': '6.Budget Cd',
            'adviceAf': '3.Adv Cd-IntraAF', 'adviceReq': '4.Adv Cd-Requis', 'eex': '13.EEX', 'iex': '19.IEX', 'rex': '28. REX',
            'sex': '31.SEX code', 'pmic': '24.PMIC', 'hmic': '18.HMIC', 'qup': '26.QUP', 'shelf': '30.Shelf Life Cd',
            'signal': '33. Signal Cd', 'tcc': '36.TCC', 'demil': '85. DEMIL Codes', 'typeRecord': '65. Type Record Code',
            'status': '34.Status-Requis', 'mode': '22.Mod of Shp', 'cond': '8.Cond Cd', 'demand': '10.Dmd Cd',
        }.items()},
        'retrievalItem': {r['A']: r['B'] for r in retr[2:split] if r.get('A') and r.get('B')},
        'retrievalDetail': {r['A']: r['B'] for r in retr[split + 2:] if r.get('A') and r.get('B')},
        'detail': {r['B']: [r['A'], r.get('C', '')] for r in S['21.Inq-Det No.'] if re.match(r'^\d{3}$', r.get('B', ''))},
        'typeRecord': multi(S['65. Type Record Code'], code=r'^[A-Z0-9]$', start=4),
        'aac': {k: v.split('. ')[0] if len(v) > 160 else v for k, v in multi(S['2. AACs'], code=r'^[A-Z]$', start=3).items()},
        'budget': {r['A']: [r.get('B', ''), r.get('C', ''), r.get('D', '')] for r in S['6.Budget Cd'][3:] if re.match(r'^[A-Z0-9]$', r.get('A', ''))},
        'advice': {**multi(S['3.Adv Cd-IntraAF'], code=r'^[0-9][A-Z0-9]$'), **multi(S['4.Adv Cd-Requis'], code=r'^[0-9][A-Z0-9]$')},
        'eex': multi(S['13.EEX'], text='C', code=r'^[A-Z0-9]$', start=3),
        'iex': multi(S['19.IEX'], text='C', code=r'^[A-Z0-9]$', start=2),
        'rex': multi(S['28. REX'], text='C', code=r'^[A-Z0-9]$', start=3),
        'sex': multi(S['31.SEX code'], text='C', code=r'^[A-Z0-9]$', start=3),
        'pmic': multi(S['24.PMIC'], code=r'^[A-Z]$', start=2),
        'hmic': multi(S['18.HMIC'], code=r'^[A-Z]$', start=2, stop=6),
        'qup': qup,
        'shelf': shelf,
        'signal': {r['B']: r['C'] for r in S['33. Signal Cd'] if r.get('A') == 'Axx' and r.get('B')},
        'tcc': {r['A']: [r.get('B', ''), r.get('C', '')] for r in S['36.TCC'] if re.match(r'^[A-Z0-9]$', r.get('A', ''))},
        'demil': multi(S['85. DEMIL Codes'], code=r'^[A-Z0-9]$', start=3),
        'spc': spc,
        'tlf': tlf,
        'tlfLong': tlf_long,
        'ljc': {r['A']: r['B'] for r in ljc_rows[4:approval_at] if re.match(r'^[A-Z0-9]$', r.get('A', '')) and r.get('B')},
        'approval': {r['A']: r['B'] for r in ljc_rows[approval_at:] if re.match(r'^[A-Z]$', r.get('A', '')) and r.get('B')},
        'xcs': xcs,
        'srd': {r['A']: [r.get('B', ''), r.get('E', '')] for r in S['45. SRD'][2:] if re.match(r'^[A-Z0-9]{3}$', r.get('A', ''))},
        'status': {k: first_sentences(v) for k, v in multi(S['34.Status-Requis'], code=r'^[A-Z0-9]{2}$', start=2).items()},
        'mode': {r['A']: r['B'] for r in S['22.Mod of Shp'][3:] if re.match(r'^[A-Z0-9]$', r.get('A', '')) and r.get('B')},
        'cond': {r['A']: [r.get('B', '').capitalize(), first_sentences(r.get('C', ''), 1)] for r in S['8.Cond Cd'][3:] if re.match(r'^[A-Z]$', r.get('A', ''))},
        'demand': {c.strip(): [r['B'].capitalize().replace('- ', '-'), first_sentences(r.get('C', '').replace('Description: ', ''), 1)]
                   for r in S['10.Dmd Cd'][3:] if r.get('B') and re.match(r'^[A-Z](, [A-Z])*$', r.get('A', '')) for c in r['A'].split(',')},
    }
    with open(INQ_OUT, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'), sort_keys=True)
    print(f"Wrote {os.path.relpath(INQ_OUT)}: " + ', '.join(f"{len(v)} {k}" for k, v in data.items() if isinstance(v, dict) and k != 'tables')
          + f", {os.path.getsize(INQ_OUT) // 1024} KB")


if __name__ == '__main__':
    main(sys.argv[1])
