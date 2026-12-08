"""Build src/Components/Inbound/rejects.json from ILS-S User's Manual Appendix 13, Chapter 7
(Reject and Management Notices; was AFH 23-123 Vol 2 Pt 2 Ch 7).

Usage:
  python3 -I scripts/build_rejects.py "/path/Appendices 11-15 Combined.pdf"   # extract + parse
  python3 -I scripts/build_rejects.py --text ch7.txt                          # parse a saved extraction

Chapter 7 sits on combined-PDF pages 1782-2154 (Appendix 13 page = combined page - 970).
pypdf's layout mode keeps whole words; runs of spaces are collapsed.
"""
import json, os, re, sys

FIRST, LAST = 1782, 2154      # combined PDF pages holding Chapter 7
APP_OFFSET = 970              # App 13 page number = combined page - 970
OUT = os.path.join(os.path.dirname(__file__), '..', 'src', 'Components', 'Inbound', 'rejects.json')

SECTIONS = {  # paragraph prefix -> group shown in the app
    '29': 'Numbered rejects (000-999)',
    '30': 'F-series (file maintenance)',
    '31': 'I-series',
    '32': 'R-series',
    '33': 'S-series (console operator)',
    '36': 'P-series (personal computer programs)',
}

HEAD = re.compile(r'^7\.(29|30|31|32|33|36)\.1\.(\d+)\.\s*([A-Z]?\d{3})(?:\s*THROUGH\s*[A-Z]?\d{3})?\s*(.*)$')
ANY_PARA = re.compile(r'^7\.\d+\.(?:\d+\.)*\s')
LABEL = re.compile(r'\b(ACTION|FORMAT|TRIC|DISTRIBUTION|Note|NOTE|Notes)\s*:')
STARTS = re.compile(r'^(Distribution\s*:|Figure 7\.\d+\.|\d{1,2}\.\s|[a-z]\.\s|\(\d+\)\s|ACTION\s*:|FORMAT\s*:|TRIC\s*:|DISTRIBUTION\s*:|Notes?\s*:|NOTE\s*:|Line \d+\s*:|Table 7\.\d+\.)')


def extract(pdf):
    import pypdf
    r = pypdf.PdfReader(pdf)
    out = []
    for i in range(FIRST - 1, LAST):
        t = r.pages[i].extract_text(extraction_mode='layout')
        t = '\n'.join(re.sub(r'\s{2,}', ' ', l).strip() for l in t.split('\n'))
        out.append(f'\n@@PAGE {i + 1}\n{t}')
    return ''.join(out)


def lines_with_pages(text):
    """Drop the running page header; yield (combined page, line)."""
    page, skip = FIRST, 0
    for l in text.split('\n'):
        if l.startswith('@@PAGE '):
            page, skip = int(l[7:]), 2
            continue
        if skip and (l.startswith('Document:') or l.startswith('Appendix 13')):
            skip -= 1
            continue
        yield page, l


def tidy(s):
    s = re.sub(r'(\w)- (?=\w)', r'\1-', s)          # "on- hand" -> "on-hand", "52- 53" -> "52-53"
    s = re.sub(r'\s+([,.;:])(?=\s|$)', r'\1', s)
    s = s.replace('See , ', 'See ').replace('see , ', 'see ')
    return re.sub(r'\s{2,}', ' ', s).strip()


def is_trics(tok):
    return all(re.fullmatch(r'[A-Z0-9*]{2,4}|\(?[A-Z0-9]{1,3}\)?|ALL|OTHERS?', p) for p in tok.split('/') if p) and any(ch.isdigit() or ch.isupper() for ch in tok)


def parse_table(rows):
    """Distribution tables: 'Section name   TRIC/TRIC'. Continuation lines extend the previous row."""
    out = []
    for r in rows:
        if not r or re.match(r'^(Section|Office|Distribution)\b.*\b(TRIC|DIC)', r):
            continue
        parts = r.rsplit(' ', 1)
        if len(parts) == 2 and is_trics(parts[1]) and not parts[1].isalpha() or (len(parts) == 2 and re.fullmatch(r'[A-Z0-9/]{3,}', parts[1]) and '/' in parts[1]):
            out.append([parts[0], parts[1]])
        elif re.fullmatch(r'[A-Z0-9/*]+', r) and out:
            out[-1][1] += r if out[-1][1].endswith('/') else '/' + r
        elif len(parts) == 2 and re.fullmatch(r'[A-Z0-9]{3}', parts[1]):
            out.append([parts[0], parts[1]])
        elif out:
            out[-1][0] += ' ' + r
        else:
            out.append([r, ''])
    return [[tidy(a), b] for a, b in out]


def split_head(text):
    """Heading text -> (kind, title, who code, who words, rest of the body that started on the heading)."""
    m = LABEL.search(text)
    # A "NOTE:" right after the distribution code names the office in words; it is part of the heading.
    head, rest = text, ''
    while m:
        if m.group(1) == 'NOTE' and re.match(r'\s*:?\s*[A-Z /&-]+', text[m.end():]) and not re.search(r'ACTION|FORMAT', text[m.end():m.end() + 3]):
            n = LABEL.search(text, m.end())
            head, rest = (text[:n.start()], text[n.start():]) if n else (text, '')
            break
        head, rest = text[:m.start()], text[m.start():]
        break
    kind = ''
    km = re.match(r'^(REJ|MGT)\b\s*[-–]?\s*(.*)$', head)
    if km:
        kind, head = km.group(1), km.group(2)
    who_words = ''
    nm = re.search(r'\bNOTE\s*:\s*(.*)$', head)
    if nm:
        who_words, head = nm.group(1).strip(), head[:nm.start()]
    who = ''
    wm = re.search(r'\s[-–]\s*((?:INITIATOR|ORIGINATOR|LG[A-Z/ ]+|SEE TABLE[^–]*|[A-Z]{4,}(?:/[A-Z]+)*))\s*$', head)
    if wm and not re.search(r'\d', wm.group(1)):
        who, head = wm.group(1).strip(), head[:wm.start()]
    else:
        wm = re.search(r'[–]\s*([A-Z][A-Z/ ]+)$', head)
        if wm:
            who, head = wm.group(1).strip(), head[:wm.start()]
    return kind, tidy(head).rstrip(' -–'), who, tidy(who_words), rest


def blocks_from(lines):
    """Reflow PDF lines into blocks: [type, text] with type p | li | note | label | table (text = [title, rows])."""
    blocks, cur, table = [], None, None
    for l in lines:
        if not l.strip():
            if table is not None and table[1]:
                pass  # blank lines inside a table are layout noise
            continue
        if table is not None:
            if STARTS.match(l) and not l.startswith('Table 7.'):
                blocks.append(['table', [table[0], parse_table(table[1])]])
                table = None
            elif l.startswith('Table 7.'):
                blocks.append(['table', [table[0], parse_table(table[1])]])
                table = [tidy(l), []]
                continue
            else:
                table[1].append(l)
                continue
        if l.startswith('Table 7.'):
            cur = None
            table = [tidy(l), []]
            continue
        lm = re.match(r'^(ACTION|FORMAT|TRIC|DISTRIBUTION)\s*:\s*(.*)$', l)
        if lm:
            blocks.append(['label', lm.group(1)])
            cur = ['p', lm.group(2)] if lm.group(2) else None
            if cur:
                blocks.append(cur)
            continue
        nm = re.match(r'^(Notes?|NOTE)\s*:\s*(.*)$', l)
        if nm:
            cur = ['note', nm.group(2)]
            blocks.append(cur)
            continue
        if re.match(r'^(\d{1,2}\.|[a-z]\.|\(\d+\)|Line \d+\s*:)\s', l):
            cur = ['li', l]
            blocks.append(cur)
            continue
        if cur is None:
            cur = ['p', l]
            blocks.append(cur)
        else:
            cur[1] += ' ' + l
    if table is not None:
        blocks.append(['table', [table[0], parse_table(table[1])]])
    out = []
    for t, x in blocks:
        if t == 'table':
            if x[1]:
                out.append([t, x])
            continue
        x = tidy(x) if isinstance(x, str) else x
        if x:
            out.append([t, x])
    # A label with nothing after it before the next label is dropped.
    return [b for i, b in enumerate(out) if not (b[0] == 'label' and (i + 1 == len(out) or out[i + 1][0] == 'label'))]


def inline_labels(blocks):
    """'... text ACTION: do this' inside a paragraph -> split so the label stands alone."""
    out = []
    for t, x in blocks:
        if t in ('p', 'note', 'li') and isinstance(x, str):
            parts = re.split(r'\s(ACTION|FORMAT|DISTRIBUTION)\s*:\s*', x)
            if len(parts) > 1:
                if parts[0].strip():
                    out.append([t, parts[0].strip()])
                for i in range(1, len(parts), 2):
                    out.append(['label', parts[i]])
                    if parts[i + 1].strip():
                        out.append(['p', parts[i + 1].strip()])
                continue
        out.append([t, x])
    return out


def parse(text):
    entries, cur = [], None
    for page, l in lines_with_pages(text):
        m = HEAD.match(l)
        if m:
            sec, n, code, rest = m.groups()
            cur = {'sec': sec, 'para': f'7.{sec}.1.{n}', 'code': code, 'page': page, 'raw': [rest], 'range': 'THROUGH' in l}
            entries.append(cur)
            continue
        if cur is not None and l.startswith(cur['para'] + '.'):
            # A sub-paragraph of this entry (7.29.1.99.1. Distribution:) is part of it.
            sub = re.sub(r'^[\d.]+\s*', '', l)
            if not re.fullmatch(r'Distribution\s*:', sub):  # a bare heading; its figure follows
                cur['raw'].append(sub)
            continue
        if ANY_PARA.match(l) or l.startswith('7.34.') or l.startswith('7.35.'):
            cur = None
            continue
        if cur is not None:
            l = re.sub(r'(READINESS|SERVICE|CONTROL|MANAGEMENT|MAINTENANCE|FLIGHT|STORAGE)(ACTION|FORMAT)\s*:', r'\1 \2:', l)
            fm = re.match(r'^Figure (7\.\d+)\.\s*(.*?)\.?$', l)
            if fm:  # figures are pictures in the PDF; point to them
                l = f'Note: See Figure {fm.group(1)}, {fm.group(2)}, in the handbook (page {page - APP_OFFSET}).'
            cur['raw'].append(l)
    out = []
    for e in entries:
        raw = e['raw']
        if e['range'] or re.search(r'\bRESERVED\b|\bReserved\.?$', ' '.join(raw[:2]), re.I) and len(' '.join(raw).split()) < 8:
            continue
        # The heading can wrap over a few lines; stop at the first line that starts a new block.
        head, i = raw[0], 1
        while i < len(raw) and i < 4 and raw[i] and not STARTS.match(raw[i]) and not LABEL.search(head):
            head += ' ' + raw[i]
            i += 1
        head = re.sub(r'(?<=[A-Z])NOTE\s*:', ' NOTE:', tidy(head))
        head = re.sub(r'(READINESS|SERVICE|CONTROL|MANAGEMENT|MAINTENANCE|FLIGHT|STORAGE)(ACTION|FORMAT)\s*:', r'\1 \2:', head)
        rid = re.match(r'^(?:MGT |REJ )?RESERVED\s*([A-Z]?\d{3})\s+(.*)$', head)   # "F404 RESERVEDF405 MGT ..." on one line
        if rid:
            e['code'], head = rid.groups()
        kind, title, who, who_words, rest = split_head(head)
        body = ([rest] if rest else []) + raw[i:]
        blocks = inline_labels(blocks_from(body))
        # The office named in words ("NOTE: LRS CUSTOMER SERVICE") often wraps onto the next lines.
        while blocks and blocks[0][0] in ('note', 'p') and isinstance(blocks[0][1], str) \
                and re.fullmatch(r"[A-Z][A-Z /&,.'-]+", blocks[0][1]) and len(blocks[0][1]) < 90 and who:
            who_words = tidy(f'{who_words} {blocks.pop(0)[1]}')
        who_words = re.sub(r'\b(.{6,}?) \1$', r'\1', who_words)
        cut = re.match(r'^([A-Z]{4,}(?:/[A-Z]+)*)\s+([A-Z].*)$', who)
        if cut and not who_words:
            who, who_words = cut.group(1), cut.group(2)
        if not kind:
            kind = 'MGT' if re.search(r'\bMGT\b', head) else 'REJ'
        out.append({
            'id': e['code'], 'kind': kind, 'title': title, 'who': who, 'whoText': who_words,
            'group': SECTIONS[e['sec']], 'para': e['para'], 'page': e['page'] - APP_OFFSET,
            'blocks': blocks,
        })
    return out


def main(argv):
    if argv[:1] == ['--text']:
        text = open(argv[1], encoding='utf-8').read()
    else:
        text = extract(argv[0])
    entries = parse(text)
    seen = {}
    for e in entries:  # a few numbers appear twice (one per TRIC family); keep both, distinguish by para
        seen[e['id']] = seen.get(e['id'], 0) + 1
    data = {
        'source': "ILS-S User's Manual App 13 (was AFH 23-123 V2 Pt 2), Chapter 7, Reject and Management Notices, 15 Sep 2025",
        'entries': entries,
    }
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
    print(f'{len(entries)} notices -> {os.path.normpath(OUT)}; duplicate ids: {sorted(k for k, v in seen.items() if v > 1)[:20]}')


if __name__ == '__main__':
    main(sys.argv[1:])
