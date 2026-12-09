// The endless supply of text for background mode. Unlike a reply, a feed has
// no fixed length: it writes itself one piece at a time, just ahead of the
// lane that is reading it, and forgets what has already been shown.

import { tokenize } from './tokenizer.js';
import { parseBlocks } from './content.js';
import { JOURNAL } from './library/journal.js';
import { CLASSICS } from './library/classics.js';
import { logLines } from './library/syslog.js';
import { RATE_EGGS, ASIDES, SECRETS } from './library/extras.js';

export const CHANNELS = [
  { id: 'journal', label: 'AI journal', about: 'A language model’s diary of its day with the humans.' },
  { id: 'classics', label: 'Classics', about: 'Poems and famous openings, from Shakespeare to Sherlock Holmes.' },
  { id: 'log', label: 'System log', about: 'A machine narrating its own uptime. None of it is real.' },
  { id: 'mix', label: 'A bit of everything', about: 'All three, shuffled.' },
  { id: 'current', label: 'The reply on screen', about: 'Loops the sample or pasted text you have selected now.' },
];

const WORDS_PER_TOKEN = 0.75;
const ASIDE_CHANCE = { slow: 0.5, fast: 0.3, any: 0.14 };
const count = new Intl.NumberFormat('en-US');

const formatRate = (rate) => String(rate >= 100 ? Math.round(rate) : Math.round(rate * 10) / 10);

function formatUptime(milliseconds) {
  const minutes = Math.floor(milliseconds / 60000);
  if (minutes < 1) return 'under a minute';
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

const inHours = (hour, [from, to]) => (from <= to ? hour >= from && hour < to : hour >= from || hour < to);

// Deals every item once in random order, reshuffles when it runs out, and
// never deals the same item twice in a row.
function deck(list, random) {
  let pile = [];
  let last = null;
  return (suits = () => true) => {
    for (let tries = 0; tries <= list.length; tries += 1) {
      if (pile.length === 0) {
        pile = [...list];
        for (let i = pile.length - 1; i > 0; i -= 1) {
          const j = Math.floor(random() * (i + 1));
          [pile[i], pile[j]] = [pile[j], pile[i]];
        }
        if (pile.length > 1 && pile.at(-1) === last) pile.unshift(pile.pop());
      }
      const item = pile.pop();
      if (suits(item)) {
        last = item;
        return item;
      }
    }
    return list[0];
  };
}

const verse = (text) => text.split(/\n{2,}/).map((stanza) => ({ type: 'p', text: stanza }));

export function createFeed({ channel, rate, random = Math.random, clock = () => new Date() }) {
  const started = clock();
  const nextEntry = deck(JOURNAL, random);
  const nextClassic = deck(CLASSICS, random);
  const nextAside = { slow: deck(ASIDES.slow, random), fast: deck(ASIDES.fast, random), any: deck(ASIDES.any, random) };

  let items = [];
  let base = 0; // index of items[0] in the whole stream
  let lastEgg = null;
  let queued = null; // blocks to show before anything else
  let pieces = 0;
  let logged = 0; // the time on the last log line written
  let diary = started; // the time on the last journal entry

  const context = () => {
    const now = clock();
    const speed = rate();
    return {
      rate: formatRate(speed),
      words: count.format(Math.round(speed * WORDS_PER_TOKEN * 60)),
      // The reader's own clock format; the weekday stays English like the prose.
      time: now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
      weekday: now.toLocaleDateString('en-US', { weekday: 'long' }),
    };
  };

  const prose = (text) => {
    const values = context();
    return parseBlocks(text.replace(/\{(\w+)\}/g, (whole, key) => values[key] ?? whole));
  };

  // The diary starts at the real time, then keeps its own clock: each entry is
  // written a little later than the last, however fast the stream runs.
  const journal = () => {
    diary = new Date(diary.getTime() + (7 + Math.floor(random() * 45)) * 60000);
    const hour = diary.getHours();
    const entry = nextEntry((candidate) => typeof candidate === 'string' || inHours(hour, candidate.hours));
    const weekday = diary.toLocaleDateString('en-US', { weekday: 'long' });
    const time = diary.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    return [{ type: 'h', text: `${weekday}, ${time}` }, ...prose(typeof entry === 'string' ? entry : entry.text)];
  };

  const classic = () => {
    const work = nextClassic();
    const credit = `${work.author}, ${work.year}${work.part ? ` (${work.part})` : ''}`;
    return [{ type: 'h', text: work.title }, ...verse(work.text), { type: 'p', text: credit }];
  };

  const log = () => {
    const { text, last } = logLines({
      random,
      clock,
      rate: formatRate(rate()),
      uptime: formatUptime(clock() - started),
      after: logged,
      lines: 6 + Math.floor(random() * 5),
    });
    logged = last;
    return [{ type: 'code', text }];
  };

  const piece = () => {
    if (channel === 'classics') return classic();
    if (channel === 'log') return log();
    if (channel === 'mix') {
      const roll = random();
      if (roll < 0.45) return journal();
      return roll < 0.75 ? classic() : log();
    }
    return journal();
  };

  const band = (speed) => (speed <= 2 ? 'slow' : speed >= 3000 ? 'fast' : 'any');
  const dueEgg = () => {
    const speed = rate();
    const egg = RATE_EGGS.find((candidate) => candidate.match(speed)) ?? null;
    return egg && egg.id !== lastEgg ? egg : null;
  };

  const push = (blocks) => {
    for (const block of blocks) {
      for (const text of tokenize(block.text)) items.push({ t: text, type: block.type });
      items.push({ br: true });
    }
  };

  function refill() {
    const speed = rate();
    const egg = dueEgg();
    lastEgg = RATE_EGGS.find((candidate) => candidate.match(speed))?.id ?? null;

    if (queued) {
      push(queued);
      queued = null;
    } else if (egg) {
      push(prose(egg.text));
    } else if (pieces > 0 && random() < ASIDE_CHANCE[band(speed)]) {
      const aside = nextAside[band(speed)]();
      push(typeof aside === 'string' ? prose(aside) : verse(aside.verse));
    }
    push(piece());
    pieces += 1;
  }

  // Drops whatever has not been shown yet, so the next piece starts right away.
  function cut(position) {
    const shown = clamp(position - base, 0, items.length);
    const unfinished = shown > 0 && shown < items.length && !items[shown - 1].br;
    const type = unfinished ? items[shown - 1].type : null;
    items.length = shown;
    if (unfinished) {
      if (type !== 'code') items.push({ t: ' …', type });
      items.push({ br: true });
    }
  }

  return {
    prompt: '',
    endless: true,
    total: Infinity,
    cycle: 1,

    get buffered() {
      return items.length;
    },

    // Lanes read forwards, one token after another.
    at(index) {
      if (index < base) {
        // The lane started over.
        items = [];
        base = 0;
        lastEgg = null;
      }
      while (index - base >= items.length) {
        base += items.length;
        items = [];
        refill();
      }
      return items[index - base];
    },

    // The lane's speed changed. If the new speed has a surprise, show it now
    // instead of after the rest of the current piece.
    retune(position) {
      if (dueEgg()) cut(position);
    },

    // Breaks in with the reply to a typed word. Returns its theme, if any.
    interrupt(position, word) {
      const secret = SECRETS[word];
      if (!secret) return null;
      cut(position);
      queued = prose(secret.text);
      return secret.theme ?? null;
    },
  };
}

function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value));
}

export const SECRET_WORDS = Object.keys(SECRETS);
