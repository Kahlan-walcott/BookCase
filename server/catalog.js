// Checks titles read from photos or suggested by the model against the free Open Library catalog.
// Matched books get the correct title, author, ISBN, and a category guessed from the catalog's subjects.
// Unmatched books are kept and marked matched: false.

const STOP_WORDS = new Set(['the', 'and', 'of', 'a', 'an', 'for', 'with', 'from', 'to', 'in', 'on']);

// Subject keywords mapped to the categories the shelf sorts by. Checked in order, so specific
// categories come before general ones like "Fiction".
const CATEGORY_RULES = [
  ['Mystery', ['mystery', 'detective', 'crime fiction', 'thriller', 'suspense']],
  ['Science Fiction', ['science fiction', 'sci-fi', 'space opera', 'dystopia', 'cyberpunk']],
  ['Fantasy', ['fantasy', 'magic', 'dragons', 'wizards']],
  ['Romance', ['romance', 'love stories']],
  ['Biography', ['biography', 'autobiography', 'memoir']],
  ['History', ['history', 'historical']],
  ['Self-help', ['self-help', 'self help', 'personal growth']],
  ['Non-fiction', ['nonfiction', 'non-fiction', 'essays', 'philosophy', 'business', 'science']],
  ['Fiction', ['fiction', 'novel', 'stories']]
];

function guessCategory(subjects) {
  const text = (subjects || []).join(' | ').toLowerCase();
  if (!text) return '';
  const rule = CATEGORY_RULES.find(([, keywords]) => keywords.some((k) => text.includes(k)));
  return rule ? rule[0] : '';
}

function words(text) {
  return (String(text).toLowerCase().match(/[a-z0-9]+/g) || [])
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
}

// Share of the catalog title's significant words that appear in the candidate's text.
function matchScore(candidateText, catalogTitle) {
  const titleWords = words(catalogTitle);
  if (titleWords.length === 0) return 0;
  const candidateWords = new Set(words(candidateText));
  return titleWords.filter((w) => candidateWords.has(w)).length / titleWords.length;
}

async function verify(candidate) {
  const unmatched = { ...candidate, isbn: '', matched: false, category: candidate.category || '' };
  try {
    const params = new URLSearchParams({
      q: [candidate.title, candidate.author].filter(Boolean).join(' '),
      limit: '5',
      fields: 'title,author_name,isbn,subject'
    });
    const res = await fetch('https://openlibrary.org/search.json?' + params, {
      signal: AbortSignal.timeout(15000)
    });
    if (!res.ok) return unmatched;

    const data = await res.json();
    const candidateText = `${candidate.title} ${candidate.author}`;
    const best = (data.docs || [])
      .map((doc) => ({ doc, score: matchScore(candidateText, doc.title || '') }))
      .sort((a, b) => b.score - a.score)[0];
    if (!best || best.score < 0.6) return unmatched;

    const isbns = best.doc.isbn || [];
    const guessed = guessCategory((best.doc.subject || []).slice(0, 40));
    return {
      title: best.doc.title,
      author: best.doc.author_name?.[0] || candidate.author || '',
      isbn: isbns.find((i) => i.length === 13) || isbns[0] || '',
      category: guessed || candidate.category || '',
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

module.exports = { verifyAll, mergeBooks, guessCategory };