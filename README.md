# SetReady

SetReady is a simple rehearsal planning service for university bands. It helps a band make better use of a limited rehearsal session by recording each song's readiness and desired practice time, then generating a schedule that prioritizes unfinished songs.

## Features

- **Overview:** live song count, ready-song count and total requested rehearsal time.
- **Setlist:** add, edit, remove and filter songs by readiness.
- **Rehearsal plan:** enter a session duration (1–360 minutes) and generate an ordered timeline. Songs that need work have higher priority; songs that cannot receive their full requested time are listed separately.
- **Local storage:** songs are saved to the current browser after changes. The first visit includes three fictional sample songs.
- Responsive desktop and mobile layouts, with labeled input fields.

## Project structure

```
index.html              Page structure and navigation
style.css               Layout, styling, responsive rules
script.js               Setlist, schedule algorithm, validation and storage
tests/planner.test.js   Schedule logic and input validation tests
tests/ui.test.js        Event-handler tests with simulated DOM and storage
README.md               Project documentation
vercel.json             Static hosting configuration
```

## Run locally

No framework, build step, dependencies or API keys are required.

1. Clone or download the repository.
2. Open a terminal in its root directory.
3. Start a local HTTP server:

   ```bash
   python3 -m http.server 8000
   ```

4. Open http://localhost:8000 in a web browser.

You can also open `index.html` directly, but localStorage behavior may vary for file URLs.

To run the scheduling and simulated UI tests (Node.js 18 or newer):

```bash
node --test tests/*.test.js
```

## How the schedule works

The planner sorts songs by readiness (Needs work → Practicing → Ready). For equal readiness, insertion order is preserved. Starting with zero used minutes, it allocates the smaller of the song's requested time and the remaining session time. Unallocated time is recorded; if all songs fit, the leftover time is reported as spare. The source setlist is not reordered by the schedule.

## Deployment

- GitHub repository: **Pending upload.**
- Vercel deployment URL: **Pending deployment.**

To deploy, create a repository with these files at its root, import that repository into Vercel using the Other/static project preset, and deploy without a build step. After verifying the live website, replace the pending entries above with the actual URLs.

## Limitations

SetReady is a client-side service. There is no account, server or cross-device synchronization. Data and changes remain in the current browser. The plan does not automatically reserve time for breaks, setup or equipment changes; subtract those minutes from the entered budget.

