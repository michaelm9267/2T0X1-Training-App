/* Rebuilds lines from positioned text items: same baseline = same line, left to right, with a space wherever there is a gap. */
export function itemsToLines(items) {
  const rows = [];
  for (const it of items) {
    if (!it.str) continue;
    const x = it.transform[4], y = it.transform[5], h = Math.abs(it.transform[3]) || it.height || 10;
    let row = rows.find(r => Math.abs(r.y - y) <= h * 0.4);
    if (!row) rows.push(row = { y, h, items: [] });
    row.items.push({ x, w: it.width || 0, s: it.str });
  }
  rows.sort((a, b) => b.y - a.y);
  return rows.map(r => {
    r.items.sort((a, b) => a.x - b.x);
    let out = '', end = null;
    for (const it of r.items) {
      if (end != null && it.x - end > r.h * 0.15 && !/\s$/.test(out) && !/^\s/.test(it.s)) out += ' ';
      out += it.s;
      end = it.x + it.w;
    }
    return out.replace(/\s+$/, '');
  }).filter(Boolean);
}
