// Public, deterministic subset of Mesura's label-to-measurement comparison.
const METRICS = { chest: 'Chest', waist: 'Waist', 'foot length': 'Foot length' };
const EPS = 1e-8;
const center = ({ low, high }) => (low + high) / 2;

function readRange(cell, metric, unit) {
  const fractions = { '¼': '.25', '½': '.5', '¾': '.75' };
  const text = cell.replace(/(\d)\s*([¼½¾])/g, (_, n, f) => n + fractions[f])
    .replaceAll(',', '.').replace(/[–—]/g, '-');
  const parts = /^(\d+(?:\.\d{1,4})?)(?:\s*-\s*(\d+(?:\.\d{1,4})?))?$/.exec(text);
  if (!parts) throw Error('Use a number or range, such as 90–96, in every measurement cell.');
  const scale = unit === 'cm' ? 1 / 2.54 : 1;
  const tolerance = metric === 'Foot length' ? 0.05 : 0.5 * scale;
  const single = !parts[2];
  const low = Number(parts[1]) * scale - (single ? tolerance : 0);
  const high = single ? Number(parts[1]) * scale + tolerance : Number(parts[2]) * scale;
  if (!(low > 0 && high > low && high <= 200)) {
    throw Error('Check the units and enter increasing, positive ranges up to 200 inches.');
  }
  return { low, high };
}

// Accept a rectangular table with labels across the top or down the left.
export function parseChart(raw) {
  if (typeof raw !== 'string' || raw.length > 8000) throw Error('Use a chart up to 8,000 characters.');
  const table = raw.trim().split(/\r?\n/).map(line => line.split(/[|\t]/).map(s => s.trim()));
  if (table[0][0].toLowerCase() !== 'size' || table.some(row => row.length !== table[0].length)) {
    throw Error('Start with Size and use the same number of columns on every line.');
  }
  const pairs = table[0].length === 2 ? table : table.length === 2
    ? table[0].map((cell, i) => [cell, table[1][i]]) : [];
  if (pairs.length < 3 || pairs.length > 13) throw Error('Include one measurement and 2 to 12 sizes.');
  const heading = /^(chest|waist|foot length)\s*\((cm|in)\)$/i.exec(pairs[0][1]);
  if (!heading) throw Error('Add the measurement and unit, for example Chest (cm) or Waist (in).');
  const metric = METRICS[heading[1].toLowerCase()];
  const unit = heading[2].toLowerCase();
  const seen = new Set();
  const rows = pairs.slice(1).map(([key, cell]) => {
    const label = key.toUpperCase();
    if (!/^[A-Z0-9]{1,5}(?:\.\d)?$/.test(label) || seen.has(label)) {
      throw Error('Use short, unique size labels, such as S, M, L or 8.5.');
    }
    seen.add(label);
    return { label, ...readRange(cell, metric, unit) };
  });
  return { metric, unit, rows };
}

export function compare(reference, target, label) {
  if (reference.metric !== target.metric) throw Error('Compare the same body measurement on both charts.');
  const source = reference.rows.find(row => row.label === label);
  if (!source) throw Error('Select an existing reference size.');
  const options = target.rows.map(row => {
    const overlap = Math.max(0, Math.min(row.high, source.high) - Math.max(row.low, source.low));
    const distance = Math.abs(center(row) - center(source));
    return { ...row, overlap, score: overlap - 0.05 * distance };
  }).filter(row => row.overlap > EPS).sort((a, b) => b.score - a.score);

  if (!options.length) return { source, review: 'No size shares a measurable range with your reference.' };
  const [first, second] = options;
  if (second && Math.abs(first.score - second.score) < EPS) {
    return { source, review: 'Two or more sizes match equally well. Check the chart before choosing.' };
  }
  return { source, match: first, coverage: first.overlap / (source.high - source.low) };
}
