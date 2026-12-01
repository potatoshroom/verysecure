# verysecure

A "very secure" enterprise password strength checker. It rates your password for real, then pretends to upload it to a cracking wordlist and asks if you're stupid for typing a real password into a stranger's website.

**Nothing you type leaves your browser.** The site is static (GitHub Pages), has no server, and makes no network requests after the page loads. A Content-Security-Policy (`connect-src 'none'; form-action 'none'`) blocks it from sending anything even if it tried. Don't take our word for it: read the source here, or open DevTools → Network and watch it stay empty.

## What it does

1. Scores the password live with [zxcvbn](https://github.com/dropbox/zxcvbn): a 0–4 score, crack-time estimates, and warnings.
2. Offers "BreachWatch™" alerts if you give it your email (it's a trap).
3. "Run full enterprise analysis" plays a fake upload log that shows your password (and email) partly masked, "appended to a wordlist".
4. Roasts you, explains how real wordlists and credential stuffing work, tells you nothing was sent, and lists what to do instead.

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
