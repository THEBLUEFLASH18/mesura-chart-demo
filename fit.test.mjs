import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseChart, compare } from './fit.mjs';

const known = parseChart('Size|S|M\nChest (in)|36–38|38–40');
const check = raw => compare(known, parseChart(raw), 'M');
const equal = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, `${a} should equal ${b}`);

test('the first comparison matches the range despite different labels and units', () => {
  const result = check('Size|Chest (cm)\nM|90–96\nL|96–102');
  assert.equal(result.match.label, 'L');
  equal(result.coverage, 1);
});

test('column and row layouts normalize to the same chart', () => {
  const input = 'size\tchest (IN)\r\ns\t36-38\r\nm\t38-40';
  assert.deepEqual(parseChart(input), known);
});

test('parses decimal commas, typographic dashes and vulgar fractions', () => {
  const chart = parseChart('Size|Waist (in)\n28|27¼—28½\n30|29,5-30,75');
  assert.deepEqual(chart.rows[0], { label: '28', low: 27.25, high: 28.5 });
  assert.deepEqual(chart.rows[1], { label: '30', low: 29.5, high: 30.75 });
});

test('single foot lengths get the same small tolerance across units', () => {
  const shoe = parseChart('Size|Foot length (cm)\n40|25.4\n41|26');
  equal(shoe.rows[0].low, 9.95);
  equal(shoe.rows[0].high, 10.05);
  const other = parseChart('Size|Foot length (in)\n8|10\n9|11');
  equal(compare(shoe, other, '40').coverage, 1);
});

test('only shared width counts towards reference coverage', () => {
  const result = check('Size|Chest (in)\nA|37–39.5\nB|39.5–41');
  assert.equal(result.match.label, 'A');
  equal(result.coverage, 0.75);
});

test('prefers a closer midpoint for equal overlap', () => {
  assert.equal(check('Size|Chest (in)\nA|34–39\nB|39–41').match.label, 'B');
});

test('equally good candidates trigger review in either order', () => {
  for (const row of ['A|37–39\nB|39–41', 'B|39–41\nA|37–39']) {
    const result = check('Size|Chest (in)\n' + row);
    assert.match(result.review, /equally/);
    assert.equal(result.match, undefined);
  }
});

test('an exact boundary touch is not a fit', () => {
  const result = check('Size|Chest (in)\nA|35–38\nB|40–42');
  assert.ok(result.review);
  assert.equal(result.match, undefined);
});

test('no extrapolation when all ranges fall outside the reference', () => {
  assert.ok(check('Size|Chest (cm)\nA|10–20\nB|20–30').review);
});

test('unitless and mismatched inputs are rejected', () => {
  assert.throws(() => check('Size|Chest\nA|37–39\nB|39–41'), /unit/);
  assert.throws(() => check('Size|Waist (in)\nA|37–39\nB|39–41'), /same body/);
  assert.throws(() => compare(known, known, 'XL'), /existing/);
});

test('invalid cells never quietly remove a size from the decision', () => {
  for (const cell of ['40–38', '38–38', '0–40', 'NaN', '39abc', '999', '1-2-3', '']) {
    assert.throws(() => check(`Size|Chest (in)\nA|${cell}\nB|39–41`));
  }
});

test('rejects duplicate labels, irregular rows and oversized tables', () => {
  assert.throws(() => check('Size|Chest (in)\na|37–39\nA|39–41'), /unique/);
  assert.throws(() => check('Size|Chest (in)\nA|37–39\nB|39–41|1'), /columns/);
  assert.throws(() => check('x'.repeat(8001)), /8,000/);
  const rows = Array.from({ length: 13 }, (_, i) => i + '|38–40');
  assert.throws(() => check('Size|Chest (in)\n' + rows.join('\n')), /12 sizes/);
});
