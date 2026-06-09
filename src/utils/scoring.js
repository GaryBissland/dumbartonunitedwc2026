function getMatchOutcome(homeScore, awayScore) {
  if (homeScore > awayScore) return 'HOME_WIN'
  if (homeScore < awayScore) return 'AWAY_WIN'
  return 'DRAW'
}

export const roundPoints = {
  'Round of 32': 4,
  'Last 16': 5,
  'Quarter-finals': 6,
  'Semi-finals': 10,
  Final: 15,
  Winner: 20,
}

export const QUALIFIER_ROUNDS = ['Round of 32', 'Last 16', 'Quarter-finals', 'Semi-finals', 'Final', 'Winner']

export function calculateTotalPoints(predictions, qualifiers, topScorerPicks, sheetEntries, matches, actualQualifiersByRound, actualTopScorers) {
  const matchById = matches.reduce((acc, match) => {
    acc[match.id] = match
    return acc
  }, {})

  const totals = {}

  const addParticipant = (name) => {
    if (!totals[name]) {
      totals[name] = {
        name,
        groupPoints: 0,
        qualifierPoints: Object.fromEntries(QUALIFIER_ROUNDS.map((r) => [r, 0])),
        topScorerPoints: 0,
        points: 0,
        predictionCount: 0,
        qualifierCount: 0,
      }
    }
    return totals[name]
  }

  sheetEntries.forEach((entry) => {
    if (entry?.name) addParticipant(entry.name)
  })

  predictions.forEach((prediction) => {
    const participant = addParticipant(prediction.name)
    const match = matchById[prediction.matchId]
    if (!match || match.actualHomeScore == null || match.actualAwayScore == null) return

    participant.predictionCount += 1
    const predictedOutcome = getMatchOutcome(prediction.homeScore, prediction.awayScore)
    const actualOutcome = getMatchOutcome(match.actualHomeScore, match.actualAwayScore)

    let earned = 0
    if (prediction.homeScore === match.actualHomeScore && prediction.awayScore === match.actualAwayScore) {
      earned = 5
    } else if (predictedOutcome === actualOutcome) {
      earned = 2
    }
    participant.groupPoints += earned
    participant.points += earned
  })

  qualifiers.forEach((qualifier) => {
    const participant = addParticipant(qualifier.name)
    participant.qualifierCount += 1

    const actualRound = actualQualifiersByRound[qualifier.round] || []
    if (actualRound.includes(qualifier.team.trim())) {
      const earned = roundPoints[qualifier.round] || 0
      participant.qualifierPoints[qualifier.round] = (participant.qualifierPoints[qualifier.round] || 0) + earned
      participant.points += earned
    }
  })

  topScorerPicks.forEach((pick) => {
    const participant = addParticipant(pick.name)
    pick.scorers.forEach((selected) => {
      if (actualTopScorers.includes(selected.trim())) {
        participant.topScorerPoints += 10
        participant.points += 10
      }
    })
  })

  return Object.values(totals).sort((a, b) => b.points - a.points)
}
