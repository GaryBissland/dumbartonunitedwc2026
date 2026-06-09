import { Link } from 'react-router-dom'
import ActualQualifiersEditor from '../components/ActualQualifiersEditor'
import ActualResultsEditor from '../components/ActualResultsEditor'
import ActualTopScorersEditor from '../components/ActualTopScorersEditor'
import AdminLogin from '../components/AdminLogin'
import OfficialResultsFetcher from '../components/OfficialResultsFetcher'
import SheetEntriesPage from '../components/SheetEntriesPage'
import UploadSheet from '../components/UploadSheet'

function AdminPage({
  isAdminAuthenticated,
  adminUser,
  handleLogin,
  handleLogout,
  sheetEntries,
  sheetEntriesLoading,
  predictions,
  qualifiers,
  topScorerRows,
  matches,
  actualQualifiersByRound,
  actualTopScorers,
  latestResults,
  formatMatchDate,
  onUpload,
  onResultsSaved,
  onActualQualifiersSaved,
  onActualTopScorersSaved,
  onApplyResults,
  onPredictionsUpdated,
  onQualifiersUpdated,
  onTopScorersUpdated,
  adminView,
  setAdminView,
}) {
  if (adminView === 'sheetEntries') {
    return (
      <div className="admin-page">
        <header className="site-header admin-header-bar">
          <div className="site-header-inner">
            <div className="site-branding">
              <span className="site-trophy">&#127942;</span>
              <div>
                <h1 className="site-title">World Cup 2026</h1>
                <p className="site-subtitle">Admin Panel</p>
              </div>
            </div>
            <nav className="site-nav">
              <span className="admin-mode-badge">ADMIN</span>
              <span className="admin-user-name">{adminUser}</span>
              <button type="button" onClick={handleLogout} className="btn btn-outline btn-sm">Logout</button>
              <Link to="/" className="nav-link">Public View</Link>
            </nav>
          </div>
        </header>
        <main className="page-main">
          <SheetEntriesPage
            sheetEntries={sheetEntries}
            sheetEntriesLoading={sheetEntriesLoading}
            predictions={predictions}
            matches={matches}
            allQualifiers={qualifiers}
            allTopScorers={topScorerRows}
            onBack={() => setAdminView('dashboard')}
            onPredictionsUpdated={onPredictionsUpdated}
            onQualifiersUpdated={onQualifiersUpdated}
            onTopScorersUpdated={onTopScorersUpdated}
          />
        </main>
      </div>
    )
  }

  return (
    <div className="admin-page">
      {/* Admin Header */}
      <header className="site-header admin-header-bar">
        <div className="site-header-inner">
          <div className="site-branding">
            <span className="site-trophy">&#127942;</span>
            <div>
              <h1 className="site-title">World Cup 2026</h1>
              <p className="site-subtitle">Admin Panel</p>
            </div>
          </div>
          <nav className="site-nav">
            {isAdminAuthenticated && (
              <>
                <span className="admin-mode-badge">ADMIN</span>
                <span className="admin-user-name">{adminUser}</span>
                <button type="button" onClick={handleLogout} className="btn btn-outline btn-sm">Logout</button>
              </>
            )}
            <Link to="/" className="nav-link">&#8592; Public View</Link>
          </nav>
        </div>
      </header>

      <main className="page-main">
        {!isAdminAuthenticated ? (
          <section className="content-card login-card">
            <AdminLogin onLogin={handleLogin} />
          </section>
        ) : (
          <>
            {/* Upload Section */}
            <section className="content-card">
              <div className="section-header">
                <h2 className="section-title">Upload Sheet</h2>
              </div>
              <UploadSheet onUpload={onUpload} />
            </section>

            {/* Uploaded Entries */}
            <section className="content-card">
              <div className="section-header">
                <h2 className="section-title">Uploaded Entries</h2>
                <span className="section-badge">{sheetEntries.length}</span>
              </div>
              {sheetEntries.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-icon">&#128196;</div>
                  <p className="empty-title">No entries yet</p>
                  <p className="empty-text">Upload a sheet above to get started.</p>
                </div>
              ) : (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setAdminView('sheetEntries')}
                >
                  View &amp; Edit {sheetEntries.length} Entr{sheetEntries.length === 1 ? 'y' : 'ies'}
                </button>
              )}
            </section>

            {/* Official Results Fetcher */}
            <section className="content-card">
              <div className="section-header">
                <h2 className="section-title">Fetch Official Results</h2>
              </div>
              <OfficialResultsFetcher
                matches={matches}
                onApplyResults={onApplyResults}
              />
            </section>

            {/* Tournament Results Section */}
            <div className="admin-section-group">
              <div className="admin-section-header">
                <h2 className="admin-section-group-title">Tournament Results</h2>
                <p className="admin-section-group-desc">Enter official match scores, knockout qualifiers, and top scorers to calculate participant points.</p>
              </div>

              <section className="content-card">
                <ActualResultsEditor
                  matches={matches}
                  onResultsSaved={onResultsSaved}
                />
              </section>

              <section className="content-card">
                <ActualQualifiersEditor
                  actualQualifiersByRound={actualQualifiersByRound}
                  onSaved={onActualQualifiersSaved}
                />
              </section>

              <section className="content-card">
                <ActualTopScorersEditor
                  actualTopScorers={actualTopScorers}
                  onSaved={onActualTopScorersSaved}
                />
              </section>
            </div>

            {/* Latest Results preview */}
            <section className="content-card">
              <div className="section-header">
                <h2 className="section-title">Latest Results</h2>
                <span className="section-badge">{latestResults.length}</span>
              </div>
              {latestResults.length > 0 ? (
                <div className="result-grid">
                  {latestResults.map((match) => (
                    <div key={match.id} className="result-card">
                      <div className="result-teams">
                        <span className="result-team home">{match.home}</span>
                        <span className="result-score">{match.actualHomeScore} – {match.actualAwayScore}</span>
                        <span className="result-team away">{match.away}</span>
                      </div>
                      <div className="result-meta">
                        <span className="result-stage">{match.stage}</span>
                        <span className="result-date">{formatMatchDate(match.datetime)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="empty-state">
                  <div className="empty-icon">&#9917;</div>
                  <p className="empty-title">No results yet</p>
                  <p className="empty-text">Enter match scores above to see results here.</p>
                </div>
              )}
            </section>
          </>
        )}
      </main>

      <footer className="site-footer">
        <p>World Cup 2026 &middot; Admin Panel &middot; <Link to="/" className="footer-link">Public View</Link></p>
      </footer>
    </div>
  )
}

export default AdminPage
