import { useState } from 'react'

function UploadSheet({ onUpload }) {
  const [name, setName] = useState('')
  const [frontFile, setFrontFile] = useState(null)
  const [backFile, setBackFile] = useState(null)
  const [status, setStatus] = useState('')

  const handleUpload = async () => {
    if (!name.trim() || !frontFile || !backFile) return

    setStatus('Saving sheet entry...')

    const formData = new FormData()
    formData.append('name', name.trim())
    formData.append('frontFile', frontFile)
    formData.append('backFile', backFile)

    try {
      const response = await fetch('/api/sheet-entries', {
        method: 'POST',
        body: formData,
      })

      if (!response.ok) {
        throw new Error('Upload failed')
      }

      const savedEntry = await response.json()
      onUpload(savedEntry)
      setName('')
      setFrontFile(null)
      setBackFile(null)
      const extractedCount = savedEntry.predictions?.length || 0
      setStatus(
        extractedCount > 0
          ? `Sheet entry saved and ${extractedCount} predictions extracted.`
          : 'Sheet entry saved, but no predictions could be extracted from the images.'
      )
    } catch (error) {
      console.error(error)
      setStatus('Unable to save sheet entry. Please try again.')
    }
  }

  return (
    <div>
      <h2>Upload Completed Sheet</h2>
      <p>Enter the participant name and upload the sheet front and back images. The app will extract score predictions from the image and store them with the sheet entry.</p>

      <label htmlFor="sheet-name">Participant Name</label>
      <input
        id="sheet-name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Enter participant name"
      />

      <label htmlFor="sheet-front">Front of sheet</label>
      <input
        id="sheet-front"
        type="file"
        accept="image/*"
        onChange={(e) => setFrontFile(e.target.files?.[0] ?? null)}
      />

      <label htmlFor="sheet-back">Back of sheet</label>
      <input
        id="sheet-back"
        type="file"
        accept="image/*"
        onChange={(e) => setBackFile(e.target.files?.[0] ?? null)}
      />

      <button type="button" onClick={handleUpload} disabled={!name.trim() || !frontFile || !backFile}>
        Save Sheet Entry
      </button>
      {status && <p>{status}</p>}
    </div>
  )
}

export default UploadSheet
