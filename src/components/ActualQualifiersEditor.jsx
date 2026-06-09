import { useState } from 'react'
import { teams as teamList } from '../data/teams'

const ROUNDS = ['Round of 32', 'Last 16', 'Quarter-finals', 'Semi-finals', 'Final', 'Winner']
const ROUND_MAX = { 'Round of 32': 32, 'Last 16': 16, 'Quarter-finals': 8, 'Semi-finals': 4, 'Final': 2, 'Winner': 1 }

function ActualQualifiersEditor({ actualQualifiersByRound, onSaved }) {
  const [picks, setPicks] = useState(() => {
    const init = {}
    ROUNDS.forEach((r) => { init[r] = [...(actualQualifiersByRound[r] || [])] })
    return init
  })
  const [addInputs, setAddInputs] = useState(() => {
    const init = {}
    ROUNDS.forEach((r) => { init[r] = '' })
    return init
  })
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState(null)
  const [saveStatus, setSaveStatus] = useState(null)

  const addTeam = (round) => {
    const team = addInputs[round].trim()
    if (!team || picks[round].includes(team)) return
    setSaveStatus(null)
    setPicks((prev) => ({ ...prev, [round]: [...prev[round], team] }))
    setAddInputs((prev) => ({ ...prev, [round]: '' }))
  }

  const removeTeam = (round, team) => {
    setSaveStatus(null)
    setPicks((prev) => ({ ...prev, [round]: prev[round].filter((t) => t !== team) }))
  }

  const handleKeyDown = (e, round) => {
    if (e.key === 'Enter') { e.preventDefault(); addTeam(round) }
  }

  const handleSave = async () => {
    const qualifiers = []
    ROUNDS.forEach((round) => {
      picks[round].forEach((team) => qualifiers.push({ round, team }))
    })

    setSaving(true)
    setSaveError(null)
    setSaveStatus(null)
    try {
      const resp = await fetch('/api/actual-qualifiers/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ qualifiers }),
      })
      if (!resp.ok) throw new Error(await resp.text())
      setSaveStatus(`Saved ${qualifiers.length} qualifier entries`)
      const byRound = {}
      qualifiers.forEach(({ round, team }) => {
        if (!byRound[round]) byRound[round] = []
        byRound[round].push(team)
      })
      onSaved(byRound)
    } catch (err) {
      setSaveError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const totalPicks = ROUNDS.reduce((sum, r) => sum + picks[r].length, 0)

  return (
    <div>
      <h2 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0a1628', marginBottom: '6px' }}>Set Actual Knockout Round Results</h2>
      <p style={{ color: '#5a7a9a', fontSize: '0.875rem', lineHeight: 1.5, marginBottom: '20px' }}>
        Enter which teams actually reached each knockout round. This is used to calculate points for participants' qualifier picks.
      </p>

      <div className="prediction-editor-header" style={{ marginBottom: '16px' }}>
        <span>{totalPicks} teams entered across all rounds</span>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className={`save-button${saveStatus ? ' saved' : ''}`}
        >
          {saving ? 'Saving…' : saveStatus ? 'Saved' : 'Save actual qualifiers'}
        </button>
      </div>
      {saveError && <p className="error-text">{saveError}</p>}
      {saveStatus && <p className="save-status">{saveStatus}</p>}

      {ROUNDS.map((round) => (
        <div key={round} className="knockout-round-block" style={{ marginBottom: '18px' }}>
          <h4>
            {round}
            <span className="round-size-hint"> — {picks[round].length}/{ROUND_MAX[round]}</span>
          </h4>
          <div className="team-chips">
            {picks[round].map((team) => (
              <span key={team} className="team-chip">
                {team}
                <button
                  type="button"
                  className="chip-remove"
                  onClick={() => removeTeam(round, team)}
                  aria-label={`Remove ${team}`}
                >
                  ×
                </button>
              </span>
            ))}
            {picks[round].length === 0 && <span className="chips-empty">None entered yet</span>}
          </div>
          <div className="add-team-row">
            <input
              list={`actual-teams-${round}`}
              value={addInputs[round]}
              onChange={(e) => setAddInputs((prev) => ({ ...prev, [round]: e.target.value }))}
              onKeyDown={(e) => handleKeyDown(e, round)}
              placeholder="Add team…"
              className="add-team-input"
            />
            <datalist id={`actual-teams-${round}`}>
              {teamList.map((t) => <option key={t} value={t} />)}
            </datalist>
            <button type="button" onClick={() => addTeam(round)} className="add-team-btn">Add</button>
          </div>
        </div>
      ))}
    </div>
  )
}

export default ActualQualifiersEditor
