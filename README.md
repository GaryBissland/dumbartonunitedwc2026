# World Cup 2026 Prediction Competition

A Netlify-ready web app for managing a World Cup 2026 prediction league.

## Core Features

- Record completed paper sheet entries for score predictions, qualifier picks, and top scorers
- Enter actual World Cup results and automatically calculate each participant's points
- Track leaderboard standings for each sheet entry
- Upload scanned or photographed sheet images for reference

## Repo Structure

- `public/` — static HTML and assets
- `src/` — React app source code
- `src/components/` — UI pieces like prediction forms and leaderboard
- `src/data/` — sample fixture and team data
- `src/utils/` — scoring and helper logic
- `netlify/functions/` — serverless upload placeholder

## Getting Started

```bash
npm install
npm run dev
```

## Deploying to Netlify

1. Connect this repo to Netlify
2. Use `npm run build` as the build command
3. Use `dist` as the publish directory

## Sheet Uploads

The repository includes two sample sheet images in `public/uploads`:
- `sheet_side_1.jpeg`
- `sheet_side_2.jpeg`

These files are displayed in the app as sample uploaded prediction sheets.

## Workflow

1. Participants fill out the physical front/back sheet with predictions.
2. An administrator records each sheet entry in the app using the participant name, suffix, and front/back sheet images.
3. Actual World Cup match results are entered into the app.
4. The site automatically calculates points for each sheet entry.

## Admin Access

The admin interface is protected by default credentials:

- Username: `admin`
- Password: `worldcup2026`

This is a client-side password protection layer for the admin interface only.

## Qualifier Scoring

Qualifier predictions are scored according to the round selected on the sheet:
- Round of 32 — 4 points each
- Last 16 — 5 points each
- Quarter-finals — 6 points each
- Semi-finals — 10 points each
- Finalists — 15 points each

## Top Goalscorer Predictions

Predict the top three goalscorers for the tournament. Each correct scorer is worth 10 points.

## Future Enhancements

- Persist predictions and uploads to cloud storage or a database
- Add additional scoring rules and tie-breakers
- Add round-by-round match administration and result entry
