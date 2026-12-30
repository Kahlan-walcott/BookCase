// Shared connection to the local model served by Ollama.
// Photos and recommendation requests are processed on this computer and never sent to a third party.
const OLLAMA_URL = process.env.OLLAMA_URL || 'http://127.0.0.1:11434';
const MODEL = process.env.HOBBYSHELF_MODEL || 'qwen2.5vl:3b';
const TIMEOUT_MS = Number(process.env.HOBBYSHELF_TIMEOUT_MS) || 300000; // CPU reads can be slow

function httpError(message, status) {
  return Object.assign(new Error(message), { status });
}

// Sends one prompt (and optionally images) to the model and returns its text reply.
async function chat({ prompt, images = [] }) {
  const message = { role: 'user', content: prompt };
  if (images.length) message.images = images;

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
        messages: [message]
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS)
    });
  } catch (err) {
    if (err.name === 'TimeoutError') {
      throw httpError('The model took too long to respond. Try a smaller or clearer photo, or try again.', 504);
    }
    throw httpError(`Could not reach Ollama at ${OLLAMA_URL}. Start Ollama, then try again.`, 503);
  }

  if (res.status === 404) {
    throw httpError(`The model "${MODEL}" is not installed. Run: ollama pull ${MODEL}`, 503);
  }
  if (!res.ok) {
    console.error('Ollama error:', res.status, await res.text());
    throw httpError('The model returned an error. Check the server log for details.', 502);
  }

  const data = await res.json();
  return data.message?.content || '';
}

// Reads {"books":[{title, author}]} from the model's reply. Falls back to the first {...} block
// if the model added extra text around the JSON.
function parseBookList(text) {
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

module.exports = { chat, parseBookList, MODEL };