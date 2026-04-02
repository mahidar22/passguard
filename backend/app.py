"""
PassGuard — Flask Backend
Run:  pip install -r requirements.txt
      python app.py
API:  POST /api/analyze  { "password": "..." }
      GET  /api/health
"""

import math
import re
from flask import Flask, request, jsonify
from flask_cors import CORS

app = Flask(__name__)
CORS(app)

# ---------------------------------------------------------------------------
# Data
# ---------------------------------------------------------------------------

COMMON_PASSWORDS = {
    "password", "123456", "123456789", "qwerty", "abc123", "password1",
    "letmein", "monkey", "dragon", "master", "admin", "welcome",
    "iloveyou", "sunshine", "princess", "football", "shadow", "superman",
    "michael", "login", "admin123", "pass", "test", "guest", "1234",
    "12345", "1234567", "12345678", "123123", "111111", "000000",
}

SEQUENTIAL_PATTERNS = [
    r"(012|123|234|345|456|567|678|789|890)",
    r"(abc|bcd|cde|def|efg|fgh|ghi|hij|ijk|jkl|klm|lmn|mno|nop|opq|pqr|qrs|rst|stu|tuv|uvw|vwx|wxy|xyz)",
    r"(qwe|wer|ert|rty|tyu|yui|uio|iop|asd|sdf|dfg|fgh|ghj|hjk|jkl|zxc|xcv|cvb|vbn|bnm)",
]

KEYBOARD_WALKS = [
    r"(qwerty|qwertyuiop|asdfgh|asdfghjkl|zxcvbn|zxcvbnm|qazwsx|1qaz|2wsx)",
]

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def get_charset_size(password: str) -> int:
    size = 0
    if re.search(r"[a-z]", password): size += 26
    if re.search(r"[A-Z]", password): size += 26
    if re.search(r"[0-9]", password): size += 10
    if re.search(r"[^a-zA-Z0-9]", password): size += 32
    return size or 26


def detect_patterns(password: str) -> dict:
    lower = password.lower()
    return {
        "is_common":        lower in COMMON_PASSWORDS or any(lower.startswith(p) for p in COMMON_PASSWORDS),
        "is_sequential":    any(re.search(p, lower) for p in SEQUENTIAL_PATTERNS),
        "is_repeating":     bool(re.search(r"(.)\1{2,}", password)),
        "is_keyboard_walk": any(re.search(p, lower) for p in KEYBOARD_WALKS),
    }


def calc_entropy(password: str, patterns: dict) -> float:
    cs = get_charset_size(password)
    entropy = len(password) * math.log2(cs) if cs > 1 else 0
    if patterns["is_common"]:        entropy *= 0.05
    if patterns["is_sequential"]:    entropy *= 0.5
    if patterns["is_repeating"]:     entropy *= 0.6
    if patterns["is_keyboard_walk"]: entropy *= 0.4
    return entropy


def format_time(seconds: float) -> str:
    if not math.isfinite(seconds) or seconds > 3.15e19: return "centuries+"
    if seconds < 0.001:     return "instantly"
    if seconds < 1:         return f"{seconds * 1000:.0f} milliseconds"
    if seconds < 60:        return f"{seconds:.1f} seconds"
    if seconds < 3_600:     return f"{seconds / 60:.1f} minutes"
    if seconds < 86_400:    return f"{seconds / 3_600:.1f} hours"
    if seconds < 2_592_000: return f"{seconds / 86_400:.1f} days"
    if seconds < 31_536_000:return f"{seconds / 2_592_000:.1f} months"
    if seconds < 3.15e9:    return f"{seconds / 31_536_000:.1f} years"
    if seconds < 3.15e12:   return f"{seconds / 3.15e9:.1f}K years"
    if seconds < 3.15e15:   return f"{seconds / 3.15e12:.1f}M years"
    return "1B+ years"


def calc_crack_times(entropy: float) -> dict:
    combos = (2 ** entropy) / 2
    return {
        "Online (throttled)":   format_time(combos / 100),
        "Online (unthrottled)": format_time(combos / 10_000),
        "Offline (bcrypt)":     format_time(combos / 1_000_000_000),
        "Offline (MD5 / SHA)":  format_time(combos / 100_000_000_000),
    }


def check_requirements(password: str) -> dict:
    n = len(password)
    return {
        "At least 8 characters":    n >= 8,
        "At least 12 characters":   n >= 12,
        "Lowercase letters (a–z)":  bool(re.search(r"[a-z]", password)),
        "Uppercase letters (A–Z)":  bool(re.search(r"[A-Z]", password)),
        "Numbers (0–9)":            bool(re.search(r"[0-9]", password)),
        "Special characters":       bool(re.search(r"[^a-zA-Z0-9]", password)),
        "Not a common password":    password.lower() not in COMMON_PASSWORDS,
        "No sequential patterns":   not any(re.search(p, password.lower()) for p in SEQUENTIAL_PATTERNS),
        "No repeated characters":   not bool(re.search(r"(.)\1{2,}", password)),
    }


def score_strength(entropy: float) -> dict:
    levels = [
        (80, 4, "Very Strong", "#059669", "#d1fae5"),
        (60, 3, "Strong",      "#2563eb", "#dbeafe"),
        (40, 2, "Fair",        "#d97706", "#fef3c7"),
        (28, 1, "Weak",        "#ea580c", "#ffedd5"),
        (0,  0, "Very Weak",   "#dc2626", "#fee2e2"),
    ]
    for threshold, score, label, color, bg in levels:
        if entropy >= threshold:
            return {"score": score, "label": label, "color": color, "bg": bg}
    return {"score": 0, "label": "Very Weak", "color": "#dc2626", "bg": "#fee2e2"}

# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------

@app.route("/api/analyze", methods=["POST"])
def analyze():
    data = request.get_json(silent=True) or {}
    password = data.get("password", "")
    if not password:
        return jsonify({"error": "No password provided"}), 400

    patterns = detect_patterns(password)
    entropy  = calc_entropy(password, patterns)

    return jsonify({
        "length":       len(password),
        "entropy":      round(entropy, 1),
        "charset_size": get_charset_size(password),
        "strength":     score_strength(entropy),
        "crack_times":  calc_crack_times(entropy),
        "requirements": check_requirements(password),
        "patterns":     patterns,
    })


@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({"status": "ok"})


if __name__ == "__main__":
    app.run(debug=True, port=5000)
