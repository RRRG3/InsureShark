# InsureShark 🦈 — Cloudflare Worker Deploy Guide

## Step 1: Install Wrangler (Cloudflare CLI)

```bash
npm install -g wrangler
wrangler login
```

## Step 2: Set your Gemini API Key as a secret

```bash
cd /path/to/InsureShark/worker
wrangler secret put GEMINI_API_KEY
wrangler secret put WORKER_AUTH_TOKEN
# Enter your Gemini API key when prompted
# Get one free at: https://aistudio.google.com/apikey
```

Set allowed extension origin(s) in `worker/wrangler.toml`:

```toml
[vars]
ALLOWED_ORIGINS = "chrome-extension://YOUR_EXTENSION_ID"
```

## Step 3: Deploy the worker

```bash
wrangler deploy
```

The output will show your worker URL, e.g.:

```
https://insureshark-api.<your-account>.workers.dev
```

## Step 4: Update the worker URL in gemini.js

Open `InsureShark/sidepanel/gemini.js` and replace line 7:

```js
// Before:
this.workerUrl = "https://insureshark-api.insureshark.workers.dev";

// After (use YOUR URL from Step 3):
this.workerUrl = "https://insureshark-api.<your-account>.workers.dev";
```

Then open InsureShark Setup and paste the same `WORKER_AUTH_TOKEN` value into **Worker Auth Token**.

## Step 5: Reload the extension in Chrome

1. Go to `chrome://extensions`
2. Find **InsureShark 🦈**
3. Click the **Reload** (↺) button

---

## Verifying it Works

After deploying, open the extension and start a session. In the Battle tab, you should see:

```
🧠 Gemini AI active — analyzing in real-time
```

And when you paste an agent message, you'll see AI-generated counter-scripts appear in **~2 seconds**.

---

## wrangler.toml reference

The `worker/wrangler.toml` should already contain:

```toml
name = "insureshark-api"
main = "worker.js"
compatibility_date = "2024-01-01"
```

---

## Free tier limits

Cloudflare Workers free tier gives you:

- **100,000 requests/day** — more than enough for personal/demo use
- **0ms cold start** (always warm)
- **No credit card required**
