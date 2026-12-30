# Hobbyshelf

Hobbyshelf is a web app for showing off your hobbies from a phone or computer. Right now it does books: you build a visual bookshelf by typing titles or uploading photos of a single cover or a whole shelf, and the app fills in covers and details from a free book catalog.

## Features

- **Accounts:** sign up and log in (placeholder login for now, see [Limitations](#limitations)).
- **Your shelf:** a visual bookshelf with a cover for each book, stored per user.
- **Add by typing:** enter a title, and optionally an author and ISBN.
- **Add by cover photo:** upload or take a photo of one book cover. The title and author are read from the photo, and the photo is kept as the cover.
- **Add by shelf photo:** upload a photo of a whole shelf. Every book the app can read is listed in a review step, where you check the ones to add and fix any mistakes before saving.
- **Covers and details:** titles are checked against [Open Library](https://openlibrary.org), which supplies the correct title, author, ISBN, and cover.
- **Remove books:** delete any book from your shelf.

Photos are read by a vision model that runs on your own computer through [Ollama](https://ollama.com). Photos are not sent to any third-party service.

## How it works

```
Browser (frontEnd/*.html)
   │  fetch /api/...
   ▼
Node.js server (server/server.js)
   ├── SQLite database (db/database.js → db/data/hobbyshelf.db)
   ├── Local vision model via Ollama (server/vision.js)
   └── Open Library catalog (server/catalog.js)
```

1. The browser sends a photo to the server.
2. The server asks the local model to list the books it can read in the photo.
3. The server checks each title against Open Library and returns the matches.
4. You review the list in the browser, then the books are saved to the database.

## Project structure

```
BookCase/
├── css/
│   └── styles.css          Shared styles for all pages
├── db/
│   ├── database.js         SQLite setup and queries (users and books)
│   └── data/               Database file, created on first run (not in git)
├── frontEnd/
│   ├── landingPage.html    Home page
│   ├── signup.html         Create an account
│   ├── login.html          Log in
│   └── shelf.html          The bookshelf and add-book flow
├── server/
│   ├── server.js           HTTP server: pages and API routes
│   ├── vision.js           Sends photos to the local model through Ollama
│   ├── catalog.js          Checks titles against Open Library
│   ├── demoData.js         Adds a demo account with sample books
│   └── package.json        npm scripts
├── README.md
├── Documentation/
|   └── run-instructions.md  How to set up and run the app
```

## Technology

| Part | Technology |
|---|---|
| Pages | HTML, CSS, vanilla JavaScript (no framework) |
| Server | Node.js 22.5+ built-in `http` module |
| Database | SQLite via Node's built-in `node:sqlite` module (no install needed) |
| Photo reading | Qwen2.5-VL 3B vision model, run through Ollama |
| Book data and covers | Open Library (free, no key) |

## Documentation

- **[run-instructions.md](Documentation/run-instructions.md):** step-by-step setup and how to start the app, including the Windows and WSL setup for the photo reader.
- **This file:** an overview of what the app does and how it is organized.

## Configuration

These optional environment variables control the photo reader. Set them in the terminal before starting the server.

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `3000` | Port the website runs on |
| `OLLAMA_URL` | `http://127.0.0.1:11434` | Address of the Ollama server |
| `HOBBYSHELF_MODEL` | `qwen2.5vl:3b` | Vision model to use |
| `HOBBYSHELF_TIMEOUT_MS` | `300000` | How long to wait for one photo to be read (milliseconds) |

The number of strips a shelf photo is cut into is set in `frontEnd/shelf.html` (`SHELF_STRIPS`, default `3`).

## API overview

All routes except `/api/login` require the `X-User-Id` header, which the browser sets from the logged-in user.

| Method and path | Purpose |
|---|---|
| `POST /api/login` | Log in or create an account (`{ email, name }`) |
| `GET /api/books` | List the current user's books |
| `POST /api/books` | Add a book (`{ title, author, isbn, cover }`) |
| `PATCH /api/books/:id` | Set a book's cover |
| `DELETE /api/books/:id` | Remove a book |
| `POST /api/scan` | Read books from one or more photos (`{ kind, images }`) |

## Limitations 

- **Login is a placeholder.** Any email logs in with no password check, and the user ID is sent in a header. Do not put this online until real sessions and password checks are added.
- **Photos are stored in the database as text.** This works for a small personal site but should move to files before the app is shared widely.
- **Shelf photos are slow and imperfect.** The model runs on the CPU, so a shelf scan can take several minutes. Some books, especially those in shadow or at the edges of a photo, can be missed. The review step is there to catch these.
- **Single-user, local use.** It is designed to run on one computer. There is no sharing between users yet.

## Status and next steps

- Real accounts with password checks and sessions
- Store photos as files instead of in the database
- Sharing between users and support for more hobbies than books
- Better shelf reading, such as straightening photos before they are read

## License

See the `LICENSE` file in the project root.