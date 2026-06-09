const normalizer = (value) =>
  value
    .toString()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
    .trim()

const stageMap = {
  'First stage': 'Group Stage',
  'Group stage': 'Group Stage',
  'Round of 16': 'Round of 16',
  'Quarter-finals': 'Quarter-finals',
  'Quarterfinals': 'Quarter-finals',
  'Semi-finals': 'Semi-finals',
  'Semifinals': 'Semi-finals',
  Final: 'Final',
}

export const defaultOfficialScoreSources = [
  {
    key: 'worldcupjson',
    name: 'WorldCupJSON.net via AllOrigins',
    url: 'https://api.allorigins.win/raw?url=https://worldcupjson.net/matches',
    description:
      'Public World Cup match results sourced from WorldCupJSON.net. Uses the AllOrigins proxy to allow browser fetches.',
  },
]

export async function fetchOfficialMatchResults(sourceUrl) {
  const response = await fetch(sourceUrl)
  if (!response.ok) {
    throw new Error(`Score source request failed: ${response.status} ${response.statusText}`)
  }

  const data = await response.json()

  if (!Array.isArray(data)) {
    throw new Error('Unexpected score source format. Expected an array of match records.')
  }

  return data
}

export function mapExternalResultsToLocalMatches(localMatches, remoteMatches) {
  const updatedMatches = localMatches.map((match) => {
    const localHome = normalizer(match.home)
    const localAway = normalizer(match.away)
    const localStage = normalizer(match.stage)

    const findRemoteMatch = (remote) => {
      const remoteHome = normalizer(remote.home_team?.country || remote.home_team?.name || remote.home_team_country || '')
      const remoteAway = normalizer(remote.away_team?.country || remote.away_team?.name || remote.away_team_country || '')
      const remoteStage = stageMap[remote.stage_name] ? normalizer(stageMap[remote.stage_name]) : normalizer(remote.stage_name || '')

      return {
        directMatch: remoteHome === localHome && remoteAway === localAway && remoteStage === localStage,
        swappedMatch: remoteHome === localAway && remoteAway === localHome && remoteStage === localStage,
      }
    }

    const matchEntry = remoteMatches
      .map((remote) => ({ remote, matchType: findRemoteMatch(remote) }))
      .find(({ matchType }) => matchType.directMatch || matchType.swappedMatch)

    if (matchEntry && matchEntry.remote.home_team && matchEntry.remote.away_team) {
      const { remote, matchType } = matchEntry
      if (matchType.directMatch) {
        return {
          ...match,
          actualHomeScore: Number(remote.home_team.goals),
          actualAwayScore: Number(remote.away_team.goals),
        }
      }

      return {
        ...match,
        actualHomeScore: Number(remote.away_team.goals),
        actualAwayScore: Number(remote.home_team.goals),
      }
    }

    return match
  })

  const updatedCount = updatedMatches.reduce((count, updatedMatch, index) => {
    const original = localMatches[index]
    const originalHome = original.actualHomeScore
    const originalAway = original.actualAwayScore
    if (
      updatedMatch.actualHomeScore !== originalHome ||
      updatedMatch.actualAwayScore !== originalAway
    ) {
      return count + 1
    }
    return count
  }, 0)

  return { updatedMatches, updatedCount }
}
