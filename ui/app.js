import { SAMPLES, buildScript } from './content.js';
import { PRESETS, CATEGORIES } from './presets.js';
import { CHANNELS, SECRET_WORDS, createFeed } from './feed.js';

const STORE_KEY = 'token-speed/v1';
const READING_WORDS_PER_SECOND = 4; // about 240 words per minute
const WORDS_PER_TOKEN = 0.75; // the usual rule of thumb for English
const TAIL = 12; // tokens that stay colored behind the newest one
const HUES = 5;
const MAX_LANES = 3;
const MIN_RATE = 0.1;
const MAX_RATE = 10000;
const SLIDER_TOP = 3000;
const SLIDER_STEPS = 1000;
const TICKS = [1, 3, 10, 30, 100, 300, 1000, 3000];
const MAX_BATCH = 4000; // tokens drawn per frame after a long stall
const MAX_BLOCKS = 120; // paragraphs kept on screen in endless mode
const AMBIENT_FRAME_MS = 30; // background mode draws about 30 times a second
const STALL_MS = 1500; // a gap this long means the window was hidden or asleep
const IDLE_MS = 2500; // still mouse before the pointer hides in background mode
const RETUNE_MS = 700; // pause in typing before a new speed counts as chosen

const byId = (id) => document.getElementById(id);
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const count = new Intl.NumberFormat('en-US');

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// Leaves the page alone when the text has not changed, which is most frames.
function write(node, text) {
  if (node.textContent !== text) node.textContent = text;
}

function formatRate(rate) {
  return rate >= 100 ? String(Math.round(rate)) : String(Math.round(rate * 10) / 10);
}

function formatFigure(value) {
  return value >= 10 ? count.format(Math.round(value)) : String(Math.round(value * 10) / 10);
}

function formatDuration(seconds) {
  if (!Number.isFinite(seconds)) return 'no end';
  if (seconds < 10) return `${seconds.toFixed(1)} s`;
  if (seconds < 60) return `${Math.round(seconds)} s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ${Math.round(seconds % 60)} s`;
  return `${Math.floor(seconds / 3600)} h ${Math.round((seconds % 3600) / 60)} min`;
}

// The slider is logarithmic: each step up the scale multiplies the rate.
const LOG_TOP = Math.log10(SLIDER_TOP);
const rateToPosition = (rate) => clamp(Math.log10(Math.max(rate, 1)) / LOG_TOP, 0, 1);

function positionToRate(position) {
  const rate = 10 ** (position * LOG_TOP);
  if (rate < 10) return Math.round(rate * 2) / 2;
  if (rate < 100) return Math.round(rate);
  if (rate < 1000) return Math.round(rate / 5) * 5;
  return Math.round(rate / 50) * 50;
}

function formatMonth(date) {
  if (!date) return '';
  const [year, month] = date.split('-').map(Number);
  return new Date(year, month - 1, 1).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

function describeFeel(readingRatio) {
  if (readingRatio < 0.6) return 'Slower than you read. You wait on every word.';
  if (readingRatio < 1.3) return 'About the pace you read at.';
  if (readingRatio < 4) return 'A little ahead of your eyes. Comfortable for conversation.';
  if (readingRatio < 12) return 'Faster than you can read. Paragraphs pile up ahead of you.';
  if (readingRatio < 60) return 'A whole answer lands in a few seconds.';
  return 'Close to instant. The page fills before you can focus on it.';
}

/* ---------- state ---------- */

function loadState() {
  const defaults = {
    sample: 'chat',
    length: 'medium',
    highlight: 'trail',
    theme: 'system',
    customText: '',
    lanes: [{ rate: 15, ttft: 0, preset: null }],
    ambient: { channel: 'journal', size: 'large', fullscreen: true, awake: true, chrome: true },
  };
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY)) ?? {};
    const merged = { ...defaults, ...saved };
    if (!Array.isArray(merged.lanes) || merged.lanes.length === 0) merged.lanes = defaults.lanes;
    merged.lanes = merged.lanes.slice(0, MAX_LANES).map((lane) => ({
      rate: clamp(Number(lane.rate) || 15, MIN_RATE, MAX_RATE),
      ttft: clamp(Number(lane.ttft) || 0, 0, 600),
      preset: lane.preset ?? null,
    }));
    if (merged.sample === 'custom' && !merged.customText.trim()) merged.sample = 'chat';
    merged.ambient = { ...defaults.ambient, ...saved.ambient };
    return merged;
  } catch {
    return defaults;
  }
}

const state = loadState();
const saveState = () => {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
  } catch {
    // Storage can be unavailable; the app works without remembering settings.
  }
};

const run = { phase: 'idle', pausedAt: 0, frame: 0, lastTick: 0 };
const ambient = { on: false, wake: null, idleTimer: 0, typed: '' };
const clockNow = () => (run.phase === 'paused' ? run.pausedAt : performance.now());

function makeScript(length = state.length) {
  if (state.sample === 'custom') return buildScript({ prompt: '', text: state.customText }, length);
  return buildScript(SAMPLES[state.sample], length);
}

let script = makeScript();
const lanes = [];

/* ---------- one speed, one stream ---------- */

class Lane {
  constructor(config) {
    this.config = config;
    this.feed = null; // set in background mode, where each lane writes its own text
    this.el = byId('lane-tpl').content.firstElementChild.cloneNode(true);
    const find = (selector) => this.el.querySelector(selector);

    this.num = find('.rate-num');
    this.range = find('.rate-range');
    this.mark = find('.scale-mark');
    this.feel = find('.feel');
    this.facts = find('.facts');
    this.ttft = find('.ttft-num');
    this.presetLabel = find('.preset-label');
    this.presetSource = find('.preset-source');
    this.presetOpen = find('.preset-open');
    this.removeButton = find('.lane-remove');
    this.stream = find('.stream');
    this.prompt = find('.prompt');
    this.answer = find('.answer');
    this.hint = find('.hint');
    this.meter = {
      tokens: find('.m-tokens'),
      time: find('.m-time'),
      rate: find('.m-rate'),
      first: find('.m-first'),
      firstWrap: find('.m-first-wrap'),
    };
    this.caret = el('span', 'caret');
    this.caret.setAttribute('aria-hidden', 'true');

    const ticks = find('.ticks');
    for (const value of TICKS) {
      const tick = el('span', '', String(value));
      tick.style.setProperty('--at', rateToPosition(value));
      ticks.append(tick);
    }

    this.mark.style.setProperty('--at', rateToPosition(READING_WORDS_PER_SECOND / WORDS_PER_TOKEN));

    this.bind();
    this.ttft.value = formatRate(config.ttft);
    this.clear();
    this.syncRate();
  }

  // What this lane streams: the shared reply, or its own endless feed.
  get source() {
    return this.feed ?? script;
  }

  bind() {
    this.num.addEventListener('input', () => {
      this.sizeNumber();
      const value = Number.parseFloat(this.num.value.replace(',', '.'));
      if (Number.isFinite(value) && value > 0) this.setRate(value, { from: 'num' });
    });
    this.num.addEventListener('blur', () => this.syncRate());
    this.num.addEventListener('focus', () => this.num.select());
    this.num.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        if (ambient.on) this.num.blur();
        else startRun();
      } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        event.preventDefault();
        const step = (event.shiftKey ? 10 : 1) * (event.key === 'ArrowUp' ? 1 : -1);
        this.setRate(Math.round(this.config.rate) + step);
      }
    });

    this.range.addEventListener('input', () => {
      this.setRate(positionToRate(this.range.value / SLIDER_STEPS), { from: 'range' });
    });

    this.ttft.addEventListener('input', () => {
      const value = Number.parseFloat(this.ttft.value.replace(',', '.'));
      this.config.ttft = Number.isFinite(value) ? clamp(value, 0, 600) : 0;
      this.syncFacts();
      saveState();
    });
    this.ttft.addEventListener('blur', () => {
      this.ttft.value = formatRate(this.config.ttft);
    });
    this.ttft.addEventListener('focus', () => this.ttft.select());

    this.stream.addEventListener('scroll', () => {
      const gap = this.stream.scrollHeight - this.stream.scrollTop - this.stream.clientHeight;
      this.stick = gap < 64;
    });

    this.presetOpen.addEventListener('click', () => openPresets(this));
    this.removeButton.addEventListener('click', () => removeLane(this));
  }

  /* ----- controls ----- */

  setRate(rate, { from, keepPreset = false } = {}) {
    const next = clamp(rate, MIN_RATE, MAX_RATE);
    this.config.rate = next >= 100 ? Math.round(next) : Math.round(next * 10) / 10;
    if (!keepPreset) this.config.preset = null;
    // Mid-stream changes take effect from this moment, not retroactively.
    if (this.anchorTime !== null && !this.done) {
      this.anchorCount = this.emitted;
      this.anchorTime = clockNow();
    }
    this.syncRate(from);
    saveState();
    if (this.feed) {
      // Wait until the typing stops, so 1337 is not read as 1, 13 and 133 first.
      clearTimeout(this.retuneTimer);
      this.retuneTimer = setTimeout(() => this.feed?.retune(this.emitted), RETUNE_MS);
    }
  }

  setTtft(seconds) {
    this.config.ttft = clamp(seconds, 0, 600);
    this.ttft.value = formatRate(this.config.ttft);
    this.syncFacts();
    saveState();
  }

  sizeNumber() {
    this.num.style.inlineSize = `${Math.max(1, this.num.value.length)}ch`;
  }

  syncRate(from) {
    const { rate } = this.config;
    if (from !== 'num') {
      this.num.value = formatRate(rate);
      this.sizeNumber();
    }
    const position = rateToPosition(rate);
    if (from !== 'range') this.range.value = Math.round(position * SLIDER_STEPS);
    this.range.style.setProperty('--fill', `${position * 100}%`);
    this.range.setAttribute('aria-valuetext', `${formatRate(rate)} tokens per second`);
    this.syncFacts();
    this.syncPreset();
  }

  syncFacts() {
    const { rate, ttft } = this.config;
    const wordsPerSecond = rate * WORDS_PER_TOKEN;
    const readingRatio = wordsPerSecond / READING_WORDS_PER_SECOND;
    this.feel.textContent = describeFeel(readingRatio);

    const fact = (figure, label) => {
      const item = el('span');
      item.append(el('b', '', figure), ` ${label}`);
      return item;
    };
    const duration = this.source.endless
      ? fact(formatDuration(500 / wordsPerSecond + ttft), 'for a 500-word page')
      : fact(formatDuration(this.source.total / rate + ttft), `for this ${count.format(this.source.total)}-token reply`);
    this.facts.replaceChildren(
      fact(formatFigure(wordsPerSecond), 'words a second'),
      fact(`${formatFigure(readingRatio)}×`, 'reading speed'),
      duration,
    );

    this.hint.textContent = this.source.cycle
      ? `Press Run to watch this reply arrive at ${formatRate(rate)} tokens per second.`
      : 'There is no text to stream yet. Choose “Your text” below and paste some in.';
    this.meter.firstWrap.hidden = ttft <= 0;
    this.sizeMeter();
  }

  // Reserves room for the widest value each counter will show in this run,
  // so the labels beside them stay put while the digits change.
  sizeMeter() {
    const { rate, ttft } = this.config;
    const total = count.format(this.source.total);
    const lasts = this.source.total / rate + ttft;
    const widest = {
      // A count with no end gets no reserved room: its digits are all one
      // width, so the label only steps aside when the count gains a digit.
      tokens: this.source.endless ? '' : `${total} of ${total}`,
      time: lasts < 60 ? '59.9 s' : '59 min 59 s',
      rate: (rate * 1.05).toFixed(rate < 100 ? 1 : 0),
      first: `${(ttft + 1 / rate).toFixed(1)} s`,
    };
    for (const [name, text] of Object.entries(widest)) {
      const output = this.meter[name];
      const shown = output.textContent;
      output.style.minInlineSize = '';
      if (!text) continue;
      output.textContent = text;
      const { width } = output.getBoundingClientRect();
      output.textContent = shown;
      // A lane that is not on screen yet cannot be measured; estimate until it is.
      output.style.minInlineSize = width ? `${Math.ceil(width)}px` : `${text.length}ch`;
    }
  }

  syncPreset() {
    const { preset } = this.config;
    this.presetLabel.hidden = !preset;
    this.presetSource.hidden = !preset?.url;
    this.presetOpen.hidden = PRESETS.length === 0;
    this.presetOpen.textContent = preset ? 'Change' : 'Use a published benchmark';
    if (!preset) return;
    this.presetLabel.textContent = [preset.hardware, preset.model, preset.quant, preset.runtime]
      .filter(Boolean)
      .join(', ');
    if (preset.url) {
      this.presetSource.href = preset.url;
      this.presetSource.textContent = preset.source ? `Source: ${preset.source}` : 'Source';
      this.presetSource.title = preset.title ?? preset.url;
    }
  }

  syncScript() {
    this.prompt.textContent = this.source.prompt;
    this.prompt.hidden = !this.source.prompt;
    this.syncFacts();
  }

  /* ----- playback ----- */

  clear() {
    this.answer.replaceChildren();
    this.caret.remove();
    this.block = null;
    this.list = null;
    this.tail = [];
    this.emitted = 0;
    this.startTime = 0;
    this.anchorTime = null;
    this.anchorCount = 0;
    this.firstAt = null;
    this.finishAt = null;
    this.done = false;
    this.stick = true;
    this.grew = false;
    this.stream.classList.remove('scrolled');
    this.el.dataset.status = 'idle';
    this.syncScript();
    this.renderMeter(0);
  }

  start(now) {
    this.clear();
    this.startTime = now;
    this.el.dataset.status = 'waiting';
    this.answer.append(this.caret);
    this.stream.scrollTop = 0;
  }

  shift(delta) {
    this.startTime += delta;
    if (this.anchorTime !== null) this.anchorTime += delta;
    if (this.firstAt !== null) this.firstAt += delta;
  }

  // Advances this lane to `now`. Returns true once the reply is complete.
  step(now) {
    if (this.done) return true;
    const generationStart = this.startTime + this.config.ttft * 1000;
    if (now >= generationStart) {
      if (this.anchorTime === null) this.anchorTime = generationStart;
      const elapsed = (now - this.anchorTime) / 1000;
      const due = Math.min(this.source.total, this.anchorCount + Math.floor(elapsed * this.config.rate));
      if (due > this.emitted) this.emit(Math.min(due, this.emitted + MAX_BATCH), now);
      if (this.emitted >= this.source.total) this.finish();
    }
    this.renderMeter(this.done ? this.finishAt : now);
    if (this.grew) this.follow();
    return this.done;
  }

  emit(until, now) {
    const mode = state.highlight;
    for (let i = this.emitted; i < until; i += 1) {
      const item = this.source.at(i);
      if (item.br) {
        this.block = null;
        continue;
      }
      if (!this.block) this.openBlock(item.type);
      // Tokens that would leave the colored tail within this same frame are
      // written straight into the settled text instead of becoming spans.
      if (mode === 'off' || (mode === 'trail' && until - i > TAIL)) {
        if (this.tail.length) this.settle(this.tail.length);
        this.block.firstChild.appendData(item.t);
      } else {
        const token = el('span', `tok t${i % HUES}`, item.t);
        this.block.append(token);
        if (mode === 'trail') this.tail.push(token);
      }
    }
    if (this.emitted === 0) {
      this.firstAt = now;
      this.el.dataset.status = 'streaming';
    }
    this.emitted = until;

    if (this.tail.length > TAIL) this.settle(this.tail.length - TAIL);
    const offset = TAIL - this.tail.length;
    this.tail.forEach((token, index) => {
      token.style.setProperty('--strength', ((index + 1 + offset) / TAIL).toFixed(2));
    });

    (this.block ?? this.answer).append(this.caret);
    this.grew = true;
  }

  // Keeps the newest text in view. Measuring the page is the costly part of a
  // frame, so this runs once, after everything else has been written.
  follow() {
    this.grew = false;
    if (this.stick || ambient.on) this.stream.scrollTop = this.stream.scrollHeight;
    if (ambient.on) this.stream.classList.toggle('scrolled', this.stream.scrollTop > 0);
  }

  openBlock(type) {
    let node;
    if (type === 'li') {
      if (!this.list) {
        this.list = el('ul');
        this.answer.append(this.list);
      }
      node = el('li');
      this.list.append(node);
    } else {
      this.list = null;
      if (type === 'code') {
        const pre = el('pre');
        node = el('code');
        pre.append(node);
        this.answer.append(pre);
      } else {
        node = el(type === 'h' ? 'h3' : 'p');
        this.answer.append(node);
      }
    }
    node.append(document.createTextNode(''));
    this.block = node;
    while (this.answer.childElementCount > MAX_BLOCKS) this.answer.firstElementChild.remove();
  }

  // Folds the oldest colored tokens back into their block's plain text.
  settle(howMany) {
    for (const token of this.tail.splice(0, howMany)) {
      token.parentNode?.firstChild.appendData(token.textContent);
      token.remove();
    }
  }

  finish() {
    this.done = true;
    this.finishAt = this.anchorTime + ((this.source.total - this.anchorCount) * 1000) / this.config.rate;
    this.settle(this.tail.length);
    this.caret.remove();
    this.el.dataset.status = 'done';
  }

  renderMeter(now) {
    const { meter } = this;
    const total = Number.isFinite(this.source.total) ? ` of ${count.format(this.source.total)}` : '';
    write(meter.tokens, `${count.format(this.emitted)}${total}`);

    const running = this.el.dataset.status !== 'idle';
    const elapsed = running ? Math.max(0, now - this.startTime) / 1000 : 0;
    write(meter.time, elapsed < 60 ? `${elapsed.toFixed(1)} s` : formatDuration(elapsed));

    // Decimals follow the chosen rate, not the measured value, so the figure
    // keeps the same shape while it settles (14.9, 15.0, 14.9 and never 15).
    const generating = running ? (now - this.startTime) / 1000 - this.config.ttft : 0;
    const measured = this.emitted > 0 && generating > 0 ? this.emitted / generating : 0;
    write(meter.rate, measured.toFixed(this.config.rate < 100 ? 1 : 0));

    const first = this.firstAt === null ? 0 : (this.firstAt - this.startTime) / 1000;
    write(meter.first, `${first.toFixed(1)} s`);
  }
}

/* ---------- transport ---------- */

const runButton = byId('run');
const resetButton = byId('reset');
const RUN_LABELS = { idle: 'Run', running: 'Pause', paused: 'Resume', done: 'Run again' };

function setPhase(phase) {
  run.phase = phase;
  runButton.textContent = RUN_LABELS[phase];
  resetButton.disabled = phase === 'idle';
  document.body.dataset.phase = phase;
}

function tick(now) {
  if (ambient.on) {
    const gap = now - run.lastTick;
    if (gap < AMBIENT_FRAME_MS) {
      run.frame = requestAnimationFrame(tick);
      return;
    }
    // After a long gap, carry on from here instead of replaying what was missed.
    if (gap > STALL_MS) for (const lane of lanes) lane.shift(gap);
  }
  run.lastTick = now;
  let finished = true;
  for (const lane of lanes) finished = lane.step(now) && finished;
  if (finished) {
    setPhase('done');
    return;
  }
  run.frame = requestAnimationFrame(tick);
}

function startRun() {
  if (!lanes[0].source.cycle) return;
  cancelAnimationFrame(run.frame);
  const now = performance.now();
  run.lastTick = now;
  for (const lane of lanes) lane.start(now);
  setPhase('running');
  run.frame = requestAnimationFrame(tick);
}

function pauseRun() {
  cancelAnimationFrame(run.frame);
  run.pausedAt = performance.now();
  setPhase('paused');
}

function resumeRun() {
  const now = performance.now();
  const delta = now - run.pausedAt;
  run.lastTick = now;
  for (const lane of lanes) lane.shift(delta);
  setPhase('running');
  run.frame = requestAnimationFrame(tick);
}

function clearRun() {
  cancelAnimationFrame(run.frame);
  for (const lane of lanes) lane.clear();
  setPhase('idle');
}

function toggleRun() {
  if (run.phase === 'running') pauseRun();
  else if (run.phase === 'paused') resumeRun();
  else startRun();
}

function rebuildScript() {
  script = makeScript();
  clearRun();
}

/* ---------- lanes ---------- */

const lanesEl = byId('lanes');
const addLaneButton = byId('add-lane');

function syncLanes() {
  lanesEl.dataset.count = String(lanes.length);
  for (const lane of lanes) lane.removeButton.hidden = lanes.length === 1;
  addLaneButton.disabled = lanes.length >= MAX_LANES;
  state.lanes = lanes.map((lane) => lane.config);
  saveState();
}

function mountLane(config) {
  const lane = new Lane(config);
  lanes.push(lane);
  lanesEl.append(lane.el);
  lane.sizeMeter();
  return lane;
}

function addLane() {
  if (lanes.length >= MAX_LANES) return;
  const fastest = Math.max(...lanes.map((lane) => lane.config.rate));
  clearRun();
  const lane = mountLane({ rate: clamp(Math.round(fastest * 10), 1, SLIDER_TOP), ttft: 0, preset: null });
  syncLanes();
  lane.num.focus();
}

function removeLane(lane) {
  if (lanes.length === 1) return;
  clearRun();
  lanes.splice(lanes.indexOf(lane), 1);
  lane.el.remove();
  syncLanes();
}

/* ---------- published benchmarks ---------- */

const presetDialog = byId('presets');
const presetSearch = byId('preset-search');
const presetFilter = byId('preset-filter');
const presetList = byId('preset-list');
let presetTarget = null;
let presetCategory = 'all';

function buildPresetFilter() {
  const used = CATEGORIES.filter((category) => PRESETS.some((preset) => preset.category === category.id));
  for (const { id, label } of [{ id: 'all', label: 'All' }, ...used]) {
    const option = el('label');
    const input = el('input');
    input.type = 'radio';
    input.name = 'preset-category';
    input.value = id;
    input.checked = id === presetCategory;
    option.append(input, el('span', '', label));
    presetFilter.append(option);
  }
  presetFilter.addEventListener('change', (event) => {
    presetCategory = event.target.value;
    renderPresets();
  });
}

function renderPresets() {
  const words = presetSearch.value.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = PRESETS.filter((preset) => {
    if (presetCategory !== 'all' && preset.category !== presetCategory) return false;
    const haystack = [preset.hardware, preset.hardware_detail, preset.model, preset.quant, preset.runtime, preset.source]
      .join(' ')
      .toLowerCase();
    return words.every((word) => haystack.includes(word));
  });

  const groups = new Map();
  for (const preset of matches) {
    if (!groups.has(preset.hardware)) groups.set(preset.hardware, []);
    groups.get(preset.hardware).push(preset);
  }

  presetList.replaceChildren();
  if (groups.size === 0) {
    presetList.append(el('p', 'empty', 'Nothing matches that search. Try a shorter name, such as “4090” or “Llama”.'));
    return;
  }
  for (const [hardware, entries] of groups) {
    const section = el('section', 'preset-group');
    const heading = el('h3', '', hardware);
    const [{ hardware_detail: detail }] = entries;
    if (detail && entries.every((entry) => entry.hardware_detail === detail)) heading.append(el('small', '', detail));
    const list = el('ul');
    for (const preset of entries.sort((a, b) => b.tps - a.tps)) {
      const row = el('li');
      const pick = el('button', 'preset-row');
      pick.type = 'button';
      const setup = [preset.quant, preset.runtime].filter(Boolean).join(', ');
      const name = el('span', 'preset-name', preset.model);
      if (setup) name.append(el('small', '', setup));
      if (preset.note) name.append(el('span', 'preset-note', preset.note));
      const speed = el('span', 'preset-speed', formatRate(preset.tps));
      speed.append(el('small', '', 'tok/s'));
      pick.append(name, speed);
      pick.addEventListener('click', () => applyPreset(preset));
      const source = el('a', 'preset-link', preset.source);
      const month = formatMonth(preset.source_date);
      if (month) source.append(el('small', '', month));
      source.href = preset.source_url;
      source.target = '_blank';
      source.rel = 'noreferrer';
      source.title = preset.source_title ?? preset.source_url;
      row.append(pick, source);
      list.append(row);
    }
    section.append(heading, list);
    presetList.append(section);
  }
}

function openPresets(lane) {
  presetTarget = lane;
  presetSearch.value = '';
  renderPresets();
  presetDialog.showModal();
  presetSearch.focus();
}

function applyPreset(preset) {
  const lane = presetTarget ?? lanes[0];
  lane.config.preset = {
    hardware: preset.hardware,
    model: preset.model,
    quant: preset.quant,
    runtime: preset.runtime,
    url: preset.source_url,
    source: preset.source,
    title: preset.source_title,
  };
  lane.setRate(preset.tps, { keepPreset: true });
  if (typeof preset.ttft_s === 'number') lane.setTtft(preset.ttft_s);
  presetDialog.close();
}

/* ---------- your own text ---------- */

const customDialog = byId('custom');
const customText = byId('custom-text');
const customCount = byId('custom-count');
const editCustomButton = byId('edit-custom');

function syncCustomCount() {
  const text = customText.value;
  const tokens = buildScript({ prompt: '', text }, 'long').total;
  const words = text.match(/\S+/g)?.length ?? 0;
  customCount.textContent = tokens
    ? `About ${count.format(tokens)} tokens, ${count.format(words)} words`
    : 'Nothing pasted yet';
}

function openCustom() {
  customText.value = state.customText;
  syncCustomCount();
  customDialog.returnValue = 'cancel';
  customDialog.showModal();
  customText.focus();
}

/* ---------- themes ---------- */

const themeSelect = byId('theme');
const themeIds = [...themeSelect.options].map((option) => option.value);

function applyTheme() {
  if (!themeIds.includes(state.theme)) state.theme = 'system';
  document.documentElement.dataset.theme = state.theme;
  themeSelect.value = state.theme;
  // The terminal themes change the font, so the counters are measured again.
  for (const lane of lanes) lane.sizeMeter();
}

function setTheme(id) {
  state.theme = id;
  saveState();
  applyTheme();
}

function cycleTheme(step) {
  const next = themeIds.indexOf(state.theme) + step + themeIds.length;
  setTheme(themeIds[next % themeIds.length]);
}

/* ---------- background mode ---------- */

const ambientDialog = byId('ambient');
const ambientForm = byId('ambient-form');
const appWindow = window.__TAURI__?.window?.getCurrentWindow?.() ?? null;

function buildAmbientChoices() {
  const group = byId('ambient-channel');
  for (const { id, label, about } of CHANNELS) {
    const option = el('label');
    const input = el('input');
    input.type = 'radio';
    input.name = 'channel';
    input.value = id;
    option.append(input, el('b', '', label), el('small', '', about));
    group.append(option);
  }
}

function openAmbient() {
  const fields = ambientForm.elements;
  fields.channel.value = state.ambient.channel;
  fields.size.value = state.ambient.size;
  for (const name of ['fullscreen', 'awake', 'chrome']) fields[name].checked = state.ambient[name];
  ambientDialog.returnValue = 'cancel';
  ambientDialog.showModal();
}

async function setFullscreen(on) {
  try {
    if (appWindow) await appWindow.setFullscreen(on);
    else if (on) await document.documentElement.requestFullscreen();
    else if (document.fullscreenElement) await document.exitFullscreen();
  } catch {
    // Full screen was refused; background mode carries on in the window.
  }
}

async function holdWake() {
  try {
    ambient.wake = (await navigator.wakeLock?.request('screen')) ?? null;
  } catch {
    // The system can refuse, for instance on low battery. The stream still runs.
  }
}

function releaseWake() {
  ambient.wake?.release().catch(() => {});
  ambient.wake = null;
}

// Shows the pointer and the exit button, then hides them again once the mouse rests.
function stir() {
  delete document.body.dataset.idle;
  clearTimeout(ambient.idleTimer);
  ambient.idleTimer = setTimeout(() => {
    document.body.dataset.idle = '';
  }, IDLE_MS);
}

function enterAmbient() {
  const { channel, size, fullscreen, awake, chrome } = state.ambient;
  const { body } = document;
  ambient.on = true;
  ambient.typed = '';
  body.dataset.ambient = channel;
  body.dataset.size = size;
  if (chrome) delete body.dataset.bare;
  else body.dataset.bare = '';

  if (channel === 'current') script = makeScript('endless');
  for (const lane of lanes) {
    lane.feed = channel === 'current' ? null : createFeed({ channel, rate: () => lane.config.rate });
  }
  startRun();
  stir();
  if (fullscreen) setFullscreen(true);
  if (awake) holdWake();
}

function exitAmbient() {
  if (!ambient.on) return;
  const { body } = document;
  ambient.on = false;
  clearTimeout(ambient.idleTimer);
  for (const key of ['ambient', 'size', 'bare', 'idle']) delete body.dataset[key];
  for (const lane of lanes) {
    clearTimeout(lane.retuneTimer);
    lane.feed = null;
  }
  rebuildScript();
  setFullscreen(false);
  releaseWake();
}

// A word typed while background mode runs can change what the stream says.
function typeSecret(letter) {
  ambient.typed = (ambient.typed + letter).slice(-12);
  const word = SECRET_WORDS.find((candidate) => ambient.typed.endsWith(candidate));
  if (!word) return;
  ambient.typed = '';
  let theme = null;
  for (const lane of lanes) theme = lane.feed?.interrupt(lane.emitted, word) ?? theme;
  if (theme) setTheme(theme);
}

function ambientKey(event) {
  if (!ambient.on || document.querySelector('dialog[open]')) return;
  if (event.key === 'Escape') {
    exitAmbient();
    return;
  }
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.target.closest('input, select, textarea')) return;

  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    cycleTheme(event.key === 'ArrowRight' ? 1 : -1);
  } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
    event.preventDefault();
    const step = (event.shiftKey ? 10 : 1) * (event.key === 'ArrowUp' ? 1 : -1);
    for (const lane of lanes) lane.setRate(Math.max(1, Math.round(lane.config.rate) + step));
  } else if (/^[a-z]$/i.test(event.key)) {
    typeSecret(event.key.toLowerCase());
  }
}

/* ---------- wiring ---------- */

function bindSegment(id, key, onChange) {
  const group = byId(id);
  const sync = () => {
    for (const input of group.querySelectorAll('input')) input.checked = input.value === state[key];
  };
  group.addEventListener('change', (event) => onChange(event.target.value, sync));
  sync();
  return sync;
}

function applyHighlight() {
  document.body.dataset.highlight = state.highlight;
}

const syncSample = bindSegment('sample', 'sample', (value, sync) => {
  if (value === 'custom' && !state.customText.trim()) {
    sync(); // stay on the current reply until there is text to use
    openCustom();
    return;
  }
  state.sample = value;
  editCustomButton.hidden = value !== 'custom';
  saveState();
  rebuildScript();
});

bindSegment('length', 'length', (value) => {
  state.length = value;
  saveState();
  rebuildScript();
});

bindSegment('highlight', 'highlight', (value) => {
  state.highlight = value;
  saveState();
  applyHighlight();
  // Switching modes mid-stream would leave half the reply in the old style.
  if (run.phase !== 'idle') startRun();
});

customText.addEventListener('input', syncCustomCount);
customDialog.addEventListener('close', () => {
  if (customDialog.returnValue !== 'use' || !customText.value.trim()) return;
  state.customText = customText.value;
  state.sample = 'custom';
  editCustomButton.hidden = false;
  syncSample();
  saveState();
  rebuildScript();
});
editCustomButton.addEventListener('click', openCustom);
editCustomButton.hidden = state.sample !== 'custom';

presetSearch.addEventListener('input', renderPresets);
for (const dialog of [presetDialog, customDialog, ambientDialog]) {
  dialog.addEventListener('click', (event) => {
    if (event.target.closest('[data-close]')) dialog.close();
    // Clicking the dimmed area outside the sheet closes it where closedby is unsupported.
    else if (event.target === dialog) dialog.close();
  });
}

themeSelect.addEventListener('change', () => setTheme(themeSelect.value));

byId('open-ambient').addEventListener('click', openAmbient);
byId('ambient-exit').addEventListener('click', exitAmbient);
ambientDialog.addEventListener('close', () => {
  if (ambientDialog.returnValue !== 'start') return;
  const fields = ambientForm.elements;
  state.ambient = {
    channel: fields.channel.value,
    size: fields.size.value,
    fullscreen: fields.fullscreen.checked,
    awake: fields.awake.checked,
    chrome: fields.chrome.checked,
  };
  saveState();
  enterAmbient();
});
document.addEventListener('keydown', ambientKey);
for (const type of ['pointermove', 'pointerdown', 'keydown']) {
  document.addEventListener(type, () => {
    if (ambient.on) stir();
  });
}
// In a browser, Esc leaves full screen without telling the page which key it was.
document.addEventListener('fullscreenchange', () => {
  if (!appWindow && !document.fullscreenElement && state.ambient.fullscreen) exitAmbient();
});
// A wake lock is dropped whenever the window is hidden; take it again on return.
document.addEventListener('visibilitychange', () => {
  if (ambient.on && state.ambient.awake && document.visibilityState === 'visible') holdWake();
});

runButton.addEventListener('click', toggleRun);
resetButton.addEventListener('click', clearRun);
addLaneButton.addEventListener('click', addLane);

document.addEventListener('keydown', (event) => {
  if (event.key !== ' ' || event.repeat || document.querySelector('dialog[open]')) return;
  if (event.target.closest('input, textarea, button, select, a, label')) return;
  event.preventDefault();
  toggleRun();
});

// Inside the desktop app, links open in the system browser instead of the app window.
document.addEventListener('click', (event) => {
  const link = event.target.closest('a[target="_blank"]');
  const opener = window.__TAURI__?.opener;
  if (!link || !opener) return;
  event.preventDefault();
  opener.openUrl(link.href);
});

applyHighlight();
buildPresetFilter();
buildAmbientChoices();
for (const config of state.lanes) mountLane(config);
applyTheme();
syncLanes();
setPhase('idle');
