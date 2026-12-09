import { tokenize } from './tokenizer.js';

const FENCE = '```';

const CHAT_TEXT = `Tokens per second is the rate at which a model writes its reply. A token is a piece of text, usually a short word or a fragment of a longer one, and the model produces them one at a time. The number in a benchmark is how many of those pieces arrive each second once the reply is underway.

## Tokens are not words

In English, a token averages about four characters, which works out to roughly three quarters of a word. A common word like "the" or "speed" is a single token. A longer or rarer word gets split into pieces, so "quantization" might arrive as "quant" and "ization". Punctuation marks and line breaks count as tokens too.

That means 15 tokens per second is closer to 11 words per second. For comparison, most adults read non-fiction silently at around 240 words per minute, which is 4 words per second. Anything above 6 or 7 tokens per second is already outrunning a careful reader.

## What the number feels like

- Under 5 tokens per second, you wait on every word. It works for short answers and little else.
- Around 10 to 20, the text keeps slightly ahead of your eyes. Most people find this comfortable for conversation.
- From 30 to 60, paragraphs land faster than you can read them, and long answers stop feeling long.
- Past 100, a full reply appears in a few seconds, and the wait before the first word matters more than the stream itself.

## What it leaves out

Generation speed is only one part of the wait. Before the first token appears, the model has to read your prompt, and that step has its own rate, often quoted as prompt processing or prompt evaluation speed. With a long document or a big chat history, this pause can run to many seconds even on hardware that generates quickly.

Reasoning models add to the wait in another way. They write out their thinking before the answer, and those tokens are generated at the same rate as everything else. A model that thinks for 800 tokens at 20 tokens per second spends 40 seconds on it before you see the first line of the reply.

## Why the same machine gives different numbers

Speed depends on the model as much as the hardware. A larger model does more work for every token, so a 70 billion parameter model runs many times slower than an 8 billion parameter one on the same card. Quantization, which stores the weights at lower precision, makes a model smaller and usually faster at a small cost in quality. The runtime matters as well, and so does whether the whole model fits in fast memory. Once part of it spills into slower memory, the rate can fall off sharply.

So when a review quotes a single figure, check which model, which quantization and which runtime produced it. Then type the number in here and see whether you could live with it.`;

const CODE_TEXT = `The measurement itself is small. Count the tokens as they arrive and divide by the time since the first one.

${FENCE}python
import time


def tokens_per_second(stream):
    first = None
    count = 0
    for token in stream:
        if first is None:
            first = time.perf_counter()
        count += 1
    return count / (time.perf_counter() - first)
${FENCE}

It starts the clock at the first token, not when the request is sent, so the time the model spends reading the prompt is kept out of the figure.

## Against a local server

${FENCE}python
import json
import urllib.request

URL = "http://localhost:11434/v1/chat/completions"


def open_stream(prompt, model="llama3.1:8b"):
    body = json.dumps({
        "model": model,
        "stream": True,
        "messages": [{"role": "user", "content": prompt}],
    }).encode()
    request = urllib.request.Request(
        URL, data=body, headers={"Content-Type": "application/json"}
    )
    with urllib.request.urlopen(request) as response:
        for raw in response:
            line = raw.decode().strip()
            if not line.startswith("data: ") or line.endswith("[DONE]"):
                continue
            delta = json.loads(line[6:])["choices"][0]["delta"]
            if delta.get("content"):
                yield delta["content"]
${FENCE}

That opens a streaming request to any OpenAI-compatible server, such as Ollama or llama.cpp, and yields each piece of text as it arrives. Most servers send one token per piece, so counting pieces gets you close to the real figure.

${FENCE}python
if __name__ == "__main__":
    stream = open_stream("Explain how a heat pump works.")
    print(f"{tokens_per_second(stream):.1f} tokens per second")
${FENCE}

## The wait before the first token

Generation speed says nothing about how long the model takes to start. Time that separately, because a long prompt can make it the larger part of the wait.

${FENCE}python
def seconds_to_first_token(stream):
    sent = time.perf_counter()
    next(stream)
    return time.perf_counter() - sent
${FENCE}

A few things to keep in mind when you compare your result with a published figure:

- Run it more than once. The first request also loads the model into memory, which inflates the wait.
- Keep the prompt and the reply length the same between runs, because both change the average.
- Close other programs that use the GPU, and write down the quantization you tested.`;

export const SAMPLES = {
  chat: {
    prompt: 'What does “tokens per second” actually tell me about a model?',
    text: CHAT_TEXT,
  },
  code: {
    prompt: 'How do I measure tokens per second myself, in Python?',
    text: CODE_TEXT,
  },
};

export const LENGTHS = { short: 150, medium: 350, long: Infinity, endless: Infinity };

// A deliberately small Markdown subset: paragraphs, "## " headings,
// "- " list items and fenced code. Inline formatting is left as written.
export function parseBlocks(text) {
  const blocks = [];
  let paragraph = [];
  let code = null;

  const flush = () => {
    if (paragraph.length) blocks.push({ type: 'p', text: paragraph.join(' ') });
    paragraph = [];
  };

  for (const line of text.replace(/\r\n?/g, '\n').split('\n')) {
    if (code) {
      if (line.trimEnd() === FENCE) {
        blocks.push({ type: 'code', text: code.join('\n') });
        code = null;
      } else {
        code.push(line);
      }
    } else if (line.startsWith(FENCE)) {
      flush();
      code = [];
    } else if (/^#{1,6}\s/.test(line)) {
      flush();
      blocks.push({ type: 'h', text: line.replace(/^#{1,6}\s+/, '') });
    } else if (/^\s*[-*]\s+/.test(line)) {
      flush();
      blocks.push({ type: 'li', text: line.replace(/^\s*[-*]\s+/, '') });
    } else if (line.trim() === '') {
      flush();
    } else {
      paragraph.push(line.trim());
    }
  }
  if (code) blocks.push({ type: 'code', text: code.join('\n') });
  flush();
  return blocks.filter((block) => block.text.length > 0);
}

// Turns a reply into the ordered list of tokens the simulator emits.
// A break between blocks counts as one token, as it would for a real model.
// Shorter lengths end at whichever block boundary lands closest to the target,
// so a reply never stops in the middle of a sentence or right after a heading.
export function buildScript({ prompt, text }, length) {
  const target = LENGTHS[length] ?? Infinity;
  const endless = length === 'endless';
  const all = parseBlocks(text).map((block) => ({ ...block, pieces: tokenize(block.text) }));

  let keep = all.length;
  if (Number.isFinite(target)) {
    let total = 0;
    let best = Infinity;
    all.forEach((block, index) => {
      total += block.pieces.length + (index > 0 ? 1 : 0);
      if (block.type !== 'h' && Math.abs(total - target) < best) {
        best = Math.abs(total - target);
        keep = index + 1;
      }
    });
  }

  const blocks = all.slice(0, keep);
  const items = [];
  blocks.forEach((block, index) => {
    if (index > 0) items.push({ br: true });
    for (const piece of block.pieces) items.push({ t: piece, type: block.type });
  });
  if (endless && items.length) items.push({ br: true });

  return {
    prompt,
    blocks,
    endless,
    cycle: items.length,
    total: endless ? Infinity : items.length,
    at: (i) => items[i % items.length],
  };
}
