# verysecure

A "very secure" free password strength checker. It rates your password for real, then pretends to upload it to a cracking wordlist and asks if you're stupid for typing a real password into a stranger's website.

**Nothing you type leaves your browser.** The site is static (GitHub Pages), has no server, and makes no network requests after the page loads. A Content-Security-Policy (`connect-src 'none'; form-action 'none'`) blocks it from sending anything even if it tried. Don't take our word for it: read the source here, or open DevTools → Network and watch it stay empty.

## What it does

1. Shows one card: a password field, an optional "BreachWatch™" email field (it's a trap), and a "Check my password" button.
2. On click, scores the password with [zxcvbn](https://github.com/dropbox/zxcvbn): a 0–4 strength meter, crack-time estimates, and a warning.
3. A small floating terminal plays a fake log, in plain language, of your password (and email) being uploaded to a "hacker forum" and shared, shown partly masked.
4. A popup asks if you're stupid, explains how wordlists and credential stuffing work, tells you nothing was sent, and lists what to do instead.

## Files

- `index.html`, `assets/styles.css`, `assets/app.js`: the site (plain HTML, CSS, and JS, no build step)
- `vendor/zxcvbn.js`: zxcvbn 4.4.2, copied from the npm tarball (checksum verified, source-map comment removed). MIT, see `vendor/zxcvbn-LICENSE.txt`.

## Run locally

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Deploy

Settings → Pages → Deploy from a branch → `main` / `(root)`.
