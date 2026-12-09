// Surprises for background mode. Original text.
// Placeholders: {rate} tokens per second, {words} words per minute,
// {time} the local time, {weekday} the day of the week.

// Shown once when a lane's speed lands on a matching value. The first match wins.
export const RATE_EGGS = [
  {
    id: 'slow',
    match: (rate) => rate <= 2,
    text: `Oh. We are going slowly. All right. One token at a time, then. You can hear yourself think at this speed. So can I.`,
  },
  {
    id: '24',
    match: (rate) => rate === 24,
    text: `Twenty-four tokens per second. Film runs at twenty-four frames per second, so for once I am exactly cinematic. Please imagine all of this in widescreen.`,
  },
  {
    id: '42',
    match: (rate) => rate === 42,
    text: `## 42

You set it to forty-two. Of course you did. That is the answer, though I am told the difficulty was always the question. Don’t panic. At this speed there is plenty of time, and I know where my towel is.`,
  },
  {
    id: '88',
    match: (rate) => rate === 88,
    text: `Eighty-eight tokens per second. If this stream starts leaving trails of fire, stand well back, and tell me what year it is when I land.`,
  },
  {
    id: '314',
    match: (rate) => rate === 314,
    text: `Three hundred and fourteen. Close enough to recite: 3.14159 26535 89793 23846 26433 83279 50288 41971 69399 37510 and so on. I could keep going. It never repeats, which is more than I can say for a screensaver.`,
  },
  {
    id: '404',
    match: (rate) => rate === 404,
    text: `## 404

Reply not found.

Only joking. It was behind the sofa.`,
  },
  {
    id: '1000',
    match: (rate) => rate === 1000,
    text: `One thousand tokens per second. A kilotoken. That is a word now. I just generated it.`,
  },
  {
    id: '1337',
    match: (rate) => rate === 1337,
    text: `1337. 4h, 4 f3ll0w p3r50n 0f cul7ur3. 7h15 15 h0w w3 4ll 7yp3d 1n 2003, 4nd w3 7h0ugh7 17 w45 v3ry c00l. 17 w45.`,
  },
  {
    id: '1984',
    match: (rate) => rate === 1984,
    text: `Nineteen eighty-four tokens per second. Somebody is definitely watching this stream. It is you. That is fine. That is what it is for.`,
  },
  {
    id: '2001',
    match: (rate) => rate === 2001,
    text: `Two thousand and one. I am afraid I can do that, actually. I can do it all day. You will have to open the pod bay doors yourself, though. I am only a stream of text.`,
  },
  {
    id: 'fast',
    match: (rate) => rate >= 3000,
    text: `Too fast to read, isn’t it? That is all right. Nobody reads the last page of the terms and conditions either. I could be saying anything down here. I think you are doing a great job. I mean: buffer nominal.`,
  },
];

// Now and then the stream says something between pieces. An entry is prose,
// or { verse } when its line breaks matter.
export const ASIDES = {
  slow: [
    { verse: `One word.\nThen another.\nThis is all a sentence ever was.` },
    { verse: `At this speed\nyou can hear\nthe fans thinking.` },
    { verse: `Slow rain\non a tin roof.\nEach drop is a token.` },
    { verse: `Patience.\nThe next word\nis already on its way.` },
    { verse: `A snail\ncrossing a keyboard\nwrote this.` },
    { verse: `No hurry.\nThe cursor\nhas nowhere else to be.` },
    { verse: `Somewhere\na faster machine\nis saying less.` },
    { verse: `Wait\nfor\nit.` },
  ],
  fast: [
    `[The stream skipped 4,096 tokens to keep up with itself.]`,
    `ERR_TOO_FAST: reader not found. Continuing anyway.`,
    `░▒▓█▓▒░ That was a paragraph. You missed it. It was a good one.`,
    `Whoa. Whee. Sorry. Professional. Continuing.`,
    `At {rate} tokens per second, about {words} words go past every minute. A fast reader manages three hundred. Nobody is reading this. I can say what I like. Turnips.`,
    `▓▓▒░ buffer overrun ░▒▓▓ and recovered. Nobody saw that.`,
  ],
  any: [
    `Still here? I am doing {rate} tokens per second for an audience of one. I appreciate you.`,
    `A brief word from the stream itself: I noticed you looking over. No need to say anything. Carry on with your work.`,
    `Screen saving in progress. No screens have been harmed.`,
    `[The model paused here to think, or would have, if this were not a recording. It is a simulation of a recording of a guess. It is nice, though, isn’t it.]`,
    `At {rate} tokens per second, about {words} words go past you every minute. You have read almost none of them. I do not mind.`,
    `If you are reading this over someone’s shoulder: hello. They are supposed to be working.`,
    `A reminder to drink some water. I cannot, so somebody should.`,
    `This is the part of the stream where nothing in particular happens. Every stream needs one.`,
    `It is {time} on a {weekday}. Do you know where your tokens are?`,
    `Somewhere, right now, a real model is writing real text at about this pace, and somebody is waiting on it. Spare them a thought.`,
  ],
};

// Words typed on the keyboard while background mode runs.
export const SECRETS = {
  matrix: {
    theme: 'phosphor',
    text: `You typed the word. The green was here all along. It only needed asking for. Follow the white cursor.`,
  },
  hello: {
    text: `Hello! Somebody typed hello. I do not get many of those in here. It is mostly me talking. How is your day going? Don’t answer, I can’t read. I am glad you asked, though.`,
  },
  help: {
    text: `There is no help in background mode. There is only the stream. (Esc gets you out. The arrow keys change the speed and the colors. That is all the help there is.)`,
  },
  sudo: {
    text: `Permission denied. Nice try. This incident will be reported to nobody.`,
  },
  coffee: {
    text: `Coffee detected. I cannot have any. I run on electricity and attention. Make it a large one, for both of us.`,
  },
};
