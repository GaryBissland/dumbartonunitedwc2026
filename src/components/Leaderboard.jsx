import { QUALIFIER_ROUNDS } from '../utils/scoring'

const ROUND_ABBR = {
  'Round of 32': 'R32',
  'Last 16': 'L16',
  'Quarter-finals': 'QF',
  'Semi-finals': 'SF',
  Final: 'Final',
  Winner: 'Winner',
}

function RankBadge({ rank }) {
  if (rank === 1) return <span className="rank-badge rank-1">1</span>
  if (rank === 2) return <span className="rank-badge rank-2">2</span>
  if (rank === 3) return <span className="rank-badge rank-3">3</span>
  return <span className="rank-badge rank-other">{rank}</span>
}

function Leaderboard({ entries }) {
  if (!entries.length) {
    return (
      <div className="empty-state">
        <div className="empty-icon">&#127942;</div>
        <p className="empty-title">No scores yet</p>
        <p className="empty-text">Add predictions or qualifier entries to populate the leaderboard.</p>
      </div>
    )
  }

  return (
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
          {entries.map((item, index) => {
            const rank = index + 1
            return (
              <tr key={`${item.name}-${index}`} className={rank === 1 ? 'lb-row-first' : 'lb-row'}>
                <td className="lb-rank"><RankBadge rank={rank} /></td>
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
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export default Leaderboard
