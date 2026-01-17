## Tweet History Scraper Chrome Extension

**Purpose**: Injects a controller into x.com/twitter.com profile pages that scrolls through all loaded tweets, collects their timestamp, text, and URL, and exports a CSV.

### Files
- `manifest.json` – Extension manifest (MV3) declaring permissions and scripts.
- `background.js` – Handles download API since content scripts cannot trigger downloads directly.
- `contentScript.js` – Injected into twitter.com/x.com pages; it observes tweet cards, stores them, auto-scrolls, and builds CSV data.
- `popup.html`/`popup.js`/`popup.css` – Lightweight UI to start/stop scraping, toggle auto-scroll, export CSV, and clear state.

### Usage Flow
1. Load extension in developer mode (chrome://extensions → Load unpacked → select `chrome_extension` folder).
2. Open the Twitter/X profile you want to scrape (e.g., `https://x.com/username`).
3. Click the extension icon, press **Start scraping**. Keep the tab active so auto-scroll can load older tweets.
4. Once enough tweets are collected, press **Export CSV** to download `tweets_<timestamp>.csv` containing `created_at`, `text`, `tweet_url`.

> ⚠️ Twitter/X may throttle or ban automated scraping. Use at your own risk and respect the platform's policies.
