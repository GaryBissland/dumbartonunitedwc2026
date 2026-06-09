import { useState } from 'react'
import {
  defaultOfficialScoreSources,
  fetchOfficialMatchResults,
  mapExternalResultsToLocalMatches,
} from '../utils/officialResults'

function OfficialResultsFetcher({ matches, onApplyResults }) {
  const [sourceUrl, setSourceUrl] = useState(defaultOfficialScoreSources[0].url)
  const [statusMessage, setStatusMessage] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [selectedSource] = useState(defaultOfficialScoreSources[0])

  const handleFetch = async () => {
    setIsLoading(true)
    setStatusMessage('Fetching official results…')

    try {
      const remoteMatches = await fetchOfficialMatchResults(sourceUrl)
      const { updatedMatches, updatedCount } = mapExternalResultsToLocalMatches(matches, remoteMatches)

      if (updatedCount === 0) {
        setStatusMessage(
          'Fetched results successfully, but no local matches were updated because the remote data did not match any transcribed matchups.'
        )
      } else {
        setStatusMessage(
          `Fetched official results and updated ${updatedCount} local match${updatedCount > 1 ? 'es' : ''}.`
        )
      }

      onApplyResults(updatedMatches)
    } catch (error) {
      setStatusMessage(`Unable to fetch results: ${error.message}`)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div>
      <p style={{ color: '#5a7a9a', fontSize: '0.875rem', lineHeight: 1.6, marginBottom: '16px' }}>
        Use an external score source to populate actual tournament results automatically. If the remote provider changes, you can update the source URL manually.
      </p>

      <label htmlFor="score-source-url">Score source URL</label>
      <input
        id="score-source-url"
        value={sourceUrl}
        onChange={(e) => setSourceUrl(e.target.value)}
        style={{ marginBottom: '12px' }}
      />

      <div className="source-note">
        <strong>Source:</strong> {selectedSource.name}
        <br />
        {selectedSource.description}
      </div>

      <button type="button" onClick={handleFetch} disabled={isLoading}>
        {isLoading ? 'Fetching…' : 'Fetch Official Results'}
      </button>

      {statusMessage && <p className="status-message">{statusMessage}</p>}
    </div>
  )
}

export default OfficialResultsFetcher
