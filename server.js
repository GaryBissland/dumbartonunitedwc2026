require('dotenv').config()
const express = require('express')
const multer = require('multer')
const sqlite3 = require('sqlite3').verbose()
const path = require('path')
const fs = require('fs')

const app = express()
const PORT = process.env.PORT || 4000
const uploadDir = path.join(__dirname, 'uploads')
const dbFile = path.join(__dirname, 'sheet-entries.db')
const sampleMatches = require('./src/data/matches.json')

if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true })
}

const db = new sqlite3.Database(dbFile, (err) => {
  if (err) {
    console.error('Unable to open SQLite database:', err)
    process.exit(1)
  }
})

db.serialize(() => {
  db.run(
    `CREATE TABLE IF NOT EXISTS sheet_entries (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      frontFileName TEXT NOT NULL,
      backFileName TEXT NOT NULL,
      frontUrl TEXT NOT NULL,
      backUrl TEXT NOT NULL,
      submittedAt TEXT NOT NULL
    )`
  )

  db.run(
    `CREATE TABLE IF NOT EXISTS sheet_predictions (
      id TEXT PRIMARY KEY,
      entryId TEXT NOT NULL,
      name TEXT NOT NULL,
      matchId TEXT NOT NULL,
      round TEXT NOT NULL,
      homeScore INTEGER NOT NULL,
      awayScore INTEGER NOT NULL,
      extractedAt TEXT NOT NULL
    )`
  )

  db.run(
    `CREATE TABLE IF NOT EXISTS actual_match_results (
      matchId TEXT PRIMARY KEY,
      homeScore INTEGER NOT NULL,
      awayScore INTEGER NOT NULL,
      updatedAt TEXT NOT NULL
    )`
  )

  db.run(
    `CREATE TABLE IF NOT EXISTS actual_qualifiers (
      round TEXT NOT NULL,
      team TEXT NOT NULL,
      PRIMARY KEY (round, team)
    )`
  )

  db.run(
    `CREATE TABLE IF NOT EXISTS actual_top_scorers (
      id INTEGER PRIMARY KEY,
      scorer1 TEXT NOT NULL DEFAULT '',
      scorer2 TEXT NOT NULL DEFAULT '',
      scorer3 TEXT NOT NULL DEFAULT ''
    )`
  )

  db.run(
    `CREATE TABLE IF NOT EXISTS sheet_qualifiers (
      id TEXT PRIMARY KEY,
      entryId TEXT NOT NULL,
      name TEXT NOT NULL,
      round TEXT NOT NULL,
      team TEXT NOT NULL,
      extractedAt TEXT NOT NULL
    )`
  )

  db.run(
    `CREATE TABLE IF NOT EXISTS sheet_top_scorers (
      id TEXT PRIMARY KEY,
      entryId TEXT NOT NULL,
      name TEXT NOT NULL,
      scorer1 TEXT NOT NULL,
      scorer2 TEXT NOT NULL,
      scorer3 TEXT NOT NULL,
      extractedAt TEXT NOT NULL
    )`
  )
})

const storage = multer.diskStorage({
  destination: uploadDir,
  filename: (req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9.\-_]/g, '_')
    cb(null, `uploaded-${Date.now()}-${Math.random().toString(36).slice(2)}-${safeName}`)
  },
})
const upload = multer({ storage })

app.use(express.json())

function normalizeTeamName(value) {
  return value.toString().trim().toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ')
}

function findMatchByTeams(homeTeam, awayTeam) {
  const homeNorm = normalizeTeamName(homeTeam)
  const awayNorm = normalizeTeamName(awayTeam)
  return (
    sampleMatches.find((m) => normalizeTeamName(m.home) === homeNorm && normalizeTeamName(m.away) === awayNorm) ||
    sampleMatches.find((m) => normalizeTeamName(m.home).includes(homeNorm) && normalizeTeamName(m.away).includes(awayNorm)) ||
    sampleMatches.find((m) => normalizeTeamName(m.home).startsWith(homeNorm) && normalizeTeamName(m.away).startsWith(awayNorm))
  )
}

function extractPredictionsFromText(text, name, entryId) {
  // Split preserving blank lines so we can do line-index lookahead
  const lines = text.replace(/\r/g, '\n').split('\n').map((l) => l.trim()).filter(Boolean)
  const predictions = []
  const usedMatchIds = new Set()

  function pushPrediction(m, hs, as_) {
    if (m && !usedMatchIds.has(m.id)) {
      usedMatchIds.add(m.id)
      predictions.push({ id: `${entryId}-${m.id}`, entryId, name, matchId: m.id, round: m.stage, homeScore: hs, awayScore: as_, extractedAt: new Date().toISOString() })
    }
  }

  function stripDate(line) {
    return line
      .replace(/^\d{1,2}\s+[A-Za-z]+\s+\d{1,2}\.?\d*\s*[ap]m\s*/i, '')
      .replace(/^\d{1,2}\.?\d*\s*[ap]m\s*/i, '')
      .trim()
  }

  function isDateOrHeader(line) {
    return /^\d{1,2}\s+[A-Za-z]/.test(line) ||
      /^\d{1,2}\.?\d*\s*[ap]m/i.test(line) ||
      /^(group|score|pts|round|last|choose|finalists|winner|golden|total|name|world)/i.test(line)
  }

  // Normalise common OCR digit/letter confusions before score parsing
  function normDigits(s) {
    return s.replace(/[Oo]/g, '0').replace(/[Il|]/g, '1')
  }

  // Parse a score string: "20"→[2,0], "0 2"→[0,2], "2-0"→[2,0]. Tolerates I→1, O→0.
  function parseScore(s) {
    const n = normDigits(s)
    const two = n.match(/^([0-9])([0-9])$/)
    if (two) return [+two[1], +two[2]]
    const spaced = n.match(/^([0-9])\s*[-:]\s*([0-9])$/) || n.match(/^([0-9])\s+([0-9])$/)
    if (spaced) return [+spaced[1], +spaced[2]]
    return null
  }

  // Return the digit value of a single-char token after normalisation, or null
  function singleDigit(s) {
    const n = normDigits(s)
    return /^[0-9]$/.test(n) ? +n : null
  }

  // Regex to detect a "X V Y" match line (with optional inline score at the end)
  const vRe = /^(.+?)\s+[Vv]\s+(.+?)(?:\s+([0-9])\s+([0-9]))?$/

  for (let i = 0; i < lines.length; i++) {
    const clean = stripDate(lines[i])
    const vm = clean.match(vRe)
    if (!vm) continue

    const rawHome = vm[1].trim()
    const rawAway = vm[2].trim()

    // Skip garbage lines where team name capture is too short or too long
    if (rawHome.length < 2 || rawAway.length < 2 || rawHome.length > 50 || rawAway.length > 50) continue

    let hs, as_

    if (vm[3] !== undefined) {
      // Score is inline at end of the match line
      hs = +vm[3]; as_ = +vm[4]
    } else {
      // Look ahead for a score, handling:
      //   "20" / "0 2" / "0-2"  → single line
      //   "2" then "0"          → two consecutive single-digit lines
      //   "I", "O"              → normalised to "1", "0"
      let found = false
      let pendingSingle = null

      for (let j = i + 1; j <= Math.min(i + 7, lines.length - 1); j++) {
        const nl = lines[j]

        if (isDateOrHeader(nl)) {
          // A date line that also embeds a match (e.g. "18 June 11pm Canada V Qatar") stops us
          if (/\s+[Vv]\s+/.test(stripDate(nl))) { pendingSingle = null; break }
          continue // plain date lines don't reset pending single
        }

        // Another match line stops us
        if (/\s+[Vv]\s+/.test(stripDate(nl))) { pendingSingle = null; break }

        // Full 2-char or spaced score (with OCR normalisation)
        const sc = parseScore(nl)
        if (sc) { hs = sc[0]; as_ = sc[1]; found = true; break }

        // Single digit (or normalised look-alike) — accumulate; two in a row = score
        const d = singleDigit(nl)
        if (d !== null) {
          if (pendingSingle !== null) { hs = pendingSingle; as_ = d; found = true; break }
          pendingSingle = d
        } else {
          pendingSingle = null // non-digit noise resets
        }
      }
      if (!found) continue
    }

    let m = findMatchByTeams(rawHome, rawAway)
    if (m) {
      pushPrediction(m, hs, as_)
    } else {
      m = findMatchByTeams(rawAway, rawHome)
      if (m) pushPrediction(m, as_, hs)
    }
  }

  return predictions
}

async function extractWithClaude(imagePath) {
  const Anthropic = require('@anthropic-ai/sdk')
  const apiKey = process.env.ANTHROPIC_API_KEY
  if (!apiKey) throw new Error('ANTHROPIC_API_KEY not set in .env')

  const client = new Anthropic({ apiKey })
  const ext = path.extname(imagePath).toLowerCase()
  const mediaType = ext === '.png' ? 'image/png' : 'image/jpeg'
  const imageBase64 = fs.readFileSync(imagePath).toString('base64')

  const message = await client.messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 2048,
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'image',
            source: { type: 'base64', media_type: mediaType, data: imageBase64 },
          },
          {
            type: 'text',
            text: `This is a World Cup 2026 prediction sheet. It is a table where each row contains TWO matches side by side:

date | Team A V Team B | homeScore | awayScore | pts | date | Team C V Team D | homeScore | awayScore | pts

The "pts" columns are dark grey — ignore them. The score cells contain single handwritten digits 0–9.

Extract every match prediction visible on this sheet. Return ONLY a valid JSON array, no other text:
[{"home":"Team A","away":"Team B","homeScore":2,"awayScore":1},...]

Rules:
- Use the team names exactly as written on the sheet
- Scores are integers 0–9
- If a character in a score cell looks like the letter I or l, treat it as the digit 1
- If it looks like the letter O, treat it as the digit 0
- Include every match you can see, even if only partially legible`,
          },
        ],
      },
    ],
  })

  const raw = message.content[0]?.text ?? ''
  console.log('Claude response for', path.basename(imagePath), ':\n', raw)
  const jsonMatch = raw.match(/\[[\s\S]*\]/)
  if (!jsonMatch) return []
  try {
    return JSON.parse(jsonMatch[0])
  } catch {
    console.error('Failed to parse Claude JSON response')
    return []
  }
}

async function extractBackSheetWithClaude(imagePath) {
  const Anthropic = require('@anthropic-ai/sdk')
  const apiKey = process.env.ANTHROPIC_API_KEY
  if (!apiKey) throw new Error('ANTHROPIC_API_KEY not set in .env')

  const client = new Anthropic({ apiKey })
  const ext = path.extname(imagePath).toLowerCase()
  const mediaType = ext === '.png' ? 'image/png' : 'image/jpeg'
  const imageBase64 = fs.readFileSync(imagePath).toString('base64')

  const message = await client.messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 2048,
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'image',
            source: { type: 'base64', media_type: mediaType, data: imageBase64 },
          },
          {
            type: 'text',
            text: `This is the back of a World Cup 2026 prediction sheet. It has two sections:

SECTION 1 — KNOCKOUT STAGE PICKS:
The participant has written which teams they predict will reach each knockout round:
- "Last 32" / "Round of 32": 32 teams that advance from the group stage
- "Last 16": 16 teams
- "Last 8" / "Quarter-finals": 8 teams
- "Last 4" / "Semi-finals": 4 teams
- "Last 2" / "Final": 2 finalists
- "Winner": 1 champion

SECTION 2 — TOP SCORERS:
3 player names predicted to be the tournament's top goalscorers.

Return ONLY a valid JSON object, no other text:
{
  "qualifiers": {
    "Round of 32": ["Team1", "Team2"],
    "Last 16": ["Team1"],
    "Quarter-finals": ["Team1"],
    "Semi-finals": ["Team1"],
    "Final": ["Team1", "Team2"],
    "Winner": ["Team1"]
  },
  "topScorers": ["Player1", "Player2", "Player3"]
}

Rules:
- Use team and player names exactly as written on the sheet
- Each round's value must be an array (even Winner)
- If a section is blank or illegible, use an empty array
- Include every name you can read`,
          },
        ],
      },
    ],
  })

  const raw = message.content[0]?.text ?? ''
  console.log('Claude back-sheet response for', path.basename(imagePath), ':\n', raw)
  const jsonMatch = raw.match(/\{[\s\S]*\}/)
  if (!jsonMatch) return { qualifiers: {}, topScorers: [] }
  try {
    return JSON.parse(jsonMatch[0])
  } catch {
    console.error('Failed to parse Claude back-sheet JSON')
    return { qualifiers: {}, topScorers: [] }
  }
}

async function extractPredictions(imagePaths, name, entryId) {
  const usedMatchIds = new Set()
  const predictions = []

  for (const imagePath of imagePaths) {
    const items = await extractWithClaude(imagePath)
    console.log(`Claude extracted ${items.length} items from`, path.basename(imagePath))

    for (const item of items) {
      if (typeof item.homeScore !== 'number' || typeof item.awayScore !== 'number') continue
      if (!item.home || !item.away) continue

      let match = findMatchByTeams(item.home, item.away)
      let homeScore = item.homeScore
      let awayScore = item.awayScore

      if (!match) {
        match = findMatchByTeams(item.away, item.home)
        if (match) { homeScore = item.awayScore; awayScore = item.homeScore }
      }

      if (!match || usedMatchIds.has(match.id)) continue
      usedMatchIds.add(match.id)

      predictions.push({
        id: `${entryId}-${match.id}`,
        entryId,
        name,
        matchId: match.id,
        round: match.stage,
        homeScore,
        awayScore,
        extractedAt: new Date().toISOString(),
      })
    }
  }

  return predictions
}

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' })
})

app.get('/api/sheet-entries', (req, res) => {
  db.all('SELECT * FROM sheet_entries ORDER BY submittedAt DESC', (err, rows) => {
    if (err) {
      console.error('Error reading sheet entries:', err)
      return res.status(500).json({ error: 'Unable to read sheet entries' })
    }
    res.json(rows)
  })
})

app.get('/api/predictions', (req, res) => {
  db.all('SELECT * FROM sheet_predictions ORDER BY extractedAt DESC', (err, rows) => {
    if (err) {
      console.error('Error reading predictions:', err)
      return res.status(500).json({ error: 'Unable to read predictions' })
    }
    res.json(rows)
  })
})

// Debug endpoint: provide ?file=<uploaded-file-name> to run Claude extraction
app.get('/api/debug-ocr', async (req, res) => {
  const file = req.query.file
  if (!file) return res.status(400).json({ error: 'file query parameter is required' })

  const fullPath = path.join(uploadDir, path.basename(file))
  if (!fs.existsSync(fullPath)) return res.status(404).json({ error: 'file not found' })

  try {
    const items = await extractWithClaude(fullPath)
    const predictions = []
    const usedMatchIds = new Set()
    for (const item of items) {
      if (typeof item.homeScore !== 'number' || typeof item.awayScore !== 'number') continue
      if (!item.home || !item.away) continue
      let match = findMatchByTeams(item.home, item.away)
      let hs = item.homeScore, as_ = item.awayScore
      if (!match) { match = findMatchByTeams(item.away, item.home); if (match) { hs = item.awayScore; as_ = item.homeScore } }
      if (!match || usedMatchIds.has(match.id)) continue
      usedMatchIds.add(match.id)
      predictions.push({ matchId: match.id, round: match.stage, home: match.home, away: match.away, homeScore: hs, awayScore: as_ })
    }
    return res.json({ file: path.basename(file), claudeItems: items, predictions })
  } catch (err) {
    console.error('Extraction failed:', err)
    return res.status(500).json({ error: 'Extraction failed', details: String(err) })
  }
})

app.post('/api/sheet-entries', upload.fields([
  { name: 'frontFile', maxCount: 1 },
  { name: 'backFile', maxCount: 1 },
]), (req, res) => {
  const { name } = req.body
  const frontFile = req.files?.frontFile?.[0]
  const backFile = req.files?.backFile?.[0]

  if (!name || !frontFile || !backFile) {
    return res.status(400).json({ error: 'Name, frontFile, and backFile are required.' })
  }

  const id = `${name.trim()}-${Date.now()}`
  const submittedAt = new Date().toISOString()
  const entry = {
    id,
    name: name.trim(),
    frontFileName: frontFile.originalname,
    backFileName: backFile.originalname,
    frontUrl: `/uploads/${path.basename(frontFile.path)}`,
    backUrl: `/uploads/${path.basename(backFile.path)}`,
    submittedAt,
  }

  db.run(
    `INSERT INTO sheet_entries (id, name, frontFileName, backFileName, frontUrl, backUrl, submittedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [entry.id, entry.name, entry.frontFileName, entry.backFileName, entry.frontUrl, entry.backUrl, entry.submittedAt],
    async (err) => {
      if (err) {
        console.error('Error saving sheet entry:', err)
        return res.status(500).json({ error: 'Unable to save sheet entry' })
      }

      let predictions = []
      let qualifierRows = []
      let topScorerRow = null
      const now = new Date().toISOString()

      try {
        console.log('Extracting score predictions (front sheet) for entry', entry.id)
        predictions = await extractPredictions([frontFile.path], entry.name, entry.id)

        if (predictions.length > 0) {
          const insert = db.prepare(
            `INSERT INTO sheet_predictions (id, entryId, name, matchId, round, homeScore, awayScore, extractedAt)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          )
          predictions.forEach((p) => {
            insert.run(p.id, p.entryId, p.name, p.matchId, p.round, p.homeScore, p.awayScore, p.extractedAt)
          })
          insert.finalize()
        }
      } catch (err) {
        console.error('Score prediction extraction failed:', err)
      }

      try {
        console.log('Extracting knockout/top-scorer picks (back sheet) for entry', entry.id)
        const backData = await extractBackSheetWithClaude(backFile.path)
        const knockoutRounds = ['Round of 32', 'Last 16', 'Quarter-finals', 'Semi-finals', 'Final', 'Winner']

        knockoutRounds.forEach((round) => {
          const teams = Array.isArray(backData.qualifiers?.[round]) ? backData.qualifiers[round] : []
          teams.forEach((team) => {
            if (team && typeof team === 'string') {
              qualifierRows.push({
                id: `${entry.id}-${round}-${team}`,
                entryId: entry.id,
                name: entry.name,
                round,
                team: team.trim(),
                extractedAt: now,
              })
            }
          })
        })

        if (qualifierRows.length > 0) {
          const insert = db.prepare(
            `INSERT OR REPLACE INTO sheet_qualifiers (id, entryId, name, round, team, extractedAt)
             VALUES (?, ?, ?, ?, ?, ?)`
          )
          qualifierRows.forEach((q) => insert.run(q.id, q.entryId, q.name, q.round, q.team, q.extractedAt))
          insert.finalize()
        }

        const scorers = Array.isArray(backData.topScorers) ? backData.topScorers.filter(Boolean) : []
        if (scorers.length > 0) {
          topScorerRow = {
            id: entry.id,
            entryId: entry.id,
            name: entry.name,
            scorer1: scorers[0] || '',
            scorer2: scorers[1] || '',
            scorer3: scorers[2] || '',
            extractedAt: now,
          }
          db.run(
            `INSERT OR REPLACE INTO sheet_top_scorers (id, entryId, name, scorer1, scorer2, scorer3, extractedAt)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [topScorerRow.id, topScorerRow.entryId, topScorerRow.name, topScorerRow.scorer1, topScorerRow.scorer2, topScorerRow.scorer3, topScorerRow.extractedAt]
          )
        }
      } catch (err) {
        console.error('Back-sheet extraction failed:', err)
      }

      res.json({ entry, predictions, qualifiers: qualifierRows, topScorers: topScorerRow })
    }
  )
})

app.post('/api/predictions/bulk-upsert', (req, res) => {
  const { predictions } = req.body
  if (!Array.isArray(predictions) || predictions.length === 0) {
    return res.status(400).json({ error: 'predictions array required' })
  }

  const stmt = db.prepare(
    `INSERT INTO sheet_predictions (id, entryId, name, matchId, round, homeScore, awayScore, extractedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET homeScore=excluded.homeScore, awayScore=excluded.awayScore, extractedAt=excluded.extractedAt`
  )

  const errors = []
  predictions.forEach((p) => {
    const id = `${p.entryId}-${p.matchId}`
    stmt.run(id, p.entryId, p.name, p.matchId, p.round, p.homeScore, p.awayScore, new Date().toISOString(), (err) => {
      if (err) errors.push(err.message)
    })
  })

  stmt.finalize((err) => {
    if (err) return res.status(500).json({ error: 'Failed to save predictions', details: err.message })
    if (errors.length > 0) return res.status(500).json({ error: 'Some predictions failed', details: errors })
    res.json({ saved: predictions.length })
  })
})

app.get('/api/actual-results', (req, res) => {
  db.all('SELECT * FROM actual_match_results', (err, rows) => {
    if (err) return res.status(500).json({ error: 'Unable to read actual results' })
    res.json(rows)
  })
})

app.post('/api/actual-results/bulk-upsert', (req, res) => {
  const { results } = req.body
  if (!Array.isArray(results) || results.length === 0) {
    return res.status(400).json({ error: 'results array required' })
  }
  const now = new Date().toISOString()
  const stmt = db.prepare(
    `INSERT OR REPLACE INTO actual_match_results (matchId, homeScore, awayScore, updatedAt) VALUES (?, ?, ?, ?)`
  )
  results.forEach((r) => stmt.run(r.matchId, r.homeScore, r.awayScore, now))
  stmt.finalize((err) => {
    if (err) return res.status(500).json({ error: 'Failed to save results' })
    res.json({ saved: results.length })
  })
})

app.get('/api/actual-qualifiers', (req, res) => {
  db.all('SELECT round, team FROM actual_qualifiers ORDER BY round, team', (err, rows) => {
    if (err) return res.status(500).json({ error: 'Unable to read actual qualifiers' })
    res.json(rows)
  })
})

app.post('/api/actual-qualifiers/save', (req, res) => {
  const { qualifiers } = req.body
  if (!Array.isArray(qualifiers)) return res.status(400).json({ error: 'qualifiers array required' })

  db.run('DELETE FROM actual_qualifiers', (delErr) => {
    if (delErr) return res.status(500).json({ error: 'Failed to clear qualifiers' })
    if (qualifiers.length === 0) return res.json({ saved: 0 })

    const stmt = db.prepare(`INSERT INTO actual_qualifiers (round, team) VALUES (?, ?)`)
    qualifiers.forEach((q) => stmt.run(q.round, q.team))
    stmt.finalize((err) => {
      if (err) return res.status(500).json({ error: 'Failed to save qualifiers' })
      res.json({ saved: qualifiers.length })
    })
  })
})

app.get('/api/actual-top-scorers', (req, res) => {
  db.get('SELECT scorer1, scorer2, scorer3 FROM actual_top_scorers WHERE id = 1', (err, row) => {
    if (err) return res.status(500).json({ error: 'Unable to read top scorers' })
    res.json(row || null)
  })
})

app.post('/api/actual-top-scorers/save', (req, res) => {
  const { scorer1, scorer2, scorer3 } = req.body
  db.run(
    `INSERT OR REPLACE INTO actual_top_scorers (id, scorer1, scorer2, scorer3) VALUES (1, ?, ?, ?)`,
    [scorer1 || '', scorer2 || '', scorer3 || ''],
    (err) => {
      if (err) return res.status(500).json({ error: 'Failed to save top scorers' })
      res.json({ saved: true })
    }
  )
})

app.get('/api/sheet-qualifiers', (req, res) => {
  db.all('SELECT * FROM sheet_qualifiers ORDER BY entryId, round, team', (err, rows) => {
    if (err) return res.status(500).json({ error: 'Unable to read qualifiers' })
    res.json(rows)
  })
})

app.get('/api/sheet-top-scorers', (req, res) => {
  db.all('SELECT * FROM sheet_top_scorers ORDER BY entryId', (err, rows) => {
    if (err) return res.status(500).json({ error: 'Unable to read top scorers' })
    res.json(rows)
  })
})

app.post('/api/sheet-qualifiers/bulk-upsert', (req, res) => {
  const { entryId, name, qualifiers } = req.body
  if (!entryId || !Array.isArray(qualifiers)) {
    return res.status(400).json({ error: 'entryId and qualifiers array required' })
  }

  const now = new Date().toISOString()
  db.run('DELETE FROM sheet_qualifiers WHERE entryId = ?', [entryId], (delErr) => {
    if (delErr) return res.status(500).json({ error: 'Failed to clear existing qualifiers' })
    if (qualifiers.length === 0) return res.json({ saved: 0 })

    const stmt = db.prepare(
      `INSERT INTO sheet_qualifiers (id, entryId, name, round, team, extractedAt) VALUES (?, ?, ?, ?, ?, ?)`
    )
    qualifiers.forEach((q) => {
      stmt.run(`${entryId}-${q.round}-${q.team}`, entryId, name, q.round, q.team, now)
    })
    stmt.finalize((err) => {
      if (err) return res.status(500).json({ error: 'Failed to save qualifiers' })
      res.json({ saved: qualifiers.length })
    })
  })
})

app.post('/api/sheet-top-scorers/upsert', (req, res) => {
  const { entryId, name, scorer1, scorer2, scorer3 } = req.body
  if (!entryId) return res.status(400).json({ error: 'entryId required' })

  const now = new Date().toISOString()
  db.run(
    `INSERT OR REPLACE INTO sheet_top_scorers (id, entryId, name, scorer1, scorer2, scorer3, extractedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [entryId, entryId, name, scorer1 || '', scorer2 || '', scorer3 || '', now],
    (err) => {
      if (err) return res.status(500).json({ error: 'Failed to save top scorers' })
      res.json({ saved: 1 })
    }
  )
})

app.use('/uploads', express.static(uploadDir))

app.listen(PORT, () => {
  console.log(`Local SQLite backend running at http://localhost:${PORT}`)
})
