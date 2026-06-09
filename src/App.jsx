import { useEffect, useState } from 'react'
import ActualQualifiersEditor from './components/ActualQualifiersEditor'
import ActualResultsEditor from './components/ActualResultsEditor'
import ActualTopScorersEditor from './components/ActualTopScorersEditor'
import AdminLogin from './components/AdminLogin'
import Leaderboard from './components/Leaderboard'
import OfficialResultsFetcher from './components/OfficialResultsFetcher'
import SheetEntriesPage from './components/SheetEntriesPage'
import UploadSheet from './components/UploadSheet'
import sampleMatches from './data/matches.json'
import { calculateTotalPoints } from './utils/scoring'

function App() {
  const [predictions, setPredictions] = useState([])
  const [predictionsLoading, setPredictionsLoading] = useState(true)
  const [qualifiers, setQualifiers] = useState([])
  const [topScorerRows, setTopScorerRows] = useState([])
  const [matches, setMatches] = useState(sampleMatches)
  const [sheetEntries, setSheetEntries] = useState([])
  const [sheetEntriesLoading, setSheetEntriesLoading] = useState(true)
  const [adminUser, setAdminUser] = useState(() => window.localStorage.getItem('adminUser') || '')
  const [view, setView] = useState('dashboard')

  // Actual results (from DB)
  const [actualQualifiersByRound, setActualQualifiersByRound] = useState({})
  const [actualTopScorers, setActualTopScorers] = useState([])

  const ADMIN_CREDENTIALS = { username: 'admin', password: 'worldcup2026' }

  useEffect(() => {
    async function loadPredictions() {
      try {
        const resp = await fetch('/api/predictions')
        if (!resp.ok) throw new Error()
        setPredictions(await resp.json())
      } catch {
        const stored = window.localStorage.getItem('predictions')
        if (stored) setPredictions(JSON.parse(stored))
      } finally {
        setPredictionsLoading(false)
      }
    }
    loadPredictions()
  }, [])

  useEffect(() => {
    window.localStorage.setItem('predictions', JSON.stringify(predictions))
  }, [predictions])

  useEffect(() => {
    async function loadSheetEntries() {
      try {
        const resp = await fetch('/api/sheet-entries')
        if (!resp.ok) throw new Error()
        setSheetEntries(await resp.json())
      } catch (err) {
        console.error('Error fetching sheet entries:', err)
      } finally {
        setSheetEntriesLoading(false)
      }
    }
    loadSheetEntries()
  }, [])

  useEffect(() => {
    async function loadQualifiers() {
      try {
        const resp = await fetch('/api/sheet-qualifiers')
        if (resp.ok) setQualifiers(await resp.json())
      } catch { /* ignore */ }
    }
    loadQualifiers()
  }, [])

  useEffect(() => {
    async function loadTopScorerRows() {
      try {
        const resp = await fetch('/api/sheet-top-scorers')
        if (resp.ok) setTopScorerRows(await resp.json())
      } catch { /* ignore */ }
    }
    loadTopScorerRows()
  }, [])

  // Load actual match results and merge into matches
  useEffect(() => {
    async function loadActualResults() {
      try {
        const resp = await fetch('/api/actual-results')
        if (!resp.ok) return
        const rows = await resp.json()
        if (rows.length === 0) return
        const byId = rows.reduce((acc, r) => { acc[r.matchId] = r; return acc }, {})
        setMatches((prev) =>
          prev.map((m) =>
            byId[m.id]
              ? { ...m, actualHomeScore: byId[m.id].homeScore, actualAwayScore: byId[m.id].awayScore }
              : m
          )
        )
      } catch { /* ignore */ }
    }
    loadActualResults()
  }, [])

  // Load actual qualifiers
  useEffect(() => {
    async function loadActualQualifiers() {
      try {
        const resp = await fetch('/api/actual-qualifiers')
        if (!resp.ok) return
        const rows = await resp.json()
        const byRound = rows.reduce((acc, r) => {
          if (!acc[r.round]) acc[r.round] = []
          acc[r.round].push(r.team)
          return acc
        }, {})
        setActualQualifiersByRound(byRound)
      } catch { /* ignore */ }
    }
    loadActualQualifiers()
  }, [])

  // Load actual top scorers
  useEffect(() => {
    async function loadActualTopScorers() {
      try {
        const resp = await fetch('/api/actual-top-scorers')
        if (!resp.ok) return
        const row = await resp.json()
        if (row) setActualTopScorers([row.scorer1, row.scorer2, row.scorer3].filter(Boolean))
      } catch { /* ignore */ }
    }
    loadActualTopScorers()
  }, [])

  useEffect(() => {
    window.localStorage.setItem('adminUser', adminUser)
  }, [adminUser])

  const isAdminAuthenticated = adminUser === ADMIN_CREDENTIALS.username

  const handleLogin = (username, password) => {
    if (username === ADMIN_CREDENTIALS.username && password === ADMIN_CREDENTIALS.password) {
      setAdminUser(username)
      return true
    }
    return false
  }

  const handleLogout = () => setAdminUser('')

  const saveActualResultsToDB = async (updatedMatches) => {
    const results = updatedMatches
      .filter((m) => m.actualHomeScore != null && m.actualAwayScore != null)
      .map((m) => ({ matchId: m.id, homeScore: m.actualHomeScore, awayScore: m.actualAwayScore }))
    if (results.length === 0) return
    try {
      await fetch('/api/actual-results/bulk-upsert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ results }),
      })
    } catch (err) {
      console.error('Failed to save actual results to DB:', err)
    }
  }

  const topScorerPicks = topScorerRows.map((r) => ({
    name: r.name,
    scorers: [r.scorer1, r.scorer2, r.scorer3].filter(Boolean),
  }))

  const leaderboard = calculateTotalPoints(
    predictions,
    qualifiers,
    topScorerPicks,
    sheetEntries,
    matches,
    actualQualifiersByRound,
    actualTopScorers
  )

  const latestResults = matches
    .filter((m) => m.actualHomeScore != null && m.actualAwayScore != null)
    .sort((a, b) => new Date(b.datetime) - new Date(a.datetime))

  const upcomingMatches = matches
    .filter((m) => m.actualHomeScore == null || m.actualAwayScore == null)
    .sort((a, b) => new Date(a.datetime) - new Date(b.datetime))
    .slice(0, 6)

  const formatMatchDate = (datetime) =>
    new Date(datetime).toLocaleString('en-GB', {
      timeZone: 'Europe/London',
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    })

  return (
    <div className="app-shell">
      <header>
        <h1>World Cup 2026 Prediction Competition</h1>
        <p>Latest results, upcoming fixtures, sheet uploads, and the current points leaderboard.</p>
        <div className="page-nav">
          <button type="button" onClick={() => setView('dashboard')} className={view === 'dashboard' ? 'active' : ''}>
            Dashboard
          </button>
          <button type="button" onClick={() => setView('sheetEntries')} className={view === 'sheetEntries' ? 'active' : ''}>
            Uploaded Sheets
          </button>
        </div>
      </header>

      <main>
        {view === 'dashboard' ? (
          <>
            {isAdminAuthenticated ? (
              <>
                <section className="card">
                  <div className="admin-header">
                    <div><strong>Admin:</strong> {adminUser}</div>
                    <button type="button" onClick={handleLogout}>Logout</button>
                  </div>
                </section>

                <section className="card">
                  <UploadSheet onUpload={(savedEntry) => {
                    setSheetEntries((prev) => [...prev, savedEntry.entry])
                    if (Array.isArray(savedEntry.predictions) && savedEntry.predictions.length > 0) {
                      setPredictions((prev) => [...prev, ...savedEntry.predictions])
                    }
                    if (Array.isArray(savedEntry.qualifiers) && savedEntry.qualifiers.length > 0) {
                      setQualifiers((prev) => [...prev, ...savedEntry.qualifiers])
                    }
                    if (savedEntry.topScorers) {
                      setTopScorerRows((prev) => {
                        const without = prev.filter((r) => r.entryId !== savedEntry.topScorers.entryId)
                        return [...without, savedEntry.topScorers]
                      })
                    }
                  }} />
                </section>

                <section className="card">
                  <h2>Uploaded Entries ({sheetEntries.length})</h2>
                  {sheetEntries.length === 0 ? (
                    <p>No entries uploaded yet.</p>
                  ) : (
                    <button type="button" onClick={() => setView('sheetEntries')}>
                      View {sheetEntries.length} Entr{sheetEntries.length === 1 ? 'y' : 'ies'}
                    </button>
                  )}
                </section>

                <section className="card">
                  <OfficialResultsFetcher
                    matches={matches}
                    onApplyResults={(updatedMatches) => {
                      setMatches(updatedMatches)
                      saveActualResultsToDB(updatedMatches)
                    }}
                  />
                </section>

                <section className="card">
                  <ActualResultsEditor
                    matches={matches}
                    onResultsSaved={(results) => {
                      const byId = results.reduce((acc, r) => { acc[r.matchId] = r; return acc }, {})
                      setMatches((prev) =>
                        prev.map((m) =>
                          byId[m.id]
                            ? { ...m, actualHomeScore: byId[m.id].homeScore, actualAwayScore: byId[m.id].awayScore }
                            : m
                        )
                      )
                    }}
                  />
                </section>

                <section className="card">
                  <ActualQualifiersEditor
                    actualQualifiersByRound={actualQualifiersByRound}
                    onSaved={(byRound) => setActualQualifiersByRound(byRound)}
                  />
                </section>

                <section className="card">
                  <ActualTopScorersEditor
                    actualTopScorers={actualTopScorers}
                    onSaved={(scorers) => setActualTopScorers(scorers)}
                  />
                </section>

                <section className="card">
                  <h2>Latest Results</h2>
                  {latestResults.length > 0 ? (
                    <div className="result-grid">
                      {latestResults.map((match) => (
                        <div key={match.id} className="result-card">
                          <strong>{match.home} {match.actualHomeScore} – {match.actualAwayScore} {match.away}</strong>
                          <div>{match.stage}</div>
                          <div>{formatMatchDate(match.datetime)}</div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p>No completed match results yet.</p>
                  )}
                </section>

                <section className="card">
                  <h2>Leaderboard</h2>
                  <Leaderboard entries={leaderboard} />
                </section>
              </>
            ) : (
              <>
                <section className="card">
                  <p className="banner-note">
                    The paper sheet contains fixed initial World Cup fixtures. Predictions come from uploaded sheet images, and round-by-round qualifier scoring is applied after the opening matches.
                  </p>
                </section>

                <section className="card">
                  <h2>Latest Results</h2>
                  {latestResults.length > 0 ? (
                    <div className="result-grid">
                      {latestResults.map((match) => (
                        <div key={match.id} className="result-card">
                          <strong>{match.home} {match.actualHomeScore} – {match.actualAwayScore} {match.away}</strong>
                          <div>{match.stage}</div>
                          <div>{formatMatchDate(match.datetime)}</div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p>No completed match results are available yet. Scores will appear here once entered.</p>
                  )}
                </section>

                <section className="card">
                  <h2>Next Games</h2>
                  {upcomingMatches.length > 0 ? (
                    <div className="result-grid">
                      {upcomingMatches.map((match) => (
                        <div key={match.id} className="result-card">
                          <strong>{match.home} vs {match.away}</strong>
                          <div>{match.stage}</div>
                          <div>{formatMatchDate(match.datetime)}</div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p>All scheduled fixtures have results entered.</p>
                  )}
                </section>

                <section className="card">
                  <h2>Leaderboard</h2>
                  <Leaderboard entries={leaderboard} />
                </section>

                <section className="card">
                  <AdminLogin onLogin={handleLogin} />
                </section>
              </>
            )}
          </>
        ) : (
          <SheetEntriesPage
            sheetEntries={sheetEntries}
            sheetEntriesLoading={sheetEntriesLoading}
            predictions={predictions}
            matches={matches}
            allQualifiers={qualifiers}
            allTopScorers={topScorerRows}
            onBack={() => setView('dashboard')}
            onPredictionsUpdated={(saved) => {
              setPredictions((prev) => {
                const updated = [...prev]
                saved.forEach((p) => {
                  const id = `${p.entryId}-${p.matchId}`
                  const idx = updated.findIndex((x) => x.id === id)
                  const record = { ...p, id, extractedAt: new Date().toISOString() }
                  if (idx >= 0) updated[idx] = record
                  else updated.push(record)
                })
                return updated
              })
            }}
            onQualifiersUpdated={(entryId, saved) => {
              setQualifiers((prev) => {
                const without = prev.filter((q) => q.entryId !== entryId)
                return [...without, ...saved]
              })
            }}
            onTopScorersUpdated={(saved) => {
              setTopScorerRows((prev) => {
                const without = prev.filter((r) => r.entryId !== saved.entryId)
                return [...without, saved]
              })
            }}
          />
        )}
      </main>
    </div>
  )
}

export default App
