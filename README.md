# FRAME — a personal cinema log

A Letterboxd-inspired site for tracking every film you watch: log entries with a date, a rating, and a review, browse your collection as a poster grid, and see stats on how you watch.

No backend, no build step, no account required — everything is saved in your browser's `localStorage`, so your diary lives with you on whatever device you open it on.

## Features

- **Log a film** — title, year, genre/tags, an optional poster URL, the date you watched it, a rating (the sprocket-frame strip, in half-frame steps), a written review, and a rewatch flag.
- **Diary** — every entry in order, searchable and sortable by date or rating.
- **Films** — your collection as a poster grid; click through to see every time you've logged that title.
- **Stats** — rating distribution, your top-rated films, and a breakdown of how many films you watched per year.

## Running it locally

This is a static site — no dependencies to install. Either:

- Open `index.html` directly in a browser, or
- Serve the folder so relative paths behave the same as they will in production:

  ```bash
  python3 -m http.server 8000
  # then visit http://localhost:8000
  ```

## Deploying

The site is plain HTML/CSS/JS, so it works as-is on GitHub Pages: push this repo, then enable Pages on the `main` branch (root) in the repo's Settings → Pages.

## Notes on data

Entries are stored per-browser in `localStorage` under the key `frame.entries.v1`. Clearing your browser's site data will clear your diary — there's no server-side copy. If you'd like to back it up, the entries are plain JSON, retrievable from your browser's dev tools console with:

```js
localStorage.getItem('frame.entries.v1')
```
