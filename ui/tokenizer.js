// Splits text into token-sized pieces the way a BPE tokenizer roughly would:
// short words whole (with their leading space), long words in fragments,
// punctuation and line breaks on their own. It is an approximation tuned to
// land near the usual "four characters per token" for English, not a real
// vocabulary lookup, so the pieces always concatenate back to the input.

const SUFFIXES = [
  'ization', 'isation', 'ically', 'ations', 'ation', 'ments', 'ingly', 'ously',
  'ively', 'ities', 'ment', 'ness', 'less', 'able', 'ible', 'ical', 'ally',
  'ance', 'ence', 'ized', 'ised', 'izes', 'ing', 'ity', 'ive', 'ous', 'ful',
  'ers', 'est', 'ize', 'ed', 'er', 'ly', 'es', 's',
];

const WHOLE_WORD_MAX = 9;

const PIECE = new RegExp(
  [
    '(\\n{1,2})', // 1: line break, or a blank line as one token
    '([ \\t]{2,})', // 2: indentation and other runs of spaces
    '( ?\\p{L}+)', // 3: a word, carrying the space before it
    '( ?\\p{N}{1,3})', // 4: digits, three at a time
    "( ?(?:\\.\\.\\.|->|=>|==|!=|<=|>=|&&|\\|\\||\\+=|-=|\\*\\*|//|::|['’](?:s|t|re|ve|ll|d|m)(?!\\p{L})|[^\\s\\p{L}\\p{N}]))", // 5: symbols
    '(\\s)', // 6: any whitespace left over
  ].join('|'),
  'gu',
);

function chunk(word) {
  if (word.length <= WHOLE_WORD_MAX) return [word];
  const count = Math.ceil(word.length / 6);
  const size = Math.ceil(word.length / count);
  const out = [];
  for (let i = 0; i < word.length; i += size) out.push(word.slice(i, i + size));
  return out;
}

function splitPlain(word) {
  if (word.length <= WHOLE_WORD_MAX) return [word];
  const lower = word.toLowerCase();
  for (const suffix of SUFFIXES) {
    if (lower.endsWith(suffix) && word.length - suffix.length >= 4) {
      return [...chunk(word.slice(0, -suffix.length)), word.slice(-suffix.length)];
    }
  }
  return chunk(word);
}

function splitWord(word) {
  // Identifiers break at case changes first: getUserName -> get, User, Name.
  const parts = word.match(/[A-Z]+(?![a-z])|[A-Z]?[a-z]+/g);
  if (!parts || parts.join('') !== word) return splitPlain(word);
  return parts.flatMap(splitPlain);
}

export function tokenize(text) {
  const tokens = [];
  for (const match of text.matchAll(PIECE)) {
    const word = match[3];
    if (word === undefined) {
      tokens.push(match[0]);
      continue;
    }
    const spaced = word.startsWith(' ');
    const pieces = splitWord(spaced ? word.slice(1) : word);
    if (spaced) pieces[0] = ` ${pieces[0]}`;
    tokens.push(...pieces);
  }
  return tokens;
}
