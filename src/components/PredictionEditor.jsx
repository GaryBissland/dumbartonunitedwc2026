import { useState } from 'react'

function PredictionEditor({ predictions, matches, onUpdate, onDelete }) {
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState({ name: '', matchId: '', homeScore: 0, awayScore: 0 })

  const startEdit = (prediction) => {
    setEditingId(prediction.id)
    setForm({
      name: prediction.name,
      matchId: prediction.matchId,
      homeScore: prediction.homeScore,
      awayScore: prediction.awayScore,
    })
  }

  const cancelEdit = () => {
    setEditingId(null)
    setForm({ name: '', matchId: '', homeScore: 0, awayScore: 0 })
  }

  const saveEdit = () => {
    onUpdate({
      id: editingId,
      name: form.name.trim(),
      matchId: form.matchId,
      homeScore: Number(form.homeScore),
      awayScore: Number(form.awayScore),
    })
    cancelEdit()
  }

  const handleDelete = (id) => {
    if (window.confirm('Delete this prediction entry? This cannot be undone.')) {
      onDelete(id)
    }
  }

  return (
    <div>
      <h2>Edit Stored Score Predictions</h2>
      {predictions.length === 0 ? (
        <p>No stored predictions yet.</p>
      ) : (
        <div className="prediction-editor">
          <ul className="prediction-list">
            {predictions.map((prediction) => {
              const match = matches.find((item) => item.id === prediction.matchId)
              return (
                <li key={prediction.id} className="prediction-item">
                  <div>
                    <strong>{prediction.name}</strong>
                    <div>
                      {match ? `${match.home} vs ${match.away}` : 'Match removed'} — {prediction.homeScore} : {prediction.awayScore}
                    </div>
                  </div>
                  <div className="prediction-actions">
                    <button type="button" onClick={() => startEdit(prediction)}>
                      Edit
                    </button>
                    <button type="button" className="danger" onClick={() => handleDelete(prediction.id)}>
                      Delete
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>

          {editingId && (
            <div className="prediction-edit-form">
              <h3>Update prediction</h3>
              <label htmlFor="edit-name">Name</label>
              <input
                id="edit-name"
                value={form.name}
                onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
              />

              <label htmlFor="edit-match">Match</label>
              <select
                id="edit-match"
                value={form.matchId}
                onChange={(e) => setForm((prev) => ({ ...prev, matchId: e.target.value }))}
              >
                {matches.map((match) => (
                  <option key={match.id} value={match.id}>
                    {match.home} vs {match.away} ({match.stage})
                  </option>
                ))}
              </select>

              <label>Score</label>
              <div className="score-inputs">
                <input
                  type="number"
                  min="0"
                  value={form.homeScore}
                  onChange={(e) => setForm((prev) => ({ ...prev, homeScore: e.target.value }))}
                />
                <input
                  type="number"
                  min="0"
                  value={form.awayScore}
                  onChange={(e) => setForm((prev) => ({ ...prev, awayScore: e.target.value }))}
                />
              </div>

              <div className="editor-buttons">
                <button type="button" onClick={saveEdit}>
                  Save changes
                </button>
                <button type="button" className="secondary" onClick={cancelEdit}>
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default PredictionEditor
