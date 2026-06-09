require('dotenv').config()
const express = require('express')
const multer = require('multer')
const path = require('path')
const { createClient } = require('@libsql/client')

const app = express()
const PORT = process.env.PORT || 4000
const sampleMatches = require('./src/data/matches.json')

// Works with Turso remote (libsql://...) and local SQLite (file:...)
const db = createClient({
  url: process.env.TURSO_DATABASE_URL || 'file:sheet-entries.db',
  authToken: process.env.TURSO_AUTH_TOKEN || undefined,
})

async function initDb() {
  const tables = [
    `CREATE TABLE IF NOT EXISTS sheet_entries (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      frontFileName TEXT NOT NULL,
      backFileName TEXT NOT NULL,
      frontUrl TEXT NOT NULL,
      backUrl TEXT NOT NULL,
      submittedAt TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS sheet_predictions (
      id TEXT PRIMARY KEY,
      entryId TEXT NOT NULL,
      name TEXT NOT NULL,
      matchId TEXT NOT NULL,
      round TEXT NOT NULL,
      homeScore INTEGER NOT NULL,
      awayScore INTEGER NOT NULL,
      extractedAt TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS sheet_qualifiers (
      id TEXT PRIMARY KEY,
      entryId TEXT NOT NULL,
      name TEXT NOT NULL,
      round TEXT NOT NULL,
      team TEXT NOT NULL,
      extractedAt TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS sheet_top_scorers (
      id TEXT PRIMARY KEY,
      entryId TEXT NOT NULL,
      name TEXT NOT NULL,
      scorer1 TEXT NOT NULL,
      scorer2 TEXT NOT NULL,
      scorer3 TEXT NOT NULL,
      extractedAt TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS sheet_images (
      id TEXT PRIMARY KEY,
      data TEXT NOT NULL,
      contentType TEXT NOT NULL,
      createdAt TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS actual_match_results (
      matchId TEXT PRIMARY KEY,
      homeScore INTEGER NOT NULL,
      awayScore INTEGER NOT NULL,
      updatedAt TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS actual_qualifiers (
      round TEXT NOT NULL,
      team TEXT NOT NULL,
      PRIMARY KEY (round, team)
    )`,
    `CREATE TABLE IF NOT EXISTS actual_top_scorers (
      id INTEGER PRIMARY KEY,
      scorer1 TEXT NOT NULL DEFAULT '',
      scorer2 TEXT NOT NULL DEFAULT '',
      scorer3 TEXT NOT NULL DEFAULT ''
    )`,
  ]
  for (const sql of tables) {
    await db.execute(sql)
  }
}

// Memory storage — no local disk writes, works in serverless and locally
const upload = multer({ storage: multer.memoryStorage() })

app.use(express.json({ limit: '10mb' }))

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

async function extractWithClaude(imageBuffer, mediaType) {
  const Anthropic = require('@anthropic-ai/sdk')
  const apiKey = process.env.ANTHROPIC_API_KEY
  if (!apiKey) throw new Error('ANTHROPIC_API_KEY not set in environment')

  const client = new Anthropic({ apiKey })
  const imageBase64 = imageBuffer.toString('base64')

  const message = await client.messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 2048,
    messages: [
      {
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: mediaType, data: imageBase64 } },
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
  console.log('Claude front-sheet response:\n', raw)
  const jsonMatch = raw.match(/\[[\s\S]*\]/)
  if (!jsonMatch) return []
  try { return JSON.parse(jsonMatch[0]) }
  catch { return [] }
}

async function extractBackSheetWithClaude(imageBuffer, mediaType) {
  const Anthropic = require('@anthropic-ai/sdk')
  const apiKey = process.env.ANTHROPIC_API_KEY
  if (!apiKey) throw new Error('ANTHROPIC_API_KEY not set in environment')

  const client = new Anthropic({ apiKey })
  const imageBase64 = imageBuffer.toString('base64')

  const message = await client.messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 2048,
    messages: [
      {
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: mediaType, data: imageBase64 } },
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
  console.log('Claude back-sheet response:\n', raw)
  const jsonMatch = raw.match(/\{[\s\S]*\}/)
  if (!jsonMatch) return { qualifiers: {}, topScorers: [] }
  try { return JSON.parse(jsonMatch[0]) }
  catch { return { qualifiers: {}, topScorers: [] } }
}

async function extractPredictions(imageFiles, name, entryId) {
  const usedMatchIds = new Set()
  const predictions = []

  for (const { buffer, mediaType } of imageFiles) {
    const items = await extractWithClaude(buffer, mediaType)
    console.log(`Claude extracted ${items.length} items`)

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

// ─── Routes ──────────────────────────────────────────────────────────────────

app.get('/api/health', (req, res) => res.json({ status: 'ok' }))

app.get('/api/uploads/:id', async (req, res) => {
  try {
    const result = await db.execute({
      sql: 'SELECT data, contentType FROM sheet_images WHERE id = ?',
      args: [req.params.id],
    })
    if (!result.rows.length) return res.status(404).send('Not found')
    const row = result.rows[0]
    res.setHeader('Content-Type', row.contentType)
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
    res.send(Buffer.from(row.data, 'base64'))
  } catch (err) {
    res.status(500).send('Error reading image')
  }
})

app.get('/api/sheet-entries', async (req, res) => {
  try {
    const result = await db.execute('SELECT * FROM sheet_entries ORDER BY submittedAt DESC')
    res.json(result.rows)
  } catch (err) {
    console.error('Error reading sheet entries:', err)
    res.status(500).json({ error: 'Unable to read sheet entries' })
  }
})

app.get('/api/predictions', async (req, res) => {
  try {
    const result = await db.execute('SELECT * FROM sheet_predictions ORDER BY extractedAt DESC')
    res.json(result.rows)
  } catch (err) {
    console.error('Error reading predictions:', err)
    res.status(500).json({ error: 'Unable to read predictions' })
  }
})

app.get('/api/debug-ocr', async (req, res) => {
  const { imageId } = req.query
  if (!imageId) return res.status(400).json({ error: 'imageId query parameter is required' })
  try {
    const imgResult = await db.execute({
      sql: 'SELECT data, contentType FROM sheet_images WHERE id = ?',
      args: [imageId],
    })
    if (!imgResult.rows.length) return res.status(404).json({ error: 'image not found' })
    const row = imgResult.rows[0]
    const buffer = Buffer.from(row.data, 'base64')
    const items = await extractWithClaude(buffer, row.contentType)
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
    return res.json({ imageId, claudeItems: items, predictions })
  } catch (err) {
    console.error('Extraction failed:', err)
    return res.status(500).json({ error: 'Extraction failed', details: String(err) })
  }
})

app.post('/api/sheet-entries', upload.fields([
  { name: 'frontFile', maxCount: 1 },
  { name: 'backFile', maxCount: 1 },
]), async (req, res) => {
  try {
    const { name } = req.body
    const frontFile = req.files?.frontFile?.[0]
    const backFile = req.files?.backFile?.[0]

    if (!name || !frontFile || !backFile) {
      return res.status(400).json({ error: 'Name, frontFile, and backFile are required.' })
    }

    const now = new Date().toISOString()
    const ts = Date.now()
    const id = `${name.trim()}-${ts}`
    const frontImageId = `img-${ts}-front`
    const backImageId = `img-${ts}-back`

    await db.batch([
      {
        sql: 'INSERT INTO sheet_images (id, data, contentType, createdAt) VALUES (?, ?, ?, ?)',
        args: [frontImageId, frontFile.buffer.toString('base64'), frontFile.mimetype, now],
      },
      {
        sql: 'INSERT INTO sheet_images (id, data, contentType, createdAt) VALUES (?, ?, ?, ?)',
        args: [backImageId, backFile.buffer.toString('base64'), backFile.mimetype, now],
      },
    ], 'write')

    const entry = {
      id,
      name: name.trim(),
      frontFileName: frontFile.originalname,
      backFileName: backFile.originalname,
      frontUrl: `/api/uploads/${frontImageId}`,
      backUrl: `/api/uploads/${backImageId}`,
      submittedAt: now,
    }

    await db.execute({
      sql: `INSERT INTO sheet_entries (id, name, frontFileName, backFileName, frontUrl, backUrl, submittedAt) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      args: [entry.id, entry.name, entry.frontFileName, entry.backFileName, entry.frontUrl, entry.backUrl, entry.submittedAt],
    })

    let predictions = []
    let qualifierRows = []
    let topScorerRow = null

    try {
      console.log('Extracting score predictions (front sheet) for entry', entry.id)
      predictions = await extractPredictions(
        [{ buffer: frontFile.buffer, mediaType: frontFile.mimetype }],
        entry.name,
        entry.id
      )
      if (predictions.length > 0) {
        await db.batch(
          predictions.map((p) => ({
            sql: 'INSERT INTO sheet_predictions (id, entryId, name, matchId, round, homeScore, awayScore, extractedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            args: [p.id, p.entryId, p.name, p.matchId, p.round, p.homeScore, p.awayScore, p.extractedAt],
          })),
          'write'
        )
      }
    } catch (err) {
      console.error('Score prediction extraction failed:', err)
    }

    try {
      console.log('Extracting knockout/top-scorer picks (back sheet) for entry', entry.id)
      const backData = await extractBackSheetWithClaude(backFile.buffer, backFile.mimetype)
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
        await db.batch(
          qualifierRows.map((q) => ({
            sql: 'INSERT OR REPLACE INTO sheet_qualifiers (id, entryId, name, round, team, extractedAt) VALUES (?, ?, ?, ?, ?, ?)',
            args: [q.id, q.entryId, q.name, q.round, q.team, q.extractedAt],
          })),
          'write'
        )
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
        await db.execute({
          sql: 'INSERT OR REPLACE INTO sheet_top_scorers (id, entryId, name, scorer1, scorer2, scorer3, extractedAt) VALUES (?, ?, ?, ?, ?, ?, ?)',
          args: [topScorerRow.id, topScorerRow.entryId, topScorerRow.name, topScorerRow.scorer1, topScorerRow.scorer2, topScorerRow.scorer3, topScorerRow.extractedAt],
        })
      }
    } catch (err) {
      console.error('Back-sheet extraction failed:', err)
    }

    res.json({ entry, predictions, qualifiers: qualifierRows, topScorers: topScorerRow })
  } catch (err) {
    console.error('Error saving sheet entry:', err)
    res.status(500).json({ error: 'Unable to save sheet entry' })
  }
})

app.post('/api/predictions/bulk-upsert', async (req, res) => {
  const { predictions } = req.body
  if (!Array.isArray(predictions) || predictions.length === 0) {
    return res.status(400).json({ error: 'predictions array required' })
  }
  const now = new Date().toISOString()
  try {
    await db.batch(
      predictions.map((p) => ({
        sql: `INSERT INTO sheet_predictions (id, entryId, name, matchId, round, homeScore, awayScore, extractedAt)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)
              ON CONFLICT(id) DO UPDATE SET homeScore=excluded.homeScore, awayScore=excluded.awayScore, extractedAt=excluded.extractedAt`,
        args: [`${p.entryId}-${p.matchId}`, p.entryId, p.name, p.matchId, p.round, p.homeScore, p.awayScore, now],
      })),
      'write'
    )
    res.json({ saved: predictions.length })
  } catch (err) {
    res.status(500).json({ error: 'Failed to save predictions', details: String(err) })
  }
})

app.get('/api/actual-results', async (req, res) => {
  try {
    const result = await db.execute('SELECT * FROM actual_match_results')
    res.json(result.rows)
  } catch (err) {
    res.status(500).json({ error: 'Unable to read actual results' })
  }
})

app.post('/api/actual-results/bulk-upsert', async (req, res) => {
  const { results } = req.body
  if (!Array.isArray(results) || results.length === 0) {
    return res.status(400).json({ error: 'results array required' })
  }
  const now = new Date().toISOString()
  try {
    await db.batch(
      results.map((r) => ({
        sql: 'INSERT OR REPLACE INTO actual_match_results (matchId, homeScore, awayScore, updatedAt) VALUES (?, ?, ?, ?)',
        args: [r.matchId, r.homeScore, r.awayScore, now],
      })),
      'write'
    )
    res.json({ saved: results.length })
  } catch (err) {
    res.status(500).json({ error: 'Failed to save results' })
  }
})

app.get('/api/actual-qualifiers', async (req, res) => {
  try {
    const result = await db.execute('SELECT round, team FROM actual_qualifiers ORDER BY round, team')
    res.json(result.rows)
  } catch (err) {
    res.status(500).json({ error: 'Unable to read actual qualifiers' })
  }
})

app.post('/api/actual-qualifiers/save', async (req, res) => {
  const { qualifiers } = req.body
  if (!Array.isArray(qualifiers)) return res.status(400).json({ error: 'qualifiers array required' })
  try {
    const ops = [{ sql: 'DELETE FROM actual_qualifiers', args: [] }]
    qualifiers.forEach((q) => ops.push({
      sql: 'INSERT INTO actual_qualifiers (round, team) VALUES (?, ?)',
      args: [q.round, q.team],
    }))
    await db.batch(ops, 'write')
    res.json({ saved: qualifiers.length })
  } catch (err) {
    res.status(500).json({ error: 'Failed to save qualifiers' })
  }
})

app.get('/api/actual-top-scorers', async (req, res) => {
  try {
    const result = await db.execute('SELECT scorer1, scorer2, scorer3 FROM actual_top_scorers WHERE id = 1')
    res.json(result.rows[0] || null)
  } catch (err) {
    res.status(500).json({ error: 'Unable to read top scorers' })
  }
})

app.post('/api/actual-top-scorers/save', async (req, res) => {
  const { scorer1, scorer2, scorer3 } = req.body
  try {
    await db.execute({
      sql: 'INSERT OR REPLACE INTO actual_top_scorers (id, scorer1, scorer2, scorer3) VALUES (1, ?, ?, ?)',
      args: [scorer1 || '', scorer2 || '', scorer3 || ''],
    })
    res.json({ saved: true })
  } catch (err) {
    res.status(500).json({ error: 'Failed to save top scorers' })
  }
})

app.get('/api/sheet-qualifiers', async (req, res) => {
  try {
    const result = await db.execute('SELECT * FROM sheet_qualifiers ORDER BY entryId, round, team')
    res.json(result.rows)
  } catch (err) {
    res.status(500).json({ error: 'Unable to read qualifiers' })
  }
})

app.get('/api/sheet-top-scorers', async (req, res) => {
  try {
    const result = await db.execute('SELECT * FROM sheet_top_scorers ORDER BY entryId')
    res.json(result.rows)
  } catch (err) {
    res.status(500).json({ error: 'Unable to read top scorers' })
  }
})

app.post('/api/sheet-qualifiers/bulk-upsert', async (req, res) => {
  const { entryId, name, qualifiers } = req.body
  if (!entryId || !Array.isArray(qualifiers)) {
    return res.status(400).json({ error: 'entryId and qualifiers array required' })
  }
  const now = new Date().toISOString()
  try {
    const ops = [{ sql: 'DELETE FROM sheet_qualifiers WHERE entryId = ?', args: [entryId] }]
    qualifiers.forEach((q) => ops.push({
      sql: 'INSERT INTO sheet_qualifiers (id, entryId, name, round, team, extractedAt) VALUES (?, ?, ?, ?, ?, ?)',
      args: [`${entryId}-${q.round}-${q.team}`, entryId, name, q.round, q.team, now],
    }))
    await db.batch(ops, 'write')
    res.json({ saved: qualifiers.length })
  } catch (err) {
    res.status(500).json({ error: 'Failed to save qualifiers' })
  }
})

app.post('/api/sheet-top-scorers/upsert', async (req, res) => {
  const { entryId, name, scorer1, scorer2, scorer3 } = req.body
  if (!entryId) return res.status(400).json({ error: 'entryId required' })
  const now = new Date().toISOString()
  try {
    await db.execute({
      sql: 'INSERT OR REPLACE INTO sheet_top_scorers (id, entryId, name, scorer1, scorer2, scorer3, extractedAt) VALUES (?, ?, ?, ?, ?, ?, ?)',
      args: [entryId, entryId, name, scorer1 || '', scorer2 || '', scorer3 || '', now],
    })
    res.json({ saved: 1 })
  } catch (err) {
    res.status(500).json({ error: 'Failed to save top scorers' })
  }
})

// Initialize DB tables on startup
initDb().catch(console.error)

// Export app for Netlify Functions (serverless-http wrapper)
module.exports = { app }

// Only start the HTTP server when run directly (local dev)
if (require.main === module) {
  app.listen(PORT, () => console.log(`Local backend running at http://localhost:${PORT}`))
}
