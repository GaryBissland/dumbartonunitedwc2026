import React, { useState } from 'react'
import KnockoutEditor from './KnockoutEditor'
import TopScorerEditor from './TopScorerEditor'

function PredictionEditor({ entry, matches, predictions, onSaved }) {
  const predsByMatchId = predictions.reduce((acc, p) => {
    acc[p.matchId] = p
    return acc
  }, {})

  const [scores, setScores] = useState(() => {
    const init = {}
    matches.forEach((m) => {
      const p = predsByMatchId[m.id]
      init[m.id] = {
        home: p != null ? String(p.homeScore) : '',
        away: p != null ? String(p.awayScore) : '',
      }
    })
    return init
  })

  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState(null)

  const handleChange = (matchId, side, val) => {
    if (val !== '' && !/^\d$/.test(val)) return
    setScores((prev) => ({ ...prev, [matchId]: { ...prev[matchId], [side]: val } }))
  }

  const handleSave = async () => {
    const toSave = matches
      .filter((m) => scores[m.id].home !== '' && scores[m.id].away !== '')
      .map((m) => ({
        entryId: entry.id,
        name: entry.name,
        matchId: m.id,
        round: m.stage,
        homeScore: Number(scores[m.id].home),
        awayScore: Number(scores[m.id].away),
      }))

    if (toSave.length === 0) return

    setSaving(true)
    setSaveError(null)
    try {
      const resp = await fetch('/api/predictions/bulk-upsert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ predictions: toSave }),
      })
      if (!resp.ok) throw new Error(await resp.text())
      onSaved(toSave)
    } catch (err) {
      setSaveError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const groups = [...new Set(matches.map((m) => m.stage))].sort()
  const filled = matches.filter((m) => scores[m.id].home !== '' && scores[m.id].away !== '').length

  return (
    <div className="prediction-editor">
      <div className="prediction-editor-header">
        <span>{filled} / {matches.length} predictions filled</span>
        <button type="button" onClick={handleSave} disabled={saving || filled === 0} className="save-button">
          {saving ? 'Saving…' : 'Save predictions'}
        </button>
      </div>
      {saveError && <p className="error-text">{saveError}</p>}
      {groups.map((group) => (
        <div key={group} className="group-block">
          <h4>{group}</h4>
          {matches.filter((m) => m.stage === group).map((m) => {
            const s = scores[m.id]
            const isMissing = s.home === '' || s.away === ''
            return (
              <div key={m.id} className={`match-score-row${isMissing ? ' missing' : ''}`}>
                <span className="team-name home-team">{m.home}</span>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={s.home}
                  onChange={(e) => handleChange(m.id, 'home', e.target.value)}
                  className="score-input"
                  aria-label={`${m.home} score`}
                />
                <span className="score-sep">–</span>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={s.away}
                  onChange={(e) => handleChange(m.id, 'away', e.target.value)}
                  className="score-input"
                  aria-label={`${m.away} score`}
                />
                <span className="team-name away-team">{m.away}</span>
              </div>
            )
          })}
        </div>
      ))}
    </div>
  )
}

function SheetEntriesPage({
  sheetEntries,
  sheetEntriesLoading,
  predictions,
  matches,
  allQualifiers,
  allTopScorers,
  onBack,
  onPredictionsUpdated,
  onQualifiersUpdated,
  onTopScorersUpdated,
}) {
  const [expandedEntry, setExpandedEntry] = useState(null)
  const [activeTab, setActiveTab] = useState({})

  const predictionsByEntry = predictions.reduce((acc, p) => {
    if (!acc[p.entryId]) acc[p.entryId] = []
    acc[p.entryId].push(p)
    return acc
  }, {})

  const qualifiersByEntry = allQualifiers.reduce((acc, q) => {
    if (!acc[q.entryId]) acc[q.entryId] = []
    acc[q.entryId].push(q)
    return acc
  }, {})

  const topScorersByEntry = allTopScorers.reduce((acc, t) => {
    acc[t.entryId] = t
    return acc
  }, {})

  const groupStageMatches = matches.filter((m) => m.stage && m.stage.startsWith('Group'))

  const toggleEntry = (id) => {
    if (expandedEntry === id) {
      setExpandedEntry(null)
    } else {
      setExpandedEntry(id)
      setActiveTab((prev) => ({ ...prev, [id]: prev[id] || 'scores' }))
    }
  }

  const setTab = (entryId, tab) => {
    setActiveTab((prev) => ({ ...prev, [entryId]: tab }))
  }

  return (
    <div className="page-shell">
      <div className="page-header">
        <button type="button" onClick={onBack} className="secondary-button">
          Back to dashboard
        </button>
        <h2>Uploaded Sheet Entries</h2>
        <p>Click an entry to edit its score predictions, knockout picks, and top scorer picks.</p>
      </div>

      {sheetEntriesLoading ? (
        <p>Loading uploaded entries…</p>
      ) : sheetEntries.length === 0 ? (
        <p>No sheet entries have been uploaded yet.</p>
      ) : (
        <div className="sheet-entries-list">
          {sheetEntries.map((entry) => {
            const entryPredictions = predictionsByEntry[entry.id] || []
            const entryQualifiers = qualifiersByEntry[entry.id] || []
            const entryTopScorers = topScorersByEntry[entry.id] || null
            const isExpanded = expandedEntry === entry.id
            const tab = activeTab[entry.id] || 'scores'

            return (
              <div key={entry.id} className="sheet-entry-card">
                <div className="sheet-entry-title">
                  <strong>{entry.name}</strong>
                  <span>{new Date(entry.submittedAt).toLocaleString('en-GB', { timeZone: 'Europe/London' })}</span>
                </div>
                <div className="sheet-entry-meta">
                  <div>Front: {entry.frontFileName}</div>
                  <div>Back: {entry.backFileName}</div>
                  <div>
                    <a href={entry.frontUrl} target="_blank" rel="noreferrer">View front</a>
                    {' · '}
                    <a href={entry.backUrl} target="_blank" rel="noreferrer">View back</a>
                  </div>
                </div>

                <div className="entry-predictions-summary">
                  <div className="entry-summary-counts">
                    <span>{entryPredictions.length}/{groupStageMatches.length} scores</span>
                    <span className="summary-sep">·</span>
                    <span>{entryQualifiers.length} knockout picks</span>
                    <span className="summary-sep">·</span>
                    <span>{entryTopScorers ? '3' : '0'} top scorers</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleEntry(entry.id)}
                    className="secondary-button small"
                  >
                    {isExpanded ? 'Hide' : 'Edit'}
                  </button>
                </div>

                {isExpanded && (
                  <div className="entry-editor-panel">
                    <div className="entry-tabs">
                      {[
                        { id: 'scores', label: 'Score predictions' },
                        { id: 'knockout', label: 'Knockout picks' },
                        { id: 'scorers', label: 'Top scorers' },
                      ].map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          className={`entry-tab${tab === t.id ? ' active' : ''}`}
                          onClick={() => setTab(entry.id, t.id)}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>

                    {tab === 'scores' && (
                      <PredictionEditor
                        entry={entry}
                        matches={groupStageMatches}
                        predictions={entryPredictions}
                        onSaved={(saved) => onPredictionsUpdated(saved)}
                      />
                    )}

                    {tab === 'knockout' && (
                      <KnockoutEditor
                        entry={entry}
                        qualifiers={entryQualifiers}
                        onSaved={(saved) => onQualifiersUpdated(entry.id, saved)}
                      />
                    )}

                    {tab === 'scorers' && (
                      <TopScorerEditor
                        entry={entry}
                        topScorers={entryTopScorers}
                        onSaved={(saved) => onTopScorersUpdated(saved)}
                      />
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default SheetEntriesPage
