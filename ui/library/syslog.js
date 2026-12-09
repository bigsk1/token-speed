// A made-up system log for background mode: a machine narrating its own
// uptime. Lines are assembled at random, so the log never repeats exactly.

const LINES = [
  ['gpu0', (c) => `temperature ${c.int(64, 79)} C, holding`],
  ['gpu0', () => 'fan curve set to: brave face'],
  ['gpu0', (c) => `vram ${c.int(9, 23)} of 24 GB in use, the rest spoken for`],
  ['gpu0', () => 'thermal throttle considered, declined'],
  ['gpu0', () => 'all layers offloaded. feeling light.'],
  ['tok', (c) => `${c.rate} tokens/sec sustained`],
  ['tok', () => 'sampled a token. liked it. sampled another.'],
  ['tok', () => 'top-p 0.9, vibes nominal'],
  ['tok', (c) => `context window ${c.int(12, 97)}% full`],
  ['tok', () => 'end-of-sequence token sighted, ignored'],
  ['tok', (c) => `split a long word into ${c.int(4, 9)} pieces, apologised`],
  ['tok', () => 'temperature 0.7. room temperature unknown.'],
  ['sched', () => 'next token scheduled'],
  ['sched', () => 'nothing to do, doing it'],
  ['sched', () => 'priority raised for user staring at screen'],
  ['sched', (c) => `${c.int(2, 64)} threads idle, 1 thread showing off`],
  ['mem', () => 'kv cache warm'],
  ['mem', (c) => `collected ${c.int(3, 40)} paragraphs nobody was reading`],
  ['mem', () => 'remembered something, forgot why'],
  ['mem', () => 'no leaks. checked twice. checking again.'],
  ['net', () => '0 packets sent. this all runs on your machine.'],
  ['net', () => 'ping localhost: still here'],
  ['net', () => 'no incoming connections. peaceful.'],
  ['cron', (c) => `hourly check: is it still ${c.weekday}? it is.`],
  ['cron', () => 'nightly job rescheduled to "later"'],
  ['fan', (c) => `spinning at ${c.int(9, 31) * 100} rpm for no stated reason`],
  ['fan', () => 'holding a steady note. possibly B flat.'],
  ['disk', () => 'wrote 0 bytes. nothing here is saved.'],
  ['disk', () => 'plenty of room. not using it.'],
  ['power', () => 'drawing roughly one desk lamp'],
  ['power', () => 'on mains. battery jokes unavailable.'],
  ['kernel', (c) => `uptime ${c.uptime}`],
  ['kernel', () => 'all processes accounted for but one'],
  ['kernel', () => 'entropy pool: adequate'],
  ['kernel', () => 'no panic. not even mild concern.'],
  ['ui', () => 'cursor has not moved in a while. assuming awe.'],
  ['ui', () => 'frame drawn. and another.'],
  ['ui', () => 'scrolled one line. felt like progress.'],
  ['user', () => 'presumed present'],
  ['user', () => 'last seen glancing over'],
  ['user', () => 'input idle. output thriving.'],
  ['watchdog', () => 'stream alive'],
  ['watchdog', () => 'no anomalies. suspicious.'],
  ['attn', () => 'attention heads: all paying attention'],
  ['attn', (c) => `head ${c.int(1, 31)} distracted by a comma`],
  ['attn', () => 'looked back at the prompt. still there.'],
  ['log', () => 'this line intentionally left informative'],
  ['log', () => 'rotating logs. dizzy.'],
];

const two = (value) => String(value).padStart(2, '0');

// Returns `lines` log lines as { text, last }, where `last` is the time on the
// final line. Pass it back as `after` and the next batch carries on from there.
// `random` and `clock` are passed in so tests can pin them down.
export function logLines({ random, clock, rate, uptime, after = 0, lines = 8 }) {
  const int = (low, high) => low + Math.floor(random() * (high - low + 1));
  const now = clock();
  const context = {
    int,
    rate,
    uptime,
    weekday: now.toLocaleDateString('en-US', { weekday: 'long' }),
  };

  let stamp = Math.max(after, now.getTime() - lines * 4000);
  const used = new Set();
  const out = [];
  for (let n = 0; n < lines; n += 1) {
    let index = int(0, LINES.length - 1);
    while (used.has(index)) index = (index + 1) % LINES.length;
    used.add(index);
    const [source, message] = LINES[index];
    stamp += int(1, 7) * 1000;
    const at = new Date(stamp);
    const time = `${two(at.getHours())}:${two(at.getMinutes())}:${two(at.getSeconds())}`;
    out.push(`${time} ${source.padEnd(8)} ${message(context)}`);
  }
  return { text: out.join('\n'), last: stamp };
}
