import { useState } from 'react'

function TopScorerQuiz({ playerOptions, onSubmit }) {
  const [name, setName] = useState('')
  const [scorer1, setScorer1] = useState('')
  const [scorer2, setScorer2] = useState('')
  const [scorer3, setScorer3] = useState('')

  const handleSubmit = (event) => {
    event.preventDefault()
    if (!name || !scorer1 || !scorer2 || !scorer3) return

    onSubmit({
      name,
      scorers: [scorer1.trim(), scorer2.trim(), scorer3.trim()],
    })

    setScorer1('')
    setScorer2('')
    setScorer3('')
  }

  return (
    <div>
      <h2>Record Completed Sheet Top Scorer Picks</h2>
      <p>Use this form to transcribe the top three goalscorer picks from a completed paper sheet. Each correct scorer is worth 10 points.</p>
      <form onSubmit={handleSubmit}>
        <label htmlFor="top-scorer-name">Participant Name</label>
        <input
          id="top-scorer-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Enter your name"
        />

        <label htmlFor="scorer-1">Scorer 1</label>
        <input
          id="scorer-1"
          list="top-scorers"
          value={scorer1}
          onChange={(e) => setScorer1(e.target.value)}
          placeholder="Top scorer pick"
        />

        <label htmlFor="scorer-2">Scorer 2</label>
        <input
          id="scorer-2"
          list="top-scorers"
          value={scorer2}
          onChange={(e) => setScorer2(e.target.value)}
          placeholder="Second scorer pick"
        />

        <label htmlFor="scorer-3">Scorer 3</label>
        <input
          id="scorer-3"
          list="top-scorers"
          value={scorer3}
          onChange={(e) => setScorer3(e.target.value)}
          placeholder="Third scorer pick"
        />

        <datalist id="top-scorers">
          {playerOptions.map((player) => (
            <option key={player} value={player} />
          ))}
        </datalist>

        <button type="submit">Save Top Scorers</button>
      </form>
    </div>
  )
}

export default TopScorerQuiz
