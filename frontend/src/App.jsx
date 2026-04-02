import { useState, useCallback, useEffect } from 'react'
import { analyzePassword } from './analyze'
import './App.css'

const API = '/api/analyze'

const ATTACK_META = [
  { key: 'Online (throttled)',   desc: '100 guesses / sec',    iconBg: '#eff6ff', iconStroke: '#60a5fa' },
  { key: 'Online (unthrottled)', desc: '10,000 guesses / sec', iconBg: '#f0fdf4', iconStroke: '#4ade80' },
  { key: 'Offline (bcrypt)',     desc: '1 billion / sec',      iconBg: '#fff7ed', iconStroke: '#fb923c' },
  { key: 'Offline (MD5 / SHA)', desc: '100 billion / sec',    iconBg: '#fff1f2', iconStroke: '#f87171' },
]

const STRENGTH_COLORS = ['#dc2626', '#ea580c', '#d97706', '#2563eb', '#059669']

function LockIcon({ size = 16, color = '#fff' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="11" width="18" height="11" rx="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  )
}

function ClockIcon({ stroke }) {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none"
      stroke={stroke} strokeWidth="2.5" strokeLinecap="round">
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  )
}

function CheckIcon({ ok }) {
  return (
    <svg width="10" height="10" viewBox="0 0 24 24" fill="none"
      stroke={ok ? '#16a34a' : '#cbd5e1'} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
      {ok
        ? <polyline points="20 6 9 17 4 12" />
        : <><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></>
      }
    </svg>
  )
}

export default function App() {
  const [pw, setPw]             = useState('')
  const [show, setShow]         = useState(false)
  const [result, setResult]     = useState(null)
  const [loading, setLoading]   = useState(false)
  const [apiAlive, setApiAlive] = useState(null)

  useEffect(() => {
    fetch('/api/health')
      .then(r => r.ok ? setApiAlive(true) : setApiAlive(false))
      .catch(() => setApiAlive(false))
  }, [])

  const analyze = useCallback(async (val) => {
    if (!val) { setResult(null); return }
    setLoading(true)
    if (apiAlive) {
      try {
        const res = await fetch(API, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password: val }),
        })
        setResult(await res.json())
      } catch {
        setResult(analyzePassword(val))
      }
    } else {
      setResult(analyzePassword(val))
    }
    setLoading(false)
  }, [apiAlive])

  const handleChange = e => {
    setPw(e.target.value)
    analyze(e.target.value)
  }

  const r  = result
  const sc = r?.strength?.color || '#2563eb'

  return (
    <div className="shell">
      <div className="panel">

        {/* ═══ LEFT PANEL ═══ */}
        <div className="left-panel">
          <div className="left-content">

            {/* Brand */}
            <div className="brand">
              <div className="brand-icon"><LockIcon size={16} /></div>
              <span className="brand-name">PassGuard</span>
            </div>

            <h1 className="page-title">How strong is<br />your password?</h1>
            <p className="page-sub">Entropy-based analysis — nothing is stored or sent externally</p>

            {/* API status */}
            {apiAlive !== null && (
              <div className={`api-badge ${apiAlive ? 'live' : 'offline'}`}>
                <span className="api-dot" />
                {apiAlive ? 'Python API connected' : 'Running in browser mode'}
              </div>
            )}

            {/* Input */}
            <div className="input-section">
              <label className="field-label">Password</label>
              <div className="input-wrap">
                <input
                  className="pw-field"
                  type={show ? 'text' : 'password'}
                  value={pw}
                  onChange={handleChange}
                  placeholder="Enter your password…"
                  autoComplete="new-password"
                  spellCheck={false}
                />
                <button className="toggle-btn" onClick={() => setShow(s => !s)}>
                  {show ? 'HIDE' : 'SHOW'}
                </button>
              </div>

              {/* Strength bar */}
              {pw && (
                <div className="meter-block">
                  {r && !loading ? (
                    <>
                      <div className="meter-row">
                        <span className="meter-label" style={{ color: sc }}>{r.strength.label}</span>
                        <span className="meter-bits">{r.entropy} bits entropy</span>
                      </div>
                      <div className="segments">
                        {[0, 1, 2, 3, 4].map(i => (
                          <div key={i} className="seg"
                            style={{ background: i <= r.strength.score ? STRENGTH_COLORS[r.strength.score] : '#e2e8f0' }} />
                        ))}
                      </div>
                    </>
                  ) : (
                    <div className="segments">
                      {[0, 1, 2, 3, 4].map(i => (
                        <div key={i} className="seg loading-seg" />
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Stats row */}
          <div className="stats-row">
            {[
              { num: r?.length       ?? '—', lbl: 'Length'  },
              { num: r?.charset_size ?? '—', lbl: 'Charset' },
              { num: r?.entropy      ?? '—', lbl: 'Entropy' },
            ].map(({ num, lbl }) => (
              <div key={lbl} className="stat-box">
                <div className="stat-num">{num}</div>
                <div className="stat-lbl">{lbl}</div>
              </div>
            ))}
          </div>
        </div>

        {/* ═══ RIGHT PANEL ═══ */}
        <div className="right-panel">
          {!pw ? (
            <div className="empty-state">
              <div className="empty-ring">
                <LockIcon size={24} color="#cbd5e1" />
              </div>
              <p>Enter a password on the left to see your full analysis</p>
            </div>
          ) : r && !loading ? (
            <div className="results">

              {/* Warnings */}
              {r.patterns && Object.values(r.patterns).some(Boolean) && (
                <div className="warnings-block">
                  {r.patterns.is_common        && <span className="w-tag">Common password</span>}
                  {r.patterns.is_sequential    && <span className="w-tag">Sequential pattern</span>}
                  {r.patterns.is_repeating     && <span className="w-tag">Repeated characters</span>}
                  {r.patterns.is_keyboard_walk && <span className="w-tag">Keyboard walk</span>}
                </div>
              )}

              {/* Crack times */}
              <section>
                <p className="section-label">Time to crack</p>
                <div className="crack-list">
                  {ATTACK_META.map(({ key, desc, iconBg, iconStroke }) => (
                    <div key={key} className="crack-item">
                      <div className="crack-left">
                        <div className="crack-icon" style={{ background: iconBg }}>
                          <ClockIcon stroke={iconStroke} />
                        </div>
                        <div>
                          <div className="crack-name">{key}</div>
                          <div className="crack-desc">{desc}</div>
                        </div>
                      </div>
                      <div className="crack-val" style={{ color: sc }}>
                        {r.crack_times[key]}
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Requirements */}
              <section>
                <p className="section-label">Checklist</p>
                <div className="req-grid">
                  {Object.entries(r.requirements).map(([label, ok]) => (
                    <div key={label} className="req-item">
                      <div className="req-icon" style={{ background: ok ? '#dcfce7' : '#f1f5f9' }}>
                        <CheckIcon ok={ok} />
                      </div>
                      <span className="req-text" style={{ color: ok ? '#374151' : '#94a3b8' }}>
                        {label}
                      </span>
                    </div>
                  ))}
                </div>
              </section>

            </div>
          ) : (
            <div className="empty-state">
              <div className="loading-dots">
                <span /><span /><span />
              </div>
            </div>
          )}
        </div>

      </div>
    </div>
  )
}
