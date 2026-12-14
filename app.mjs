import { compare, parseChart } from './fit.mjs';

const samples = {
  tops: {
    item: 'Everyday tee', initial: 'M',
    source: 'Size|XS|S|M|L|XL\nChest (in)|34–36|36–38|38–40|40–42|42–44',
    target: 'Size|Chest (cm)\nXS|78–84\nS|84–90\nM|90–96\nL|96–102\nXL|102–108',
  },
  bottoms: {
    item: 'Straight trousers', initial: '30',
    source: 'Size|28|30|32|34|36\nWaist (in)|27–29|29–31|31–33|33–35|35–37',
    target: 'Size|Waist (cm)\nXS|66–71\nS|71–76\nM|76–81\nL|81–86\nXL|86–91',
  },
  shoes: {
    item: 'Canvas sneakers', initial: '9',
    source: 'Size|7|8|9|10|11\nFoot length (in)|9.5–9.7|9.7–9.9|9.9–10.1|10.1–10.3|10.3–10.5',
    target: 'Size|Foot length (cm)\n39|24–24.5\n40|24.5–25\n41|25–25.5\n42|25.5–26\n43|26–26.5',
  },
};

const $ = id => document.getElementById(id);
const create = (tag, text = '', cls = '') => {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = cls;
  return node;
};
const band = (row, unit) => {
  const format = n => Number((n * (unit === 'cm' ? 2.54 : 1)).toFixed(2));
  return `${format(row.low)}–${format(row.high)} ${unit}`;
};

let reference, sample, label;
const drafts = new Map();
function choose(category) {
  sample = samples[category];
  reference = parseChart(sample.source);
  label = sample.initial;
  $('raw').value = drafts.get(sample) ?? sample.target;
  $('item').textContent = sample.item;
  $('measure').textContent = reference.metric + ' range';
  for (const button of document.querySelectorAll('[data-category]')) {
    button.setAttribute('aria-pressed', button.dataset.category === category);
  }
  $('sizes').replaceChildren(...reference.rows.map(row => {
    const button = create('button', row.label);
    button.onclick = () => {
      label = row.label;
      render();
    };
    return button;
  }));
  render();
}

function plot(chart, result) {
  const bounds = [...chart.rows, result.source];
  const min = Math.min(...bounds.map(row => row.low));
  const max = Math.max(...bounds.map(row => row.high));
  const position = row => {
    const range = create('div', '', 'interval');
    range.style.left = (row.low - min) * 100 / (max - min) + '%';
    range.style.width = (row.high - row.low) * 100 / (max - min) + '%';
    return range;
  };
  for (const row of chart.rows) {
    const chosen = row.label === result.match?.label;
    const line = create('div', '', chosen ? 'row selected' : 'row');
    const track = create('div', '', 'track');
    track.setAttribute('aria-hidden', 'true');
    const guide = position(result.source);
    guide.classList.add('guide');
    track.append(guide, position(row));
    line.append(create('b', row.label), track, create('span', band(row, chart.unit)));
    $('bars').append(line);
  }
  $('key').hidden = false;
}

function render() {
  const source = reference.rows.find(row => row.label === label);
  for (const button of $('sizes').children) button.setAttribute('aria-pressed', button.textContent === label);
  $('source').textContent = band(source, 'in');
  $('converted').textContent = band(source, 'cm');
  $('bars').replaceChildren();
  $('key').hidden = true;
  const summary = $('summary');
  try {
    const target = parseChart($('raw').value);
    const result = compare(reference, target, label);
    plot(target, result);
    if (result.review) throw Error(result.review);
    summary.className = 'success';
    const percent = result.coverage * 100;
    const coverage = percent < 1 ? '<1' : percent < 100 - 1e-8 ? Math.min(99, Math.round(percent)) : 100;
    summary.replaceChildren(
      create('strong', 'Try size ' + result.match.label),
      create('span', coverage + '% of your range covered')
    );
  } catch (error) {
    summary.className = 'review';
    summary.replaceChildren(create('strong', 'Review chart'), create('span', error.message));
  }
}

function edit(open) {
  $('editor').hidden = !open;
  $('toggle').setAttribute('aria-expanded', open);
  $('toggle').textContent = open ? 'Close editor' : 'Edit chart';
  if (open) $('raw').focus();
}
function change(value) {
  drafts.set(sample, value);
  $('raw').value = value;
  render();
}
for (const button of document.querySelectorAll('[data-category]')) {
  button.onclick = () => choose(button.dataset.category);
}
$('toggle').onclick = () => edit($('editor').hidden);
$('raw').oninput = () => { drafts.set(sample, $('raw').value); render(); };
$('missing').onclick = () => change(sample.target.replace(' (cm)', ''));
$('restore').onclick = () => change(sample.target);
$('reset').onclick = () => { drafts.clear(); edit(false); choose('tops'); };
choose('tops');
