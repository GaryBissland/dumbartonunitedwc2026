import { useState } from 'react'

function PredictionForm({ matches, onSubmit }) {
  const [name, setName] = useState('')
  const [selectedMatch, setSelectedMatch] = useState(matches[0]?.id || '')
  const [homeScore, setHomeScore] = useState('0')
  const [awayScore, setAwayScore] = useState('0')

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!name) return

    const id = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`

    onSubmit({
      id,
      name,
      matchId: selectedMatch,
      homeScore: Number(homeScore),
      awayScore: Number(awayScore),
      timestamp: Date.now(),
    })

    setHomeScore('0')
    setAwayScore('0')
    setSelectedMatch(matches[0]?.id || '')
  }

  return (
    <div>
      <h2>Record Fixed Initial Match Predictions</h2>
      <p>Use this form to transcribe score predictions for the fixed initial matches printed on the paper sheet. Participants only fill the paper sheet offline.</p>
      <form onSubmit={handleSubmit}>
        <label htmlFor="name">Participant Name</label>
        <input
          id="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Enter your name"
        />

        <label htmlFor="match">Match</label>
        <select id="match" value={selectedMatch} onChange={(e) => setSelectedMatch(e.target.value)}>
          {matches.map((match) => (
            <option key={match.id} value={match.id}>
              {match.home} vs {match.away} ({match.stage})
            </option>
          ))}
        </select>

        <label>Predicted Score</label>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
          <input
            type="number"
            min="0"
            value={homeScore}
            onChange={(e) => setHomeScore(e.target.value)}
            aria-label="Home team goals"
          />
          <input
            type="number"
            min="0"
            value={awayScore}
            onChange={(e) => setAwayScore(e.target.value)}
            aria-label="Away team goals"
          />
        </div>

        <button type="submit">Add Prediction</button>
      </form>
    </div>
  )
}

export default PredictionForm
