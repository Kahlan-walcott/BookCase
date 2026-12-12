// Checks titles read from photos against the free Open Library catalog.
// Matched books get the correct title, author, and ISBN. Unmatched ones are kept, marked matched: false.

const STOP_WORDS = new Set(['the', 'and', 'of', 'a', 'an', 'for', 'with', 'from', 'to', 'in', 'on']);

function words(text) {
  return (String(text).toLowerCase().match(/[a-z0-9]+/g) || [])
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
}

// Share of the catalog title's significant words that appear in the photo's text.
function matchScore(photoText, catalogTitle) {
  const titleWords = words(catalogTitle);
  if (titleWords.length === 0) return 0;
  const photoWords = new Set(words(photoText));
  return titleWords.filter((w) => photoWords.has(w)).length / titleWords.length;
}

async function verify(candidate) {
  const unmatched = { ...candidate, isbn: '', matched: false };
  try {
    const params = new URLSearchParams({
      q: [candidate.title, candidate.author].filter(Boolean).join(' '),
      limit: '5',
      fields: 'title,author_name,isbn'
    });
    const res = await fetch('https://openlibrary.org/search.json?' + params, {
      signal: AbortSignal.timeout(15000)
    });
    if (!res.ok) return unmatched;

    const data = await res.json();
    const photoText = `${candidate.title} ${candidate.author}`;
    const best = (data.docs || [])
      .map((doc) => ({ doc, score: matchScore(photoText, doc.title || '') }))
      .sort((a, b) => b.score - a.score)[0];
    if (!best || best.score < 0.6) return unmatched;

    const isbns = best.doc.isbn || [];
    return {
      title: best.doc.title,
      author: best.doc.author_name?.[0] || candidate.author || '',
      isbn: isbns.find((i) => i.length === 13) || isbns[0] || '',
      matched: true
    };
  } catch (err) {
    console.warn('Catalog lookup failed for', candidate.title, err.message);
    return unmatched;
  }
}

// Looks up several books at a time, so a shelf of 30 titles doesn't take forever.
async function verifyAll(candidates, concurrency = 3) {
  const results = new Array(candidates.length);
  let next = 0;
  async function worker() {
    while (next < candidates.length) {
      const i = next++;
      results[i] = await verify(candidates[i]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, candidates.length) }, worker));
  return results;
}

// Removes duplicate titles (ignoring case and punctuation) and caps the list size.
function mergeBooks(list, max = 60) {
  const seen = new Set();
  const out = [];
  for (const book of list) {
    const key = book.title.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(book);
  }
  return out.slice(0, max);
}

module.exports = { verifyAll, mergeBooks };