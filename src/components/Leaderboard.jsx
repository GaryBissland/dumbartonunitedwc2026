import { QUALIFIER_ROUNDS } from '../utils/scoring'

const ROUND_ABBR = {
  'Round of 32': 'R32',
  'Last 16': 'L16',
  'Quarter-finals': 'QF',
  'Semi-finals': 'SF',
  Final: 'Final',
  Winner: 'Winner',
}

function Leaderboard({ entries }) {
  if (!entries.length) {
    return (
      <div>
        <h2>Leaderboard</h2>
        <p>No scores yet. Add predictions or qualifier entries to populate the leaderboard.</p>
      </div>
    )
  }

  return (
    <div>
      <h2>Leaderboard</h2>
      <div className="leaderboard-scroll">
        <table className="leaderboard-table">
          <thead>
            <tr>
              <th className="lb-rank">#</th>
              <th className="lb-name">Name</th>
              <th className="lb-pts" title="Points from group stage score predictions">Group</th>
              {QUALIFIER_ROUNDS.map((round) => (
                <th key={round} className="lb-pts" title={`Points from ${round} qualifier picks`}>
                  {ROUND_ABBR[round]}
                </th>
              ))}
              <th className="lb-pts" title="Points from top scorer picks">Scorers</th>
              <th className="lb-total">Total</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((item, index) => (
              <tr key={`${item.name}-${index}`} className={index === 0 ? 'lb-row-first' : 'lb-row'}>
                <td className="lb-rank">{index + 1}</td>
                <td className="lb-name">{item.name}</td>
                <td className="lb-pts">{item.groupPoints || 0}</td>
                {QUALIFIER_ROUNDS.map((round) => (
                  <td key={round} className="lb-pts">
                    {item.qualifierPoints?.[round] || 0}
                  </td>
                ))}
                <td className="lb-pts">{item.topScorerPoints || 0}</td>
                <td className="lb-total">{item.points}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default Leaderboard
