import { useState } from 'react'

function FileDropArea({ id, label, file, onChange }) {
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <div className={`upload-drop-area${file ? ' has-file' : ''}`}>
        <div className="upload-icon">&#128247;</div>
        <p className="upload-drop-label">{file ? file.name : 'Click or drag to upload'}</p>
        <p className="upload-drop-hint">{file ? '' : 'PNG, JPG, JPEG accepted'}</p>
        {file && <span className="upload-file-name">{file.name}</span>}
        <input
          id={id}
          type="file"
          accept="image/*"
          onChange={(e) => onChange(e.target.files?.[0] ?? null)}
          aria-label={label}
        />
      </div>
    </div>
  )
}

function UploadSheet({ onUpload }) {
  const [name, setName] = useState('')
  const [frontFile, setFrontFile] = useState(null)
  const [backFile, setBackFile] = useState(null)
  const [status, setStatus] = useState('')
  const [isSuccess, setIsSuccess] = useState(false)

  const handleUpload = async () => {
    if (!name.trim() || !frontFile || !backFile) return

    setStatus('Saving sheet entry…')
    setIsSuccess(false)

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
      setIsSuccess(true)
      setStatus(
        extractedCount > 0
          ? `Sheet saved — ${extractedCount} predictions extracted.`
          : 'Sheet saved, but no predictions could be extracted from the images.'
      )
    } catch (error) {
      console.error(error)
      setIsSuccess(false)
      setStatus('Unable to save sheet entry. Please try again.')
    }
  }

  const canUpload = name.trim() && frontFile && backFile

  return (
    <div>
      <p style={{ color: '#5a7a9a', fontSize: '0.875rem', lineHeight: 1.6, marginBottom: '20px' }}>
        Enter the participant name and upload the sheet front and back images. The app will extract score predictions from the image and store them with the sheet entry.
      </p>

      <label htmlFor="sheet-name">Participant Name</label>
      <input
        id="sheet-name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Enter participant name"
        style={{ marginBottom: '16px' }}
      />

      <FileDropArea
        id="sheet-front"
        label="Front of sheet"
        file={frontFile}
        onChange={setFrontFile}
      />

      <div style={{ marginTop: '16px' }}>
        <FileDropArea
          id="sheet-back"
          label="Back of sheet"
          file={backFile}
          onChange={setBackFile}
        />
      </div>

      <div style={{ marginTop: '20px' }}>
        <button
          type="button"
          onClick={handleUpload}
          disabled={!canUpload}
          className={`save-button${isSuccess ? ' saved' : ''}`}
        >
          {isSuccess ? 'Saved' : 'Save Sheet Entry'}
        </button>
      </div>

      {status && (
        <p
          style={{ marginTop: '12px', fontSize: '0.875rem', fontWeight: 600 }}
          className={isSuccess ? 'save-status' : 'error-text'}
        >
          {status}
        </p>
      )}
    </div>
  )
}

export default UploadSheet
