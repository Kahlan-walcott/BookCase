// Suggests books similar to one the user picked. Suggestions come from the local model,
// then each one is checked against the Open Library catalog for its real title, author, and ISBN.
const { chat, parseBookList } = require('./ollama');
const { verifyAll, mergeBooks } = require('./catalog');

async function recommendBooks({ title, author }) {
  const about = author ? `"${title}" by ${author}` : `"${title}"`;
  const prompt = `A reader enjoyed the book ${about}. Suggest 3 real, published books they would be likely to enjoy next, with similar themes, tone, or genre. Do not suggest ${about} itself, and do not suggest another book from the same series. Only suggest books you are confident exist.
Respond with JSON only, in this exact shape: {"books":[{"title":"...","author":"..."}]}`;

  const text = await chat({ prompt });
  const candidates = parseBookList(text)
    .filter((b) => b.title.toLowerCase() !== title.toLowerCase());
  return verifyAll(mergeBooks(candidates, 3));
}

module.exports = { recommendBooks };