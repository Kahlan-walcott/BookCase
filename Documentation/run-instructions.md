# Running Hobbyshelf

These steps set up and run Hobbyshelf on a Windows computer. The server has been tested and runs in WSL (Windows Subsystem for Linux), and the photo reader runs on Windows through Ollama. Windows and WSL stay separate, and WSL reaches Ollama over the network.

If you only want to test the website and skip photo reading, do Steps 1 to 4 and add books by typing.

## Requirements

- **Node.js 22.5 or newer** in WSL. Check with `node --version`. Node 24 works.
- **WSL** with a Linux distribution (Ubuntu is the usual choice).
- **Ollama for Windows** (only for photo reading), from https://ollama.com/download.
- **About 4 GB of free disk space** for the vision model. 16 GB of RAM is recommended.

## Step 1: Get the project

Open your WSL terminal and go to the project folder. Your path will look like this:

```bash
cd /c/Users/YOUR_NAME/.vscode/git-folder/BookCase
```

Run every command in this guide from the `BookCase` folder unless it says otherwise.

## Step 2: Start the server (website only)

```bash
node server/server.js
```

You should see:

```
Hobbyshelf running at http://localhost:3000
```

Leave this terminal open while you use the site. Press `Ctrl+C` to stop the server.

If you want photo reading as well, stop this server and start it with the command in Step 5d instead.

## Step 3: Add sample data (optional, for testing)

Open a second WSL terminal in the `BookCase` folder and run:

```bash
node server/demoData.js
```

This creates a demo account with eight sample books. To clear and reload the demo books, run it with `--reset`:

```bash
node server/demoData.js --reset
```

Running the script again without `--reset` does nothing if the demo account already has books.

## Step 4: Open the site

Open a browser and go to:

```
http://localhost:3000
```

To try the demo account, go to **Log in** and enter:

- Email: `demo@hobbyshelf.test`
- Password: anything (the login does not check passwords yet)

To create your own account, use **Sign up**. Any email works.

## Step 5: Set up photo reading (optional)

Photo reading needs Ollama running on Windows with the vision model downloaded. Ollama listens only on Windows by default, so these steps let WSL reach it while Windows and WSL stay separate. Skip this step if you only need typing.

### 5a. Install the model (Windows PowerShell)

1. Install Ollama from https://ollama.com/download and open it once.
2. Open PowerShell and download the model (about 3.2 GB):

   ```powershell
   ollama pull qwen2.5vl:3b
   ```

3. Check that the model is installed:

   ```powershell
   ollama list
   ```

   You should see `qwen2.5vl:3b` in the list.

### 5b. Expose Ollama to WSL

1. In Windows, open **Settings → System → About → Advanced system settings → Environment Variables**. Under *User variables*, add `OLLAMA_HOST` with the value `0.0.0.0:11434`.
2. Quit Ollama from the system tray (right-click its icon and choose **Quit Ollama**), then start it again so it picks up the setting.
3. Confirm Ollama is listening on all addresses. In PowerShell:

   ```powershell
   netstat -ano | findstr 11434
   ```

   You should see a line with `0.0.0.0:11434`. If you only see `127.0.0.1:11434`, check the environment variable, then repeat item 2.

### 5c. Find the Windows address and test it

In the WSL terminal, find the Windows address that WSL uses:

```bash
ip route show default | awk '{print $3}'
```

Test the connection, replacing `THAT_ADDRESS` with the address printed above:

```bash
curl http://THAT_ADDRESS:11434/api/tags
```

You should see JSON that includes `qwen2.5vl:3b`. If the command times out, check the firewall rule (Step 5b, item 3) and that Ollama shows `0.0.0.0:11434` (Step 5b, item 4).

### 5d. Start the server with the address

Start the server with the address from Step 5c:

```bash
OLLAMA_URL=http://THAT_ADDRESS:11434 node server/server.js
```

The address can change when WSL restarts. If photo reading stops working after a restart, repeat Step 5c to get the new address. To skip that, use this command, which looks up the address each time:

```bash
OLLAMA_URL=http://$(ip route show default | awk '{print $3}'):11434 node server/server.js
```

Leave this terminal open while you use the site.

You can save the command as a shortcut so you don't need to type it each time. Add this line to the end of `~/.bashrc` in WSL, then run `source ~/.bashrc`:

```bash
alias hobbyshelf='cd /c/Users/YOUR_NAME/.vscode/git-folder/BookCase && OLLAMA_URL=http://$(ip route show default | awk '\''{print $3}'\''):11434 node server/server.js'
```

After that, typing `hobbyshelf` starts the server from any folder.

## Using photo reading

1. Log in and select **+ Add books**.
2. Choose a photo and pick one of the options:
   - **One book cover:** reads one book. The photo becomes its cover. Usually takes under a minute.
   - **A whole shelf:** reads every book it can see. Takes several minutes on this hardware. The first scan after starting Ollama is slower because the model has to load.
3. For a shelf, review the list. Books found in the catalog are checked. Uncheck anything wrong, fix titles or authors, then select **Add to shelf**.

Tips for better results:
- Take photos straight on, in good light, with the spines in focus.
- Scan one cover, or one section of a shelf, at a time.
- Close other heavy programs while scanning, since the model shares your 16 GB of memory.

## Configuration

Settings can be placed before the `node` command. For example, to use a different port:

```bash
PORT=4000 OLLAMA_URL=http://$(ip route show default | awk '{print $3}'):11434 node server/server.js
```

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `3000` | Port for the website |
| `OLLAMA_URL` | `http://127.0.0.1:11434` | Ollama address (set in Step 5d) |
| `HOBBYSHELF_MODEL` | `qwen2.5vl:3b` | Vision model name |
| `HOBBYSHELF_TIMEOUT_MS` | `300000` | Maximum wait for one photo, in milliseconds |

To keep the model in memory between scans, add a Windows user environment variable `OLLAMA_KEEP_ALIVE` with the value `30m`, the same way as `OLLAMA_HOST` in Step 5b, then quit and reopen Ollama.

## Data and resetting

- The database is stored at `db/data/hobbyshelf.db` and is created on the first run.
- To start over, stop the server and delete `db/data/hobbyshelf.db`. The next start creates an empty database. Then run `node server/demoData.js` to add the demo data again.

## Troubleshooting

| Problem | What to try |
|---|---|
| `node: command not found` or old version | Install Node.js 22.5 or newer, then reopen the terminal. |
| `EADDRINUSE` or port already in use | Another program uses port 3000. Stop it, or start the server with a different `PORT`. |
| `Cannot find module` | Check that you are running commands from the `BookCase` folder. |
| Page loads without styles | Check that `css/styles.css` is in the project's `css` folder and the server is running from `BookCase`. |
| Covers missing | Covers come from Open Library and need an internet connection. Books still appear with their title if no cover is found. |
| "Could not reach Ollama" | Ollama is not running, its `OLLAMA_HOST` is not set to `0.0.0.0:11434`, or the firewall rule is missing. Run Step 5c to find the problem, then start the server again with Step 5d. |
| Photo reading stops working after a WSL restart | The Windows address can change. Start the server again with the Step 5d command, which looks up the new address. |
| "The model ... is not installed" | Run `ollama pull qwen2.5vl:3b` in PowerShell. |
| "Reading the photo took too long" | Use a smaller or clearer photo, or wait for the first scan to finish loading the model. Raise `HOBBYSHELF_TIMEOUT_MS` if needed. |
| Scan finds few books | Retake the photo with better light and straighter angles, or scan a smaller section. Check the server log for what was read. |
| Login works but the shelf is empty | The shelf is per account. Log in with the account that holds your books, or run `demoData.js` for the demo account. |

## Stopping everything

- Stop the server: press `Ctrl+C` in the server terminal.
- Stop Ollama: right-click its icon in the Windows system tray and choose **Quit Ollama**.