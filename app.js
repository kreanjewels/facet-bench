'use strict';

const $ = id => document.getElementById(id);
const weight = {
  name: 'Carat weight estimator',
  category: 'Diamond',
  description: 'Estimate a diamond’s weight from its shape and measurements.',
  method: 'Round brilliant uses mean diameter squared × depth × 0.00604. Fancy shapes use length × width × depth × the selected shape factor.'
};
const all = [weight, ...extraTools];
const categories = ['All tools', 'Diamond', 'Jewellery', 'Metals', 'Trade'];
const icons = { Diamond: '◇', Jewellery: '◎', Metals: '▱', Trade: '▤' };

let current = weight;
let filter = 'All tools';
let snapshot = null;
let saved = readSaved();

function readSaved() {
  try {
    const data = JSON.parse(localStorage.getItem('facet-bench-saved') || '[]');
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function readPreference(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writePreference(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function format(value) {
  return typeof value === 'number'
    ? value.toLocaleString(undefined, { maximumFractionDigits: 6 })
    : String(value);
}

function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function button(text, action, className) {
  const node = el('button', text, className);
  node.type = 'button';
  node.addEventListener('click', action);
  return node;
}

function page(key) {
  $('work').hidden = key !== 'work';
  $('other').hidden = key === 'work';
  document.querySelectorAll('nav button[data-page]').forEach(node => {
    node.classList.toggle('active', node.dataset.page === key);
  });
  if (key === 'saved') showSaved();
  if (key === 'reference') showReference();
  if (key !== 'work') window.scrollTo({ top: 0, behavior: 'smooth' });
}

function count() {
  $('savedCount').textContent = String(saved.length);
}

function showSaved() {
  const box = $('other');
  box.replaceChildren(el('h2', 'Saved calculations'));

  if (!saved.length) {
    box.append(el('p', 'Save a result from the workbench to keep it in this browser.'));
  } else {
    const actions = el('div', undefined, 'saved-actions');
    actions.append(
      button('Export JSON', exportSaved),
      button('Clear saved', () => {
        if (!window.confirm('Remove all saved calculations?')) return;
        saved = [];
        persistSaved();
        showSaved();
      })
    );
    box.append(actions);
  }

  saved.forEach((item, index) => {
    const card = el('article', undefined, 'saveditem');
    card.append(
      el('h3', item.name),
      el('p', item.summary),
      el('small', new Date(item.time).toLocaleString()),
      el('br'),
      button('Reopen', () => {
        const tool = all.find(candidate => candidate.name === item.name);
        if (!tool) return;
        page('work');
        openTool(tool, item.values);
        document.querySelector('.sectionhead').scrollIntoView({ block: 'start' });
      }),
      button('Remove', () => {
        saved.splice(index, 1);
        persistSaved();
        showSaved();
      })
    );
    box.append(card);
  });
}

function persistSaved() {
  try {
    localStorage.setItem('facet-bench-saved', JSON.stringify(saved));
    count();
    return true;
  } catch {
    $('status').textContent = 'Browser storage is unavailable.';
    return false;
  }
}

function exportSaved() {
  downloadText('facet-bench-saved.json', JSON.stringify(saved, null, 2), 'application/json');
  $('status').textContent = 'Saved calculations exported.';
}

function showReference() {
  const box = $('other');
  box.replaceChildren(el('h2', 'External tools & references'));
  box.append(el('p', 'Open trusted, independent resources for report verification and reference charts.'));

  const externals = el('div', undefined, 'external-grid');
  const links = [
    ['GIA Report Check', 'Verify GIA laboratory reports.', 'https://www.gia.edu/report-check-landing'],
    ['IGI Report Verification', 'Check IGI identification and grading reports.', 'https://www.igi.org/verify-your-report/'],
    ['Gem-A Educational Library', 'Gemology training and technical references.', 'https://gem-a.com/'],
    ['Rio Grande Size Charts', 'Practical jewellery sizing and conversion charts.', 'https://www.riogrande.com/contentassets/bb9566ed555c4065be8350a2e711e70/diamond-conversion-chart-1-1.pdf'],
    ['JCK Gem Knowledge', 'Industry news and jewellery product references.', 'https://www.jckonline.com/'],
    ['Carat Conversion Reference', 'Cross-check size and weight estimates.', 'https://getcarit.com/carat-weight-calculator/']
  ];
  links.forEach(([name, description, url]) => {
    const link = el('a', undefined, 'external-card');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.append(el('strong', name), el('span', description));
    externals.append(link);
  });
  box.append(externals);

  const methods = el('div', undefined, 'method-list');
  methods.append(el('h2', 'Calculation methods'));
  all.forEach(tool => {
    const details = el('details');
    details.append(el('summary', tool.name), el('p', tool.method));
    methods.append(details);
  });
  box.append(methods);
}

function cards() {
  const query = $('query').value.trim().toLowerCase();
  const box = $('cards');
  box.replaceChildren();
  const matches = all.filter(tool =>
    (filter === 'All tools' || filter === tool.category)
    && (tool.name + ' ' + tool.description + ' ' + tool.category).toLowerCase().includes(query)
  );
  $('toolCount').textContent = `${matches.length} of ${all.length} calculators`;
  matches.forEach(tool => {
    const card = button('', () => {
      openTool(tool);
      document.querySelector('.sectionhead').scrollIntoView({ block: 'start' });
      $('title').focus({ preventScroll: true });
    });
    card.className = 'card' + (current === tool ? ' selected' : '');
    card.append(el('span', icons[tool.category], 'icon'), el('small', tool.category),
      el('h3', tool.name), el('p', tool.description));
    box.append(card);
  });
  if (!matches.length) box.append(el('p', 'No matching tools. Try a different search or category.'));
}

function numeric(label, value, min, max) {
  const field = el('label', label);
  const input = el('input');
  input.type = 'number';
  input.step = 'any';
  input.required = true;
  if (min != null) input.min = String(min);
  if (max != null) input.max = String(max);
  input.value = String(value);
  field.append(input);
  return field;
}

function openTool(tool, values) {
  current = tool;
  $('category').textContent = tool.category + ' calculator';
  $('title').textContent = tool.name;
  $('title').tabIndex = -1;
  $('desc').textContent = tool.description;
  $('method').textContent = tool.method;
  const box = $('fields');
  box.replaceChildren();

  if (tool === weight) {
    const shapeField = el('label', 'Diamond shape', 'wide');
    const select = el('select');
    Object.keys(diamondShapeFactors).forEach(shape => select.add(new Option(shape, shape)));
    shapeField.append(select);
    box.append(shapeField);
    ['Length (mm)', 'Width (mm)', 'Depth (mm)'].forEach((label, index) =>
      box.append(numeric(label, [6.5, 6.5, 3.9][index], .001))
    );
  } else {
    tool.fields.forEach(field => box.append(numeric(...field)));
  }

  if (values) controls().forEach((control, index) => {
    if (values[index] !== undefined) control.value = values[index];
  });
  clearResult('Enter values to preview the result.');
  cards();
  calculate();
}

function controls() {
  return [...$('fields').querySelectorAll('input, select')];
}

function clearResult(message) {
  snapshot = null;
  $('result').replaceChildren(el('p', message));
  $('save').disabled = true;
  $('copy').disabled = true;
  $('download').disabled = true;
  $('print').disabled = true;
  $('status').textContent = '';
}

function calculate(reportInvalid = false) {
  if (!$('form').checkValidity()) {
    if (reportInvalid) $('form').reportValidity();
    clearResult('Enter valid values to see a result.');
    return;
  }

  const values = controls().map(control => control.value);
  let rows;
  try {
    if (current === weight) {
      const [shape, lengthValue, widthValue, depthValue] = values;
      rows = estimateDiamondWeight(shape, Number(lengthValue), Number(widthValue), Number(depthValue));
    } else {
      rows = current.calc(...values.map(Number));
    }
    if (!rows?.length || rows.some(row => typeof row[1] === 'number' && !Number.isFinite(row[1]))) {
      throw new Error('Check the inputs and try again.');
    }
  } catch (error) {
    clearResult(error instanceof Error ? error.message : 'Unable to calculate this result.');
    return;
  }

  const box = $('result');
  const [firstLabel, firstValue, firstUnit] = rows[0];
  const reading = el('div', undefined, 'reading');
  const strong = el('strong', current === weight ? firstValue.toFixed(2) : format(firstValue));
  strong.append(el('em', ' ' + firstUnit));
  reading.append(el('small', firstLabel), strong);
  if (current === weight && values[0] === 'Round brilliant') {
    const image = new Image();
    image.src = 'assets/diamond-profile.svg';
    image.alt = 'Diamond profile with diameter and height dimensions';
    reading.append(image);
  }
  box.replaceChildren(reading);

  rows.slice(1).forEach(([label, value, unit]) => {
    const row = el('div', undefined, 'row');
    const display = current === weight && label === 'Depth percentage'
      ? value.toFixed(2)
      : format(value);
    row.append(el('span', label), el('b', display + (unit ? ' ' + unit : '')));
    box.append(row);
  });

  snapshot = {
    name: current.name,
    values,
    time: Date.now(),
    inputs: controls().map(control => ({
      label: control.closest('label').firstChild.textContent.trim(),
      value: control.value
    })),
    rows,
    summary: rows.map(([label, value, unit]) => label + ' ' + format(value) + ' ' + unit).join(' · ')
  };
  $('save').disabled = false;
  $('copy').disabled = false;
  $('download').disabled = false;
  $('print').disabled = false;
  $('status').textContent = 'Calculation complete.';
}

function downloadText(filename, text, type) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const link = el('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

$('form').addEventListener('submit', event => {
  event.preventDefault();
  calculate(true);
});
$('fields').addEventListener('input', () => {
  if ($('liveMode').checked) calculate();
  else clearResult('Select Calculate to update the result.');
});
$('liveMode').addEventListener('change', () => {
  if ($('liveMode').checked) calculate();
});
$('reset').addEventListener('click', () => openTool(current));
$('browse').addEventListener('click', () => {
  $('library').scrollIntoView({ block: 'start' });
  $('query').focus({ preventScroll: true });
});
$('query').addEventListener('input', cards);

$('save').addEventListener('click', () => {
  if (!snapshot) return;
  const duplicate = saved.findIndex(item =>
    item.name === snapshot.name && item.summary === snapshot.summary
  );
  if (duplicate >= 0) saved.splice(duplicate, 1);
  saved.unshift({ ...snapshot, time: Date.now() });
  if (persistSaved()) $('status').textContent = duplicate >= 0 ? 'Saved result updated.' : 'Saved in this browser.';
});

$('copy').addEventListener('click', async () => {
  if (!snapshot) return;
  const text = snapshot.name + ' — ' + snapshot.summary;
  try {
    await navigator.clipboard.writeText(text);
    $('status').textContent = 'Result copied.';
  } catch {
    downloadText('facet-bench-result.txt', text, 'text/plain');
    $('status').textContent = 'Clipboard unavailable; report downloaded.';
  }
});

$('download').addEventListener('click', () => {
  if (!snapshot) return;
  const rows = [
    ['Type', 'Name', 'Value', 'Unit'],
    ...snapshot.inputs.map(input => ['Input', input.label, input.value, '']),
    ...snapshot.rows.map(([label, value, unit]) => ['Result', label, value, unit])
  ];
  const csv = rows.map(row => row.map(value => {
    const text = String(value ?? '');
    return '"' + text.replaceAll('"', '""') + '"';
  }).join(',')).join('\r\n');
  downloadText('facet-bench-calculation.csv', csv, 'text/csv;charset=utf-8');
  $('status').textContent = 'Calculation exported as CSV.';
});

$('print').addEventListener('click', () => {
  if (!snapshot) return;
  window.print();
});

document.querySelectorAll('nav button[data-page]').forEach(buttonNode => {
  buttonNode.addEventListener('click', () => page(buttonNode.dataset.page));
});
document.querySelector('.brand').addEventListener('click', event => {
  event.preventDefault();
  page('work');
});

$('themeToggle').addEventListener('click', () => {
  const dark = document.body.classList.toggle('dark');
  const stored = writePreference('facet-bench-theme', dark ? 'dark' : 'light');
  $('themeToggle').setAttribute('aria-pressed', String(dark));
  $('status').textContent = stored ? 'Theme preference saved.' : 'Theme changed for this session; browser storage is unavailable.';
});

document.addEventListener('keydown', event => {
  if (event.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) {
    event.preventDefault();
    page('work');
    $('query').focus();
  }
});

categories.forEach(category => {
  const filterButton = button(category, () => {
    filter = category;
    [...$('filters').children].forEach(node => node.classList.toggle('active', node === filterButton));
    cards();
  });
  if (category === 'All tools') filterButton.className = 'active';
  $('filters').append(filterButton);
});

const preferredTheme = readPreference('facet-bench-theme');
if (preferredTheme === 'dark') {
  document.body.classList.add('dark');
  $('themeToggle').setAttribute('aria-pressed', 'true');
}

count();
openTool(weight);
