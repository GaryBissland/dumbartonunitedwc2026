import { useState } from 'react'
import { topScorerCandidates } from '../data/topScorers'

function ActualTopScorersEditor({ actualTopScorers, onSaved }) {
  const [scorer1, setScorer1] = useState(actualTopScorers[0] ?? '')
  const [scorer2, setScorer2] = useState(actualTopScorers[1] ?? '')
  const [scorer3, setScorer3] = useState(actualTopScorers[2] ?? '')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState(null)
  const [saveStatus, setSaveStatus] = useState(null)

  const handleSave = async () => {
    setSaving(true)
    setSaveError(null)
    setSaveStatus(null)
    try {
      const resp = await fetch('/api/actual-top-scorers/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scorer1: scorer1.trim(), scorer2: scorer2.trim(), scorer3: scorer3.trim() }),
      })
      if (!resp.ok) throw new Error(await resp.text())
      setSaveStatus('Actual top scorers saved')
      onSaved([scorer1.trim(), scorer2.trim(), scorer3.trim()].filter(Boolean))
    } catch (err) {
      setSaveError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const fields = [
    ['scorer1', scorer1, setScorer1],
    ['scorer2', scorer2, setScorer2],
    ['scorer3', scorer3, setScorer3],
  ]

  return (
    <div>
      <h2>Set Actual Top Scorers</h2>
      <p>Enter the three players who actually finished as top goalscorers. Each participant who predicted them correctly earns 10 points.</p>

      <div className="prediction-editor-header" style={{ marginBottom: '4px' }}>
        <span />
        <button type="button" onClick={handleSave} disabled={saving} className="save-button">
          {saving ? 'Saving…' : 'Save top scorers'}
        </button>
      </div>
      {saveError && <p className="error-text">{saveError}</p>}
      {saveStatus && <p className="save-status">{saveStatus}</p>}

      <datalist id="actual-scorer-options">
        {topScorerCandidates.map((p) => <option key={p} value={p} />)}
      </datalist>

      {fields.map(([key, val, set], i) => (
        <div key={key}>
          <label htmlFor={`actual-${key}`}>Top scorer {i + 1}</label>
          <input
            id={`actual-${key}`}
            list="actual-scorer-options"
            value={val}
            onChange={(e) => set(e.target.value)}
            placeholder="Player name"
          />
        </div>
      ))}
    </div>
  )
}

export default ActualTopScorersEditor
