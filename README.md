# PassGuard — Password Strength Checker

A full-stack password strength analyzer with entropy-based scoring and crack time estimation.

## Project Structure

```
passguard/
├── backend/
│   ├── app.py            # Flask API
│   └── requirements.txt
└── frontend/
    ├── index.html
    ├── vite.config.js    # proxies /api → localhost:5000
    ├── package.json
    └── src/
        ├── main.jsx
        ├── App.jsx
        ├── App.css
        ├── index.css
        └── analyze.js    # browser fallback (mirrors backend logic)
```

## Quick Start

### 1 — Backend (Python / Flask)

```bash
cd backend
pip install -r requirements.txt
python app.py
# Running on http://localhost:5000
```

### 2 — Frontend (React / Vite)

```bash
cd frontend
npm install
npm run dev
# Running on http://localhost:3000
```

Open **http://localhost:3000** in your browser.

> The frontend proxies `/api` requests to the Flask backend automatically via `vite.config.js`.
> If the backend is offline the app falls back to the in-browser JS analysis engine.

## API Reference

### `POST /api/analyze`

**Request**
```json
{ "password": "MyP@ssw0rd!" }
```

**Response**
```json
{
  "length": 11,
  "entropy": 62.3,
  "charset_size": 94,
  "strength": { "score": 3, "label": "Strong", "color": "#2563eb", "bg": "#dbeafe" },
  "crack_times": {
    "Online (throttled)":   "centuries+",
    "Online (unthrottled)": "1.2M years",
    "Offline (bcrypt)":     "4.5 hours",
    "Offline (MD5 / SHA)":  "3.2 minutes"
  },
  "requirements": {
    "At least 8 characters": true,
    ...
  },
  "patterns": {
    "is_common": false,
    "is_sequential": false,
    "is_repeating": false,
    "is_keyboard_walk": false
  }
}
```

### `GET /api/health`

Returns `{ "status": "ok" }` — used by the frontend to detect if the backend is running.

## How Scoring Works

1. **Charset size** — counts the active character pools (lowercase 26, uppercase 26, digits 10, symbols 32)
2. **Raw entropy** — `length × log₂(charset_size)`
3. **Pattern penalties** — reduces effective entropy for common words (×0.05), sequential patterns (×0.5), repeating characters (×0.6), keyboard walks (×0.4)
4. **Crack time** — `2^entropy / 2 / attack_speed` averaged over the keyspace
