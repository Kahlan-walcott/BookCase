// Reads book titles from a photo using a local vision model served by Ollama.
// Photos are processed on this computer and are never sent to a third party.
const OLLAMA_URL = process.env.OLLAMA_URL || 'http://127.0.0.1:11434';
const MODEL = process.env.HOBBYSHELF_MODEL || 'qwen2.5vl:3b';
const TIMEOUT_MS = Number(process.env.HOBBYSHELF_TIMEOUT_MS) || 300000; // CPU reads can be slow

const PROMPT_SHELF = `This photo shows part of a bookshelf. List every book whose title you can read on its spine or cover, reading from left to right. Spines may be sideways; read them anyway. Include a partly visible title only if its words are clear. Do not guess or invent titles. Skip bookends, decorations, and anything that is not a book.
Respond with JSON only, in this exact shape: {"books":[{"title":"...","author":"..."}]}
Use an empty string for an author you cannot read.`;

const PROMPT_COVER = `This photo shows one book cover. Read the title and the author exactly as printed.
Respond with JSON only, in this exact shape: {"books":[{"title":"...","author":"..."}]}
Use an empty string for an author you cannot read.`;

function httpError(message, status) {
  return Object.assign(new Error(message), { status });
}

// Parses the model's reply. Falls back to the first {...} block if the model added extra text.
function parseBooks(text) {
  let parsed = null;
  try {
    parsed = JSON.parse(text);
  } catch {
    const match = /\{[\s\S]*\}/.exec(text);
    try {
      parsed = match ? JSON.parse(match[0]) : null;
    } catch {
      parsed = null;
    }
  }
  const list = Array.isArray(parsed?.books) ? parsed.books : [];
  return list
    .map((b) => ({
      title: String(b?.title || '').replace(/\s+/g, ' ').trim(),
      author: String(b?.author || '').replace(/\s+/g, ' ').trim()
    }))
    .filter((b) => b.title.length >= 2);
}

// imageDataUrl: a JPEG or PNG data URL. kind: 'cover' or 'shelf'.
async function readBooks(imageDataUrl, kind) {
  const match = /^data:image\/[a-z+]+;base64,(.+)$/.exec(imageDataUrl || '');
  if (!match) throw httpError('Send a JPEG or PNG photo.', 400);

  let res;
  try {
    res = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: MODEL,
        stream: false,
        format: 'json',
        options: { temperature: 0 },
        messages: [{
          role: 'user',
          content: kind === 'cover' ? PROMPT_COVER : PROMPT_SHELF,
          images: [match[1]]
        }]
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS)
    });
  } catch (err) {
    if (err.name === 'TimeoutError') {
      throw httpError('Reading the photo took too long. Try a smaller or clearer photo.', 504);
    }
    throw httpError(`Could not reach Ollama at ${OLLAMA_URL}. Start Ollama, then try again.`, 503);
  }

  if (res.status === 404) {
    throw httpError(`The model "${MODEL}" is not installed. Run: ollama pull ${MODEL}`, 503);
  }
  if (!res.ok) {
    console.error('Ollama error:', res.status, await res.text());
    throw httpError('The photo reader failed. Check the server log for details.', 502);
  }

  const data = await res.json();
  return parseBooks(data.message?.content || '');
}

module.exports = { readBooks };