import { useState } from 'react'

const rounds = [
  'Round of 32',
  'Last 16',
  'Quarter-finals',
  'Semi-finals',
  'Final',
]

const roundDescriptions = {
  'Round of 32': '4 points each',
  'Last 16': '5 points each',
  'Quarter-finals': '6 points each',
  'Semi-finals': '10 points each',
  Final: '15 points each',
}

function QualifierQuiz({ teams, onSubmit }) {
  const [name, setName] = useState('')
  const [round, setRound] = useState(rounds[0])
  const [team, setTeam] = useState('')

  const handleSubmit = (event) => {
    event.preventDefault()
    if (!name || !team) return
    onSubmit({ name, round, team })
    setTeam('')
  }

  return (
    <div>
      <h2>Record Round-by-Round Qualifier Picks</h2>
      <p>After the fixed initial matches are done, the competition is decided by qualifier teams for each round. Use this form to transcribe those picks from the paper sheet.</p>
      <form onSubmit={handleSubmit}>
        <label htmlFor="qualify-name">Participant Name</label>
        <input
          id="qualify-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Enter your name"
        />

        <label htmlFor="round">Round</label>
        <select id="round" value={round} onChange={(e) => setRound(e.target.value)}>
          {rounds.map((roundOption) => (
            <option key={roundOption} value={roundOption}>
              {roundOption} — {roundDescriptions[roundOption]}
            </option>
          ))}
        </select>

        <label htmlFor="team">Team</label>
        <input
          id="team"
          list="teams"
          value={team}
          onChange={(e) => setTeam(e.target.value)}
          placeholder="Select a team"
        />
        <datalist id="teams">
          {teams.map((teamOption) => (
            <option key={teamOption} value={teamOption} />
          ))}
        </datalist>

        <button type="submit">Save Qualifier</button>
      </form>
    </div>
  )
}

export default QualifierQuiz
