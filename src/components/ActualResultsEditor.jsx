import { useState } from 'react'

function ActualResultsEditor({ matches, onResultsSaved }) {
  const [scores, setScores] = useState(() =>
    matches.reduce((acc, m) => {
      acc[m.id] = {
        home: m.actualHomeScore != null ? String(m.actualHomeScore) : '',
        away: m.actualAwayScore != null ? String(m.actualAwayScore) : '',
      }
      return acc
    }, {})
  )
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState(null)
  const [saveStatus, setSaveStatus] = useState(null)

  const handleChange = (matchId, side, val) => {
    if (val !== '' && !/^\d+$/.test(val)) return
    setSaveStatus(null)
    setScores((prev) => ({ ...prev, [matchId]: { ...prev[matchId], [side]: val } }))
  }

  const handleSave = async () => {
    const results = matches
      .filter((m) => scores[m.id].home !== '' && scores[m.id].away !== '')
      .map((m) => ({
        matchId: m.id,
        homeScore: Number(scores[m.id].home),
        awayScore: Number(scores[m.id].away),
      }))

    setSaving(true)
    setSaveError(null)
    setSaveStatus(null)
    try {
      const resp = await fetch('/api/actual-results/bulk-upsert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ results }),
      })
      if (!resp.ok) throw new Error(await resp.text())
      setSaveStatus(`${results.length} result${results.length !== 1 ? 's' : ''} saved`)
      onResultsSaved(results)
    } catch (err) {
      setSaveError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const filled = matches.filter((m) => scores[m.id]?.home !== '' && scores[m.id]?.away !== '').length
  const groups = [...new Set(matches.map((m) => m.stage))].sort()

  return (
    <div>
      <h2 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0a1628', marginBottom: '6px' }}>Enter Actual Match Results</h2>
      <p style={{ color: '#5a7a9a', fontSize: '0.875rem', lineHeight: 1.5, marginBottom: '20px' }}>
        Record the official scores for completed matches. Click Save when done.
      </p>

      <div className="prediction-editor-header" style={{ marginBottom: '16px' }}>
        <span>{filled} of {matches.length} results entered</span>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving || filled === 0}
          className={`save-button${saveStatus ? ' saved' : ''}`}
        >
          {saving ? 'Saving…' : saveStatus ? 'Saved' : 'Save results'}
        </button>
      </div>
      {saveError && <p className="error-text">{saveError}</p>}
      {saveStatus && <p className="save-status">{saveStatus}</p>}

      {groups.map((group) => (
        <div key={group} className="group-block" style={{ marginBottom: '16px' }}>
          <h4>{group}</h4>
          <div className="result-grid">
            {matches.filter((m) => m.stage === group).map((m) => {
              const s = scores[m.id] || { home: '', away: '' }
              return (
                <div key={m.id} className="result-card">
                  <div className="match-score-row" style={{ gridTemplateColumns: '1fr 52px 20px 52px 1fr' }}>
                    <span className="team-name home-team">{m.home}</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={2}
                      value={s.home}
                      onChange={(e) => handleChange(m.id, 'home', e.target.value)}
                      className="score-input"
                      aria-label={`${m.home} score`}
                    />
                    <span className="score-sep">–</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={2}
                      value={s.away}
                      onChange={(e) => handleChange(m.id, 'away', e.target.value)}
                      className="score-input"
                      aria-label={`${m.away} score`}
                    />
                    <span className="team-name away-team">{m.away}</span>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}

export default ActualResultsEditor
