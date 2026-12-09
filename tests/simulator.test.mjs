import assert from 'node:assert/strict';
import { test } from 'node:test';

import { LENGTHS, SAMPLES, buildScript, parseBlocks } from '../ui/content.js';
import { CATEGORIES, PRESETS } from '../ui/presets.js';
import { tokenize } from '../ui/tokenizer.js';

test('tokens join back into the original text', () => {
  const inputs = [
    ...Object.values(SAMPLES).map((sample) => sample.text),
    'don\'t stop — it’s 12345 tokens, isn\'t it?\n\n    indented(code) => x != y',
    '',
    'naïve café 東京 🙂',
  ];
  for (const input of inputs) assert.equal(tokenize(input).join(''), input);
});

test('English prose lands near four characters per token', () => {
  const { text } = SAMPLES.chat;
  const ratio = text.length / tokenize(text).length;
  assert.ok(ratio > 3.5 && ratio < 5.5, `got ${ratio.toFixed(2)} characters per token`);
});

test('long words and identifiers are split, short words are not', () => {
  assert.deepEqual(tokenize(' speed'), [' speed']);
  assert.ok(tokenize('quantization').length > 1);
  assert.deepEqual(tokenize('getUserName'), ['get', 'User', 'Name']);
});

test('Markdown is read as paragraphs, headings, list items and code', () => {
  const blocks = parseBlocks('## Title\n\nSome text\nwrapped.\n\n- one\n- two\n\n```js\nlet a = 1;\n```\n');
  assert.deepEqual(
    blocks.map((block) => block.type),
    ['h', 'p', 'li', 'li', 'code'],
  );
  assert.equal(blocks[1].text, 'Some text wrapped.');
  assert.equal(blocks[4].text, 'let a = 1;');
});

test('reply lengths grow in order and never end on a heading', () => {
  for (const sample of Object.values(SAMPLES)) {
    const totals = ['short', 'medium', 'long'].map((length) => {
      const script = buildScript(sample, length);
      assert.notEqual(script.blocks.at(-1).type, 'h');
      assert.equal(script.total, script.cycle);
      return script.total;
    });
    assert.ok(totals[0] < totals[1] && totals[1] <= totals[2], totals.join(' < '));
    assert.ok(Math.abs(totals[0] - LENGTHS.short) < 60, `short reply is ${totals[0]} tokens`);
  }
});

test('an endless reply loops without running out', () => {
  const script = buildScript(SAMPLES.chat, 'endless');
  assert.equal(script.total, Infinity);
  assert.deepEqual(script.at(script.cycle * 3 + 5), script.at(5));
});

test('empty text gives an empty script instead of failing', () => {
  assert.equal(buildScript({ prompt: '', text: '   ' }, 'medium').cycle, 0);
});

test('every benchmark preset is complete and linked to a source', () => {
  const categories = new Set(CATEGORIES.map((category) => category.id));
  assert.ok(PRESETS.length > 50);
  for (const preset of PRESETS) {
    const name = `${preset.hardware} / ${preset.model}`;
    assert.ok(categories.has(preset.category), `${name}: unknown category`);
    assert.ok(preset.tps > 0, `${name}: speed`);
    assert.ok(preset.hardware && preset.model && preset.source, `${name}: names`);
    assert.match(preset.source_url, /^https:\/\//, `${name}: source link`);
  }
});
