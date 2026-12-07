# GitHub Public Repos Portfolio

A zero-build static website for GitHub Pages that automatically fetches and displays your public GitHub profile and repositories.

## How It Works

1. **Auto-detection on GitHub Pages**: When hosted at `https://<your-username>.github.io`, `app.js` automatically reads `<your-username>` from the URL hostname.
2. **Custom domain or local preview**: Set `DEFAULT_USERNAME` at the top of `app.js` to your GitHub username, or pass `?user=<your-username>` in the URL (or type any username in the top-right input).

## Deploy to GitHub Pages

1. Create a public repository on GitHub named `<your-username>.github.io` (replace `<your-username>` with your GitHub username).
2. Upload or push `index.html`, `styles.css`, and `app.js` to the `main` branch.
3. In your repository **Settings → Pages**, ensure **Source** is set to **Deploy from a branch** (`main` / `/ (root)`).
4. Visit `https://<your-username>.github.io` — your public repos will load automatically whenever you visit the page.
