// Mirrors the Python backend logic — used as fallback when API is offline

const COMMON = new Set([
  "password","123456","123456789","qwerty","abc123","password1",
  "letmein","monkey","dragon","master","admin","welcome",
  "iloveyou","sunshine","princess","football","shadow","superman",
  "michael","login","admin123","pass","test","guest","1234",
  "12345","1234567","12345678","123123","111111","000000",
])

const SEQ = [
  /012|123|234|345|456|567|678|789|890/,
  /abc|bcd|cde|def|efg|fgh|ghi|hij|ijk|jkl|klm|lmn|mno|nop|opq|pqr|qrs|rst|stu|tuv|uvw|vwx|wxy|xyz/,
  /qwe|wer|ert|rty|tyu|yui|uio|iop|asd|sdf|dfg|fgh|ghj|hjk|jkl|zxc|xcv|cvb|vbn|bnm/,
]

const KB = /qwerty|qwertyuiop|asdfgh|asdfghjkl|zxcvbn|zxcvbnm|qazwsx|1qaz|2wsx/

export function analyzePassword(pw) {
  if (!pw) return null
  const len = pw.length
  const lo  = /[a-z]/.test(pw)
  const up  = /[A-Z]/.test(pw)
  const di  = /[0-9]/.test(pw)
  const sy  = /[^a-zA-Z0-9]/.test(pw)
  const lower = pw.toLowerCase()

  const patterns = {
    is_common:        COMMON.has(lower) || [...COMMON].some(c => lower.startsWith(c)),
    is_sequential:    SEQ.some(r => r.test(lower)),
    is_repeating:     /(.)\1{2,}/.test(pw),
    is_keyboard_walk: KB.test(lower),
  }

  let cs = 0
  if (lo) cs += 26; if (up) cs += 26; if (di) cs += 10; if (sy) cs += 32
  if (!cs) cs = 26

  let ent = len * Math.log2(cs)
  if (patterns.is_common)        ent *= 0.05
  if (patterns.is_sequential)    ent *= 0.5
  if (patterns.is_repeating)     ent *= 0.6
  if (patterns.is_keyboard_walk) ent *= 0.4

  const combos = Math.pow(2, ent) / 2

  function fmt(s) {
    if (!isFinite(s) || s > 3.15e19) return "centuries+"
    if (s < 0.001)     return "instantly"
    if (s < 1)         return `${(s * 1000).toFixed(0)} milliseconds`
    if (s < 60)        return `${s.toFixed(1)} seconds`
    if (s < 3600)      return `${(s / 60).toFixed(1)} minutes`
    if (s < 86400)     return `${(s / 3600).toFixed(1)} hours`
    if (s < 2592000)   return `${(s / 86400).toFixed(1)} days`
    if (s < 31536000)  return `${(s / 2592000).toFixed(1)} months`
    if (s < 3.15e9)    return `${(s / 31536000).toFixed(1)} years`
    if (s < 3.15e12)   return `${(s / 3.15e9).toFixed(1)}K years`
    if (s < 3.15e15)   return `${(s / 3.15e12).toFixed(1)}M years`
    return "1B+ years"
  }

  const LEVELS = [
    [80, 4, "Very Strong", "#059669", "#d1fae5"],
    [60, 3, "Strong",      "#2563eb", "#dbeafe"],
    [40, 2, "Fair",        "#d97706", "#fef3c7"],
    [28, 1, "Weak",        "#ea580c", "#ffedd5"],
    [0,  0, "Very Weak",   "#dc2626", "#fee2e2"],
  ]
  const [, score, label, color, bg] = LEVELS.find(([t]) => ent >= t) || LEVELS[4]

  return {
    length: len,
    entropy: Math.round(ent * 10) / 10,
    charset_size: cs,
    strength: { score, label, color, bg },
    crack_times: {
      "Online (throttled)":   fmt(combos / 100),
      "Online (unthrottled)": fmt(combos / 10_000),
      "Offline (bcrypt)":     fmt(combos / 1_000_000_000),
      "Offline (MD5 / SHA)":  fmt(combos / 100_000_000_000),
    },
    requirements: {
      "At least 8 characters":   len >= 8,
      "At least 12 characters":  len >= 12,
      "Lowercase letters (a–z)": lo,
      "Uppercase letters (A–Z)": up,
      "Numbers (0–9)":           di,
      "Special characters":      sy,
      "Not a common password":   !patterns.is_common,
      "No sequential patterns":  !patterns.is_sequential,
      "No repeated characters":  !patterns.is_repeating,
    },
    patterns,
  }
}
