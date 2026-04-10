import express from 'express';
import cors from 'cors';
import pkg from 'pg';
const { Pool } = pkg;
import bcryptjs from 'bcryptjs';
import jwt from 'jsonwebtoken';
import axios from 'axios';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';

// CORS configuration - allow all origins in production, localhost in development
const corsOptions = {
  origin: process.env.NODE_ENV === 'production'
    ? true // Allow all origins in production
    : 'http://localhost:3000', // Specific origin in development
  credentials: true
};
app.use(cors(corsOptions));
app.use(express.json({ limit: '10mb' })); // Increased limit for profile pictures

// Initialize PostgreSQL connection pool
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

// Test database connection
pool.query('SELECT NOW()', (err, res) => {
  if (err) {
    console.error('Database connection error:', err);
  } else {
    console.log('Database connected successfully at:', res.rows[0].now);
  }
});

// Initialize database tables
const initDatabase = async () => {
  try {
    // Users table
    await pool.query(`CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      points INTEGER DEFAULT 0,
      profile_picture TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`);

    // Games table (cache from API)
    await pool.query(`CREATE TABLE IF NOT EXISTS games (
      id SERIAL PRIMARY KEY,
      game_id TEXT UNIQUE NOT NULL,
      sport TEXT NOT NULL,
      home_team TEXT NOT NULL,
      away_team TEXT NOT NULL,
      home_team_logo TEXT,
      away_team_logo TEXT,
      home_score INTEGER,
      away_score INTEGER,
      odds_details TEXT,
      over_under REAL,
      game_date TEXT NOT NULL,
      game_status TEXT,
      week_number INTEGER,
      year INTEGER,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`);

    // Predictions table
    await pool.query(`CREATE TABLE IF NOT EXISTS predictions (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL,
      game_id TEXT NOT NULL,
      predicted_winner TEXT NOT NULL,
      predicted_home_score INTEGER,
      predicted_away_score INTEGER,
      actual_winner TEXT,
      points_awarded INTEGER DEFAULT 0,
      is_correct BOOLEAN,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )`);

    console.log('Database tables initialized successfully');
  } catch (err) {
    console.error('Error initializing database:', err);
  }
};

initDatabase();

const POINTS_CONFIG = {
  nba: { correct: 20, incorrect: -5 },
  soccer: { correct: 40, incorrect: -10 },
  nfl: { correct: 60, incorrect: -20 },
  default: { correct: 100, incorrect: -20 }
};

function calculatePoints(sport, isCorrect) {
  const config = POINTS_CONFIG[sport.toLowerCase()] || POINTS_CONFIG.default;
  return isCorrect ? config.correct : config.incorrect;
}

// Helper function to get current week number
function getCurrentWeek() {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 1);
  const days = Math.floor((now - start) / (24 * 60 * 60 * 1000));
  return Math.ceil((days + start.getDay() + 1) / 7);
}

// Helper function to check if game is within 3 days after conclusion
function isGameVisible(gameDate, gameStatus) {
  const status = (gameStatus || '').toLowerCase();

  if (!status || status === 'scheduled' || status === 'in_progress') {
    return true;
  }

  if (status === 'final' || status === 'completed') {
    const gameEndDate = new Date(gameDate);
    const threeDaysLater = new Date(gameEndDate);
    threeDaysLater.setDate(threeDaysLater.getDate() + 3);
    return new Date() <= threeDaysLater;
  }

  return false;
}

// Automatically process predictions for games that just finished
async function processFinishedGames() {
  try {
    const result = await pool.query(
      `SELECT p.*, g.sport, g.home_team, g.away_team, g.home_score, g.away_score 
       FROM predictions p JOIN games g ON p.game_id = g.game_id
       WHERE (g.game_status = 'final' OR g.game_status = 'completed') AND p.is_correct IS NULL`
    );

    for (const p of result.rows) {
      if (p.home_score === null || p.away_score === null) continue;

      let actualWinner;
      if (p.home_score > p.away_score) actualWinner = p.home_team;
      else if (p.away_score > p.home_score) actualWinner = p.away_team;
      else actualWinner = 'tie';

      const isCorrect = actualWinner === p.predicted_winner;
      const points = calculatePoints(p.sport, isCorrect);

      console.log(`Processing prediction ${p.id}: ${p.predicted_winner} vs actual ${actualWinner}. Correct: ${isCorrect}`);

      await pool.query(
        `UPDATE predictions SET actual_winner = $1, is_correct = $2, points_awarded = $3 WHERE id = $4`,
        [actualWinner, isCorrect, points, p.id]
      );

      await pool.query(
        `UPDATE users SET points = (SELECT COALESCE(SUM(points_awarded), 0) FROM predictions WHERE user_id = $1) WHERE id = $1`,
        [p.user_id]
      );
    }
  } catch (err) {
    console.error('Error processing finished games:', err);
  }
}

// Middleware to verify JWT token
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired token' });
    }
    req.user = user;
    next();
  });
};

// Register endpoint
app.post('/api/register', async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    const hashedPassword = await bcryptjs.hash(password, 10);

    const result = await pool.query(
      'INSERT INTO users (username, password) VALUES ($1, $2) RETURNING id, username, points',
      [username, hashedPassword]
    );

    const user = result.rows[0];
    const token = jwt.sign({ id: user.id, username: user.username }, JWT_SECRET);

    res.status(201).json({
      token,
      user: { id: user.id, username: user.username, points: user.points }
    });
  } catch (error) {
    if (error.constraint === 'users_username_key') {
      return res.status(400).json({ error: 'Username already exists' });
    }
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Login endpoint
app.post('/api/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    const result = await pool.query(
      'SELECT * FROM users WHERE username = $1',
      [username]
    );

    const user = result.rows[0];
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const validPassword = await bcryptjs.compare(password, user.password);
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = jwt.sign({ id: user.id, username: user.username }, JWT_SECRET);
    res.json({
      token,
      user: { id: user.id, username: user.username, points: user.points }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Database error' });
  }
});

// Fetch games from ESPN API
async function fetchGamesFromAPI(sport, date = null) {
  try {
    const endpoints = {
      nfl: ['https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard'],
      nba: ['https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard'],
      soccer: [
        'https://site.api.espn.com/apis/site/v2/sports/soccer/bra.1/scoreboard',  // Brasileirão Serie A
        'https://site.api.espn.com/apis/site/v2/sports/soccer/bra.2/scoreboard',  // Brasileirão Serie B
        'https://site.api.espn.com/apis/site/v2/sports/soccer/bra.copa_do_brasil/scoreboard'  // Copa do Brasil
      ]
    };

    let urls = endpoints[sport];
    if (!urls) return [];

    const allGames = [];
    for (let endpoint of urls) {
      if (date) endpoint += (endpoint.includes('?') ? '&' : '?') + `dates=${date}`;
      const response = await axios.get(endpoint);
      const games = response.data.events || [];
      allGames.push(...games);
    }

    return allGames.map(game => {
      try {
        if (!game.competitions || !game.competitions[0] || !game.competitions[0].competitors) return null;
        const homeTeam = game.competitions[0].competitors.find(c => c.homeAway === 'home');
        const awayTeam = game.competitions[0].competitors.find(c => c.homeAway === 'away');
        if (!homeTeam || !awayTeam || !homeTeam.team || !awayTeam.team) return null;

        return {
          gameId: game.id,
          sport: sport,
          homeTeam: homeTeam.team.displayName || homeTeam.team.name || 'Unknown',
          awayTeam: awayTeam.team.displayName || awayTeam.team.name || 'Unknown',
          homeTeamLogo: homeTeam.team.logo || (homeTeam.team.logos && homeTeam.team.logos[0]?.href) || '',
          awayTeamLogo: awayTeam.team.logo || (awayTeam.team.logos && awayTeam.team.logos[0]?.href) || '',
          homeScore: (homeTeam.score || homeTeam.score === 0) ? parseInt(homeTeam.score) : null,
          awayScore: (awayTeam.score || awayTeam.score === 0) ? parseInt(awayTeam.score) : null,
          oddsDetails: game.competitions?.[0]?.odds?.[0]?.details || '',
          overUnder: game.competitions?.[0]?.odds?.[0]?.overUnder || null,
          gameDate: game.date,
          gameStatus: (game.status?.type?.description || game.status?.type?.name || 'scheduled').toLowerCase(),
          weekNumber: getCurrentWeek(),
          year: new Date().getFullYear()
        };
      } catch (err) {
        console.error(`Error mapping game ${game.id}:`, err.message);
        return null;
      }
    }).filter(game => game !== null);
  } catch (error) {
    return [];
  }
}

// Get current week's games
app.get('/api/games', authenticateToken, async (req, res) => {
  try {
    const currentWeek = getCurrentWeek();
    const currentYear = new Date().getFullYear();
    const today = new Date();

    // Expand date range for soccer to 7 days in each direction
    const dates = [];
    for (let i = -7; i <= 7; i++) {
      const date = new Date(today);
      date.setDate(date.getDate() + i);
      const yyyy = date.getFullYear();
      const mm = String(date.getMonth() + 1).padStart(2, '0');
      const dd = String(date.getDate()).padStart(2, '0');
      dates.push(`${yyyy}${mm}${dd}`);
    }

    const nflGames = await fetchGamesFromAPI('nfl');
    const allGames = [...nflGames];

    // Fetch NBA and Soccer for expanded date range
    for (const d of dates) {
      allGames.push(...(await fetchGamesFromAPI('nba', d)));
      allGames.push(...(await fetchGamesFromAPI('soccer', d)));
    }

    for (const game of allGames) {
      await pool.query(
        `INSERT INTO games
         (game_id, sport, home_team, away_team, home_team_logo, away_team_logo, home_score, away_score, odds_details, over_under, game_date, game_status, week_number, year, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, CURRENT_TIMESTAMP)
         ON CONFLICT (game_id) DO UPDATE SET
         home_score = EXCLUDED.home_score,
         away_score = EXCLUDED.away_score,
         game_status = EXCLUDED.game_status,
         updated_at = CURRENT_TIMESTAMP`,
        [game.gameId, game.sport, game.homeTeam, game.awayTeam, game.homeTeamLogo, game.awayTeamLogo,
        game.homeScore, game.awayScore, game.oddsDetails, game.overUnder, game.gameDate, game.gameStatus,
        game.weekNumber, game.year]
      );
    }

    const result = await pool.query(
      `SELECT * FROM games WHERE week_number = $1 AND year = $2 ORDER BY game_date ASC`,
      [currentWeek, currentYear]
    );

    // Trigger background processing
    processFinishedGames();

    const visibleGames = result.rows.filter(game => isGameVisible(game.game_date, game.game_status));
    res.json(visibleGames);
  } catch (error) {
    console.error('Error fetching games:', error);
    res.status(500).json({ error: 'Error fetching games' });
  }
});

// Submit prediction
app.post('/api/predictions', authenticateToken, async (req, res) => {
  try {
    const { gameId, predictedWinner, predictedHomeScore, predictedAwayScore } = req.body;
    const userId = req.user.id;

    if (!gameId || !predictedWinner || predictedWinner === 'tie') {
      return res.status(400).json({ error: 'Game ID and a valid predicted winner are required' });
    }

    const existingResult = await pool.query(
      'SELECT * FROM predictions WHERE user_id = $1 AND game_id = $2',
      [userId, gameId]
    );

    if (existingResult.rows.length > 0) {
      return res.status(400).json({ error: 'You have already predicted this game' });
    }

    const gameResult = await pool.query('SELECT * FROM games WHERE game_id = $1', [gameId]);
    const game = gameResult.rows[0];

    if (!game) {
      return res.status(404).json({ error: 'Game not found' });
    }

    let actualWinner = null;
    let isCorrect = null;
    let pointsAwarded = 0;

    if ((game.game_status === 'final' || game.game_status === 'completed') &&
      game.home_score !== null && game.away_score !== null) {
      if (game.home_score > game.away_score) actualWinner = game.home_team;
      else if (game.away_score > game.home_score) actualWinner = game.away_team;
      else actualWinner = 'tie';

      isCorrect = actualWinner === predictedWinner;
      pointsAwarded = calculatePoints(game.sport, isCorrect);
    }

    const predictionResult = await pool.query(
      `INSERT INTO predictions (user_id, game_id, predicted_winner, predicted_home_score, predicted_away_score, actual_winner, points_awarded, is_correct)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
      [userId, gameId, predictedWinner, predictedHomeScore, predictedAwayScore, actualWinner, pointsAwarded, isCorrect]
    );

    await pool.query(
      `UPDATE users SET points = (SELECT COALESCE(SUM(points_awarded), 0) FROM predictions WHERE user_id = $1) WHERE id = $1`,
      [userId]
    );

    res.status(201).json({
      id: predictionResult.rows[0].id,
      message: 'Prediction saved successfully',
      pointsAwarded
    });
  } catch (error) {
    console.error('Error saving prediction:', error);
    res.status(500).json({ error: 'Error saving prediction' });
  }
});

// Get history - shows all predictions for the user
app.get('/api/predictions/history', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT p.*, 
              COALESCE(g.sport, 'unknown') as sport,
              COALESCE(g.home_team, 'Unknown Team') as home_team,
              COALESCE(g.away_team, 'Unknown Team') as away_team,
              g.home_team_logo, g.away_team_logo, 
              g.home_score, g.away_score, 
              g.game_date, 
              COALESCE(g.game_status, 'unknown') as game_status
       FROM predictions p 
       LEFT JOIN games g ON p.game_id = g.game_id
       WHERE p.user_id = $1
       ORDER BY
         CASE
           WHEN g.game_status IN ('live', 'in progress', 'ao vivo') THEN 1
           WHEN g.game_status = 'scheduled' THEN 2
           ELSE 3
         END ASC,
         p.created_at DESC`,
      [req.user.id]
    );

    res.json(result.rows || []);
  } catch (error) {
    console.error('Error fetching prediction history:', error);
    res.status(500).json({ error: 'Database error' });
  }
});

// Profile
app.get('/api/user/profile', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, username, points, profile_picture,
        (SELECT COUNT(*) FROM users u2 WHERE u2.points > u1.points) + 1 as rank
       FROM users u1 WHERE id = $1`,
      [req.user.id]
    );

    const user = result.rows[0];
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json(user);
  } catch (error) {
    console.error('Error fetching profile:', error);
    res.status(500).json({ error: 'Database error' });
  }
});

// Update profile picture
app.post('/api/user/profile-picture', authenticateToken, async (req, res) => {
  try {
    const { profilePicture } = req.body;

    if (!profilePicture) {
      return res.status(400).json({ error: 'Profile picture is required' });
    }

    // Validate base64 image
    if (!profilePicture.startsWith('data:image/')) {
      return res.status(400).json({ error: 'Invalid image format' });
    }

    await pool.query(
      'UPDATE users SET profile_picture = $1 WHERE id = $2',
      [profilePicture, req.user.id]
    );

    res.json({ message: 'Profile picture updated successfully' });
  } catch (error) {
    console.error('Error updating profile picture:', error);
    res.status(500).json({ error: 'Error updating profile picture' });
  }
});

// Leaderboard
app.get('/api/leaderboard', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT username, points FROM users ORDER BY points DESC LIMIT 50'
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching leaderboard:', error);
    res.status(500).json({ error: 'Database error' });
  }
});

// Serve static files from frontend build in production
if (process.env.NODE_ENV === 'production') {
  const frontendPath = join(__dirname, '..', 'frontend', 'dist');

  // Serve static files (CSS, JS, images, etc.) but exclude API routes
  app.use(express.static(frontendPath, {
    index: false // Don't serve index.html for static files
  }));

  // Serve React app for all non-API routes (SPA fallback)
  app.get('*', (req, res, next) => {
    // Skip API routes
    if (req.path.startsWith('/api')) {
      return next();
    }
    res.sendFile(join(__dirname, '..', 'frontend', 'dist', 'index.html'));
  });
}

app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
