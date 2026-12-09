import assert from 'node:assert/strict';
import { test } from 'node:test';

import { CHANNELS, SECRET_WORDS, createFeed } from '../ui/feed.js';
import { CLASSICS } from '../ui/library/classics.js';
import { ASIDES, RATE_EGGS } from '../ui/library/extras.js';
import { JOURNAL } from '../ui/library/journal.js';
import { logLines } from '../ui/library/syslog.js';

// A repeatable stand-in for Math.random.
function seeded(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const noon = () => new Date(2026, 11, 8, 12, 0, 0); // a Tuesday
const feedChannels = CHANNELS.filter((channel) => channel.id !== 'current');

function read(feed, from, to) {
  const blocks = [''];
  for (let i = from; i < to; i += 1) {
    const item = feed.at(i);
    if (item.br) blocks.push('');
    else blocks[blocks.length - 1] += item.t;
  }
  return blocks;
}

test('every channel streams without end and keeps only a short buffer', () => {
  for (const { id } of feedChannels) {
    let rate = 150;
    const feed = createFeed({ channel: id, rate: () => rate, random: seeded(7), clock: noon });
    assert.equal(feed.total, Infinity);
    let longest = 0;
    for (let i = 0; i < 60000; i += 1) {
      const item = feed.at(i);
      assert.ok(item.br || (typeof item.t === 'string' && item.t.length > 0 && item.type), `${id} token ${i}`);
      longest = Math.max(longest, feed.buffered);
      if (i === 30000) rate = 1; // slow pieces must keep coming too
    }
    assert.ok(longest < 5000, `${id} held ${longest} tokens at once`);
  }
});

test('a journal entry opens with a day and time, and the diary clock moves on', () => {
  const feed = createFeed({ channel: 'journal', rate: () => 15, random: seeded(3), clock: noon });
  const headings = read(feed, 0, 1500).filter((block) => /^[A-Z][a-z]+day, \d/.test(block));
  assert.ok(headings.length > 5);
  assert.match(headings[0], /^Tuesday, /);
  assert.equal(new Set(headings).size, headings.length, 'no two entries share a time');
});

test('a piece is never dealt twice in a row', () => {
  const feed = createFeed({ channel: 'classics', rate: () => 15, random: seeded(11), clock: noon });
  const titles = new Set(CLASSICS.map((work) => work.title));
  const order = read(feed, 0, 80000).filter((block) => titles.has(block));
  assert.ok(order.length > CLASSICS.length, 'went round the whole collection more than once');
  order.forEach((title, index) => assert.notEqual(title, order[index - 1]));
  assert.equal(new Set(order.slice(0, CLASSICS.length)).size, CLASSICS.length, 'the first round shows every piece once');
});

test('a speed with a surprise shows it first', () => {
  const feed = createFeed({ channel: 'journal', rate: () => 42, random: seeded(5), clock: noon });
  const [heading, body] = read(feed, 0, 80);
  assert.equal(heading, '42');
  assert.match(body, /forty-two/);
});

test('changing to such a speed cuts in at once, and only once', () => {
  let rate = 15;
  const feed = createFeed({ channel: 'journal', rate: () => rate, random: seeded(9), clock: noon });
  read(feed, 0, 20);
  feed.retune(20); // nothing special about 15
  rate = 1337;
  feed.retune(20);
  const after = read(feed, 20, 400).join('\n');
  assert.match(after, /^ …\n1337\. 4h/, 'the entry breaks off and the surprise follows');
  assert.equal(after.split('1337. 4h').length, 2);
});

test('a typed word interrupts with its reply', () => {
  assert.ok(SECRET_WORDS.includes('matrix'));
  const feed = createFeed({ channel: 'journal', rate: () => 15, random: seeded(2), clock: noon });
  read(feed, 0, 10);
  assert.equal(feed.interrupt(10, 'matrix'), 'phosphor');
  assert.match(read(feed, 10, 60).join('\n'), /You typed the word/);
  assert.equal(feed.interrupt(60, 'nothing'), null);
});

test('placeholders are filled in', () => {
  const feed = createFeed({ channel: 'mix', rate: () => 3500, random: seeded(4), clock: noon });
  const text = read(feed, 0, 40000).join('\n');
  assert.doesNotMatch(text, /\{\w+\}/);
});

test('the made-up log keeps its lines short and its clock running forwards', () => {
  const random = seeded(1);
  let after = 0;
  let previous = '';
  for (let batch = 0; batch < 50; batch += 1) {
    const { text, last } = logLines({ random, clock: noon, rate: '15', uptime: '3 min', after, lines: 10 });
    const lines = text.split('\n');
    assert.equal(lines.length, 10);
    assert.equal(new Set(lines.map((line) => line.slice(9))).size, 10, 'no line repeats within a batch');
    for (const line of lines) {
      assert.ok(line.length <= 66, line);
      assert.match(line, /^\d\d:\d\d:\d\d \S+ +\S/);
    }
    if (batch < 5) assert.ok(lines[0].slice(0, 8) > previous, 'time moves forwards between batches');
    previous = lines.at(-1).slice(0, 8);
    after = last;
  }
});

test('the library is complete', () => {
  assert.ok(JOURNAL.length >= 50);
  for (const entry of JOURNAL) {
    const text = typeof entry === 'string' ? entry : entry.text;
    assert.ok(text.trim().length > 40);
    if (typeof entry !== 'string') assert.equal(entry.hours.length, 2);
  }
  assert.ok(JOURNAL.filter((entry) => typeof entry === 'string').length > 40, 'most entries suit any hour');

  assert.ok(CLASSICS.length >= 20);
  for (const work of CLASSICS) {
    for (const key of ['title', 'author', 'source', 'text']) assert.ok(work[key], `${work.title} needs ${key}`);
    assert.ok(Number.isInteger(work.year) && work.year < 1930, `${work.title} is old enough to be free to use`);
    assert.ok(['verse', 'prose'].includes(work.kind));
    assert.doesNotMatch(work.text, /[ \t]+$/m, `${work.title} has no trailing spaces`);
    assert.doesNotMatch(work.text, /\n{3,}|\u00a0|&\w+;/, `${work.title} is clean text`);
  }

  assert.equal(new Set(RATE_EGGS.map((egg) => egg.id)).size, RATE_EGGS.length);
  for (const pool of Object.values(ASIDES)) assert.ok(pool.length > 3);
});
