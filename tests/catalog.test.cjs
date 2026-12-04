'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'catalog.js'), 'utf8');
const context = {};
vm.runInNewContext(source + '\nglobalThis.__tools = extraTools; globalThis.__estimate = estimateDiamondWeight;', context);
const tools = context.__tools;

test('the directory supplies 44 calculators across four categories', () => {
  assert.equal(tools.length + 1, 44);
  assert.deepEqual([...new Set(tools.map(tool => tool.category))].sort(),
    ['Diamond', 'Jewellery', 'Metals', 'Trade']);
});

test('every catalog calculator returns finite, labelled default results', () => {
  for (const tool of tools) {
    assert.ok(tool.fields.length > 0, `${tool.name} has fields`);
    const result = tool.calc(...tool.fields.map(field => field[1]));
    assert.ok(Array.isArray(result) && result.length > 0, `${tool.name} has results`);
    for (const row of result) {
      assert.equal(row.length, 3, `${tool.name} result has label, value, and unit`);
      assert.equal(typeof row[0], 'string');
      assert.equal(typeof row[1], 'number');
      assert.ok(Number.isFinite(row[1]), `${tool.name} result is finite`);
      assert.equal(typeof row[2], 'string');
    }
  }
});

test('round diameter estimate inverts the carat estimator at the stated depth', () => {
  const tool = tools.find(item => item.name === 'Round diameter from carats');
  const [diameter, depth] = tool.calc(1, 61.5).map(row => row[1]);
  const recoveredCarats = diameter * diameter * depth * .00604;
  assert.ok(Math.abs(recoveredCarats - 1) < 1e-10);
  assert.ok(diameter > 6 && diameter < 7);
});

test('shape-based diamond estimator handles round and fancy cuts', () => {
  const round = context.__estimate('Round brilliant', 6.5, 6.5, 3.9)[0][1];
  const fancy = context.__estimate('Oval', 8, 6, 4)[0][1];
  assert.ok(Math.abs(round - (6.5 ** 2 * 3.9 * .00604)) < 1e-12);
  assert.ok(Math.abs(fancy - (8 * 6 * 4 * .00625)) < 1e-12);
  assert.throws(() => context.__estimate('Round brilliant', 7, 6, 3), /approximately equal/i);
  assert.throws(() => context.__estimate('unknown', 6, 6, 3), /supported diamond shape/i);
});

test('measurement and blend calculators reject impossible inputs', () => {
  const find = name => tools.find(tool => tool.name === name);
  assert.throws(() => find('Tube weight').calc(5, 2.5, 40, 15.6), /wall thickness/i);
  assert.throws(() => find('Alloy blending').calc(20, 999, 0, 1200), /target fineness/i);
  assert.throws(() => find('Rough-to-polished yield').calc(6, 4, 3), /exceeds rough input/i);
});
