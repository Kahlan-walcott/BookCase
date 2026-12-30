// Reads book titles from photos using the local vision model (see ollama.js).
const { chat, parseBookList } = require('./ollama');

const PROMPT_SHELF = `This photo shows part of a bookshelf. List every book whose title you can read on its spine or cover, reading from left to right. Spines may be sideways; read them anyway. Include a partly visible title only if its words are clear. Do not guess or invent titles. Skip bookends, decorations, and anything that is not a book.
Respond with JSON only, in this exact shape: {"books":[{"title":"...","author":"..."}]}
Use an empty string for an author you cannot read.`;

const PROMPT_COVER = `This photo shows one book cover. Read the title and the author exactly as printed.
Respond with JSON only, in this exact shape: {"books":[{"title":"...","author":"..."}]}
Use an empty string for an author you cannot read.`;

// imageDataUrl: a JPEG or PNG data URL. kind: 'cover' or 'shelf'.
async function readBooks(imageDataUrl, kind) {
  const match = /^data:image\/[a-z+]+;base64,(.+)$/.exec(imageDataUrl || '');
  if (!match) throw Object.assign(new Error('Send a JPEG or PNG photo.'), { status: 400 });

  const text = await chat({
    prompt: kind === 'cover' ? PROMPT_COVER : PROMPT_SHELF,
    images: [match[1]]
  });
  return parseBookList(text);
}

module.exports = { readBooks };