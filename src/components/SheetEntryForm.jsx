import { useEffect, useState } from 'react'

function SheetEntryForm({ onSubmit }) {
  const [name, setName] = useState('')
  const [suffix, setSuffix] = useState('')
  const [frontFile, setFrontFile] = useState(null)
  const [backFile, setBackFile] = useState(null)
  const [frontPreview, setFrontPreview] = useState('')
  const [backPreview, setBackPreview] = useState('')

  useEffect(() => {
    if (!frontFile) {
      setFrontPreview('')
      return
    }
    const previewUrl = URL.createObjectURL(frontFile)
    setFrontPreview(previewUrl)
    return () => URL.revokeObjectURL(previewUrl)
  }, [frontFile])

  useEffect(() => {
    if (!backFile) {
      setBackPreview('')
      return
    }
    const previewUrl = URL.createObjectURL(backFile)
    setBackPreview(previewUrl)
    return () => URL.revokeObjectURL(previewUrl)
  }, [backFile])

  const handleSubmit = (event) => {
    event.preventDefault()
    if (!name.trim() || !frontFile || !backFile) return

    onSubmit({
      name: name.trim(),
      suffix: suffix.trim(),
      frontFileName: frontFile.name,
      backFileName: backFile.name,
      submittedAt: new Date().toISOString(),
    })

    setName('')
    setSuffix('')
    setFrontFile(null)
    setBackFile(null)
    setFrontPreview('')
    setBackPreview('')
  }

  return (
    <div>
      <h2>Sheet Entry Upload</h2>
      <p>Record a completed paper sheet entry by person name, suffix, and front/back images.</p>
      <form className="sheet-entry-form" onSubmit={handleSubmit}>
        <label htmlFor="entry-name">Person Name</label>
        <input
          id="entry-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Enter participant name"
        />

        <label htmlFor="entry-suffix">Entry Suffix</label>
        <input
          id="entry-suffix"
          value={suffix}
          onChange={(e) => setSuffix(e.target.value)}
          placeholder="Add suffix if multiple entries (e.g. #1, A, B)"
        />

        <label htmlFor="front-image">Front of Sheet</label>
        <input
          id="front-image"
          type="file"
          accept="image/*"
          onChange={(e) => setFrontFile(e.target.files?.[0] ?? null)}
        />

        <label htmlFor="back-image">Back of Sheet</label>
        <input
          id="back-image"
          type="file"
          accept="image/*"
          onChange={(e) => setBackFile(e.target.files?.[0] ?? null)}
        />

        <div className="sheet-preview-grid">
          {frontPreview && (
            <div className="sheet-preview-card">
              <strong>Front preview</strong>
              <img src={frontPreview} alt="Front sheet preview" />
            </div>
          )}
          {backPreview && (
            <div className="sheet-preview-card">
              <strong>Back preview</strong>
              <img src={backPreview} alt="Back sheet preview" />
            </div>
          )}
        </div>

        <button type="submit" disabled={!name.trim() || !frontFile || !backFile}>
          Save Sheet Entry
        </button>
      </form>
    </div>
  )
}

export default SheetEntryForm
