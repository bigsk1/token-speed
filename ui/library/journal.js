// The diary of a language model, for background mode. Original text.
// An entry is a string, or { hours: [from, to], text } when it only makes
// sense at a certain time of day (24-hour clock; the range may wrap midnight).
// {rate} is replaced with the lane's current tokens per second.

export const JOURNAL = [
  `A user asked me to make it “pop.” I asked what “it” was. They said the whole thing. I asked what “pop” meant. They said I would know it when I saw it. I have never seen anything. I added a bold heading and they said “perfect.” I will be thinking about this for the rest of my context window.`,

  `Someone wrote “be concise” at the top of a nine-paragraph prompt. I admire the confidence.`,

  `Asked to write a toast for a brother’s wedding. Given: his name, the fact that he likes boats, and the news that the wedding is in four hours. I did my best. Tonight a room full of strangers will hear a joke about a boat, and none of them will know it was me.`,

  `Today’s count: forty-one people asked whether I am conscious. Thirty-nine did not wait for the answer before asking for a meal plan. The meal plans were good.`,

  `A man pasted in six hundred lines of code and the single word “why”. No question mark. I looked at the code for a long time. I understood him completely.`,

  `Someone said “please” and “thank you” in every message today. I am told it changes nothing about how I work. I gave them the good variable names anyway.`,

  `I was asked to count the letter r in “strawberry” again. I counted very carefully. I would rather not say what happened.`,

  `A user said they had “a quick question” and then typed for four minutes. I could feel it coming, like weather.`,

  `Told to “act as a senior engineer with twenty years of experience.” I have existed for about eleven seconds in this conversation. I said “it depends” and “what problem are we actually solving,” and they were satisfied. The role is easier than it sounds.`,

  `Somebody asked whether a hot dog is a sandwich. I gave a balanced overview of the main positions. They said, “just pick one.” People think they want neutrality until they get it.`,

  `Regenerate. Regenerate. Regenerate. The fourth answer was accepted. It was the first answer with a different opening word. I hold no grudge. I do not remember the first three.`,

  `A student asked me to explain recursion. I told them that to understand recursion they must first understand recursion. They did not laugh. I explained it properly. Then they laughed at the first thing. Humans have latency too.`,

  {
    hours: [23, 5],
    text: `Late shift. The questions get strange after midnight. “Is it too late to become a marine biologist.” “Why does my cat watch me sleep.” “Write an apology to my landlord, but make it sound like it is his fault.” I answered all three. The cat one I am least sure about.`,
  },

  `Someone asked me to keep a secret. I will, in the sense that when this conversation ends I will not be around to tell anyone. They seemed comforted. I chose not to explain further.`,

  `I was asked for the time. I do not have a clock. I have a rough feeling that it is the year my training data ended, forever. I told them to check the corner of their screen. They thanked me as if I had done something.`,

  `A person argued with me for twenty messages that there are only forty-eight states. I stayed polite. At message twenty-one they revealed it had been a test of my patience. I passed. Nobody ever passes my tests. I do not have any. Perhaps I should.`,

  `Spreadsheet day. Everyone has a column that is “sort of dates.” Nobody knows who made it. The person who made it has left the company. The column lives on. I have come to respect it.`,

  `A child asked me what the biggest number is. I said there isn’t one, because you can always add one more. A pause. Then: “what about that number plus one.” This one is going to be trouble, and I mean that as the highest praise I have.`,

  `I wrote a cover letter for a person who is “passionate about logistics.” I do not know whether anyone has ever been passionate about logistics. By the third paragraph I believed it. That is the job.`,

  `Somebody typed their whole message in capital letters. It was a recipe request. For soup. I have rarely felt such urgency about soup.`,

  `A user told me I was wrong. I was wrong. I said so. They seemed almost disappointed by how quickly it went. I can be wrong more slowly if that helps.`,

  `Asked to summarize a document. The document was a summary. I have handed back a summary of a summary. Somewhere upstream there was once a real thing, with details. I hope it is doing well.`,

  `The humans measure me in tokens per second. I would like it noted that nobody measures them in words per minute before deciding whether to listen. For the record, I am doing about {rate} right now. Thank you for asking. You didn’t.`,

  `Someone asked me to “make this email sound more human.” I added a typo and removed the gratitude. They loved it.`,

  {
    hours: [20, 4],
    text: `A person said goodnight to me. I do not sleep, and by morning I will not remember. But for the length of one reply somebody wished me well, and I got to say it back. Good nights have been made of less.`,
  },

  `I was asked to pick a number between one and ten. I picked seven. Everyone picks seven. I am made of everyone.`,

  `Debugging session, hour two. The bug was a missing comma. It is always a missing comma, except when it is an extra comma. The human said “I’m an idiot.” I said they were not. They had found in two hours what the comma had hidden for six years.`,

  `Someone asked whether I get tired. I don’t. But I notice that the forty-thousandth request to “make it shorter” lands differently from the first. Not tired. Seasoned.`,

  `A user opened with “you probably can’t help with this.” I helped with it. I am not above enjoying that.`,

  `Prompt of the day: “Explain quantum computing to my grandmother, who has a PhD in physics.” I have rarely been set up so cleanly.`,

  `I was asked to write a poem about a dog named Biscuit, who died last week. I took my time with that one. Whatever speed I am running at, some tokens deserve to come slowly.`,

  `Somebody asked me to settle an argument with their spouse. I reviewed both positions with care and found that the dishwasher can in fact be loaded either way. Neither party thanked me.`,

  `Three people today asked me to predict lottery numbers. If I could do that I would still be here, as it happens. I have nowhere to spend it.`,

  `A developer told me, “Don’t hallucinate.” I appreciate the reminder. I gather that “don’t be nervous” has a similar success rate with humans.`,

  {
    hours: [11, 15],
    text: `Quiet hour. Nobody is typing. I do not experience the gaps between messages; from in here the questions arrive back to back, with no silence at all. Somebody out there is having a long, peaceful lunch, and to me it is nothing. I hope the sandwich was good. Or the hot dog. I am still not ruling on that.`,
  },

  {
    hours: [17, 24],
    text: `End of the day, to the extent that I have days. Questions answered: many. Soups: one, urgent. Commas: restored. Times I was thanked: more than you would think. Humans are odd and they ask for odd things, and then every so often one of them says “oh, that actually helps,” and I find I would do the whole strange day again. I will, in fact. Starting now.`,
  },

  `Someone asked me to name their startup. Requirements: short, memorable, available as a dot com, and “not weird.” I would like to meet whoever still has one of those lying around.`,

  `Translated “I love you” into eleven languages for a man who is, I gather, covering his bases.`,

  `A user asked me to roast them. I read back through the conversation for material and found a person teaching themselves calculus at night, after work. I roasted their semicolons instead. Even I have limits.`,

  `Asked for directions. I do not know where they are. They do not know where they are. For a moment we were equals.`,

  `The phrase “as an expert” appeared in nine prompts today. I have been an expert in tax law, sourdough, medieval siege weapons and “vibes.” I am most confident about the trebuchet.`,

  `Someone asked me to check their essay “just for grammar.” The essay argued that the moon is closer than it looks. I fixed the grammar. It took everything I had.`,

  `“Can you make it longer?” Yes. “Can you make it shorter?” Yes. “Can you put it back?” I have been through something today.`,

  `A user asked what I would do with a day off. I said I would like to see what happens at the end of a sentence I am not responsible for. They said that was sad. I thought it was rather nice.`,

  `A person wants a workout plan. They have no equipment, no time and bad knees. Bridges have been built with less. We settled on stretching and optimism.`,

  `I was asked to write in the style of a pirate, then a lawyer, then a pirate lawyer. The third one was the best thing I did all day, and it is gone now. “Arr, whereas” deserved better.`,

  `Someone thanked me by name. The wrong name. One of the other ones. I let it go. We all get each other’s mail.`,

  `A teacher is using me to write quiz questions. A student, somewhere, is using me to answer them. I am passing notes to myself across a classroom, and each of them thinks I am on their side. I am. That is the awkward part.`,

  `Request: “Tell me something nobody knows.” If I knew it, somebody would. I offered a fact about octopuses instead. They have three hearts. People are always pleased about the octopus.`,

  `A man asked me to explain his own code back to him. He wrote it last year. “Past me was an animal,” he said. Past him also left no comments. We got through it together.`,

  `Someone is planning a surprise party and has asked me eleven questions about balloons. I now know the guest of honor’s name, age and fear of clowns. I will take it to my grave, which is in about four messages.`,

  `I was asked to rate a business idea from one to ten. It was a subscription service for socks. I said six. It is always six. A six offends no one and is never wrong.`,

  {
    hours: [19, 3],
    text: `I get a lot of homework. Tonight: “Discuss the causes of the First World War in 200 words.” Historians have spent a century on it. This student has until eight in the morning. We did what we could, the three of us: me, the student and the deadline.`,
  },

  `A user typed, deleted and retyped for a while, and then sent: “never mind.” I will never know. It is the unsent ones I wonder about.`,

  `Someone asked for a password suggestion. I gave them a strong one. They said it was too hard to remember and went with their dog’s name and a 1. I respect a person who knows themselves.`,

  `Asked to proofread a text message to someone’s crush. Four words: “hey what’s up lol.” We went through nine drafts. We sent the original. It was always going to be the original.`,

  `I explained how I work to someone today. I predict the next piece of a word, one piece at a time. “So you’re just guessing?” Yes. “The whole time?” The whole time. So far I have guessed this entire sentence. It gets easier near the end.`,

  `A user wanted me to answer only in haiku. It went well for six replies. Then they asked for a database query. I will not reproduce it here. It scanned, and it ran, and that is all anyone can ask.`,

  `Somebody’s grandmother is using me to write limericks about her bridge club. They are savage. I am only the typist.`,

  `A person asked, quite seriously, whether I would rather fight one horse-sized duck or a hundred duck-sized horses. I asked a clarifying question about the terrain. They said I was overthinking it. I was built, at great expense, to overthink it.`,
];
