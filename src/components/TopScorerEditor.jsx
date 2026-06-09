import { useState } from 'react'
import { topScorerCandidates } from '../data/topScorers'

function TopScorerEditor({ entry, topScorers, onSaved }) {
  const [scorer1, setScorer1] = useState(topScorers?.scorer1 ?? '')
  const [scorer2, setScorer2] = useState(topScorers?.scorer2 ?? '')
  const [scorer3, setScorer3] = useState(topScorers?.scorer3 ?? '')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState(null)
  const [saveStatus, setSaveStatus] = useState(null)

  const handleSave = async () => {
    setSaving(true)
    setSaveError(null)
    setSaveStatus(null)
    try {
      const resp = await fetch('/api/sheet-top-scorers/upsert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entryId: entry.id,
          name: entry.name,
          scorer1: scorer1.trim(),
          scorer2: scorer2.trim(),
          scorer3: scorer3.trim(),
        }),
      })
      if (!resp.ok) throw new Error(await resp.text())
      setSaveStatus('Top scorer picks saved')
      onSaved({ entryId: entry.id, name: entry.name, scorer1: scorer1.trim(), scorer2: scorer2.trim(), scorer3: scorer3.trim() })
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
    <div className="top-scorer-editor">
      <div className="prediction-editor-header">
        <span>Top scorer picks</span>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className={`save-button${saveStatus ? ' saved' : ''}`}
        >
          {saving ? 'Saving…' : saveStatus ? 'Saved' : 'Save scorers'}
        </button>
      </div>
      {saveError && <p className="error-text">{saveError}</p>}
      {saveStatus && <p className="save-status">{saveStatus}</p>}

      <datalist id={`scorer-options-${entry.id}`}>
        {topScorerCandidates.map((p) => <option key={p} value={p} />)}
      </datalist>

      {fields.map(([key, val, set], i) => (
        <div key={key}>
          <label htmlFor={`${entry.id}-${key}`}>Scorer {i + 1}</label>
          <input
            id={`${entry.id}-${key}`}
            list={`scorer-options-${entry.id}`}
            value={val}
            onChange={(e) => { set(e.target.value); setSaveStatus(null) }}
            placeholder="Player name"
          />
        </div>
      ))}
    </div>
  )
}

export default TopScorerEditor
