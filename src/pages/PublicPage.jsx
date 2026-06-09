import { Link } from 'react-router-dom'
import Leaderboard from '../components/Leaderboard'

function PublicPage({
  leaderboard,
  predictionsLoading,
  latestResults,
  upcomingMatches,
  formatMatchDate,
}) {
  return (
    <div className="public-page">
      {/* Hero Header */}
      <header className="site-header">
        <div className="site-header-inner">
          <div className="site-branding">
            <img
              src="https://upload.wikimedia.org/wikipedia/commons/0/08/2026_FIFA_World_Cup_emblem_%28dark_mode%29.svg"
              alt="FIFA World Cup 2026"
              className="site-logo"
            />
            <p className="site-subtitle">Prediction Competition</p>
          </div>
          <nav className="site-nav">
            <Link to="/admin" className="nav-link nav-link-admin">Admin</Link>
          </nav>
        </div>
      </header>

      <main className="page-main">
        {/* Info banner */}
        <section className="banner-card">
          <p className="banner-note">
            Score predictions come from uploaded sheet images. Round-by-round qualifier scoring is applied as the tournament progresses. Points update automatically when results are entered.
          </p>
        </section>

        {/* Latest Results */}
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
              <p className="empty-text">Scores will appear here once they are entered by the admin.</p>
            </div>
          )}
        </section>

        {/* Upcoming Matches */}
        <section className="content-card">
          <div className="section-header">
            <h2 className="section-title">Next Games</h2>
            <span className="section-badge">{upcomingMatches.length}</span>
          </div>
          {upcomingMatches.length > 0 ? (
            <div className="result-grid">
              {upcomingMatches.map((match) => (
                <div key={match.id} className="result-card upcoming-card">
                  <div className="result-teams">
                    <span className="result-team home">{match.home}</span>
                    <span className="result-score upcoming-vs">vs</span>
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
              <div className="empty-icon">&#128197;</div>
              <p className="empty-title">No upcoming fixtures</p>
              <p className="empty-text">All scheduled fixtures have had results entered.</p>
            </div>
          )}
        </section>

        {/* Leaderboard */}
        <section className="content-card">
          <div className="section-header">
            <h2 className="section-title">Leaderboard</h2>
          </div>
          {predictionsLoading ? (
            <div className="loading-state">
              <div className="spinner"></div>
              <p>Loading scores…</p>
            </div>
          ) : (
            <Leaderboard entries={leaderboard} />
          )}
        </section>
      </main>

      <footer className="site-footer">
        <p>World Cup 2026 Prediction Competition &middot; <Link to="/admin" className="footer-link">Admin</Link></p>
      </footer>
    </div>
  )
}

export default PublicPage
