import express from 'express';
import cors from 'cors';
import sqlite3 from 'sqlite3';
import bcryptjs from 'bcryptjs';
import jwt from 'jsonwebtoken';
import axios from 'axios';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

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
app.use(express.json());

// Initialize SQLite database
const db = new sqlite3.Database(join(__dirname, 'database.db'));

// Initialize database tables
db.serialize(() => {
  // Users table
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    points INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // Games table (cache from API)
  db.run(`CREATE TABLE IF NOT EXISTS games (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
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
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // Predictions table
  db.run(`CREATE TABLE IF NOT EXISTS predictions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    game_id TEXT NOT NULL,
    predicted_winner TEXT NOT NULL,
    predicted_home_score INTEGER,
    predicted_away_score INTEGER,
    actual_winner TEXT,
    points_awarded INTEGER DEFAULT 0,
    is_correct BOOLEAN,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  )`);
});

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
function processFinishedGames() {
  db.all(
    `SELECT p.*, g.sport, g.home_team, g.away_team, g.home_score, g.away_score 
     FROM predictions p JOIN games g ON p.game_id = g.game_id
     WHERE (g.game_status = 'final' OR g.game_status = 'completed') AND p.is_correct IS NULL`,
    (err, predictions) => {
      if (err) {
        console.error('Error fetching pending predictions:', err);
        return;
      }

      for (const p of predictions) {
        if (p.home_score === null || p.away_score === null) continue;

        let actualWinner;
        if (p.home_score > p.away_score) actualWinner = p.home_team;
        else if (p.away_score > p.home_score) actualWinner = p.away_team;
        else actualWinner = 'tie';

        const isCorrect = actualWinner === p.predicted_winner;
        const points = calculatePoints(p.sport, isCorrect);

        console.log(`Processing prediction ${p.id}: ${p.predicted_winner} vs actual ${actualWinner}. Correct: ${isCorrect}`);

        db.serialize(() => {
          db.run(
            `UPDATE predictions SET actual_winner = ?, is_correct = ?, points_awarded = ? WHERE id = ?`,
            [actualWinner, isCorrect, points, p.id]
          );

          db.run(
            `UPDATE users SET points = (SELECT COALESCE(SUM(points_awarded), 0) FROM predictions WHERE user_id = ?) WHERE id = ?`,
            [p.user_id, p.user_id]
          );
        });
      }
    }
  );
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

    db.run(
      'INSERT INTO users (username, password) VALUES (?, ?)',
      [username, hashedPassword],
      function (err) {
        if (err) {
          if (err.message.includes('UNIQUE constraint')) {
            return res.status(400).json({ error: 'Username already exists' });
          }
          return res.status(500).json({ error: 'Error creating user' });
        }

        const token = jwt.sign({ id: this.lastID, username }, JWT_SECRET);
        res.status(201).json({
          token,
          user: { id: this.lastID, username, points: 0 }
        });
      }
    );
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Login endpoint
app.post('/api/login', (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  db.get(
    'SELECT * FROM users WHERE username = ?',
    [username],
    async (err, user) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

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
    }
  );
});

// Fetch games from ESPN API
async function fetchGamesFromAPI(sport, date = null) {
  try {
    const endpoints = {
      nfl: ['https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard'],
      nba: ['https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard'],
      soccer: [
        'https://site.api.espn.com/apis/site/v2/sports/soccer/bra.1/scoreboard'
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
    const tomorrow = new Date(today); tomorrow.setDate(tomorrow.getDate() + 1);
    const yesterday = new Date(today); yesterday.setDate(yesterday.getDate() - 1);

    const formatDate = (date) => {
      const yyyy = date.getFullYear();
      const mm = String(date.getMonth() + 1).padStart(2, '0');
      const dd = String(date.getDate()).padStart(2, '0');
      return `${yyyy}${mm}${dd}`;
    };

    const dates = [formatDate(yesterday), formatDate(today), formatDate(tomorrow)];
    const nflGames = await fetchGamesFromAPI('nfl');
    const allGames = [...nflGames];
    for (const d of dates) {
      allGames.push(...(await fetchGamesFromAPI('nba', d)));
      allGames.push(...(await fetchGamesFromAPI('soccer', d)));
    }

    for (const game of allGames) {
      db.run(
        `INSERT OR REPLACE INTO games
         (game_id, sport, home_team, away_team, home_team_logo, away_team_logo, home_score, away_score, odds_details, over_under, game_date, game_status, week_number, year, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
        [game.gameId, game.sport, game.homeTeam, game.awayTeam, game.homeTeamLogo, game.awayTeamLogo, game.homeScore, game.awayScore,
        game.oddsDetails, game.overUnder, game.gameDate, game.gameStatus, game.weekNumber, game.year]
      );
    }

    db.all(
      `SELECT * FROM games WHERE week_number = ? AND year = ? ORDER BY game_date ASC`,
      [currentWeek, currentYear],
      (err, games) => {
        if (err) return res.status(500).json({ error: 'Database error' });

        // Trigger background processing
        processFinishedGames();

        const visibleGames = games.filter(game => isGameVisible(game.game_date, game.game_status));
        res.json(visibleGames);
      }
    );
  } catch (error) {
    res.status(500).json({ error: 'Error fetching games' });
  }
});

// Submit prediction
app.post('/api/predictions', authenticateToken, (req, res) => {
  const { gameId, predictedWinner, predictedHomeScore, predictedAwayScore } = req.body;
  const userId = req.user.id;

  if (!gameId || !predictedWinner || predictedWinner === 'tie') {
    return res.status(400).json({ error: 'Game ID and a valid predicted winner are required' });
  }

  db.get(
    'SELECT * FROM predictions WHERE user_id = ? AND game_id = ?',
    [userId, gameId],
    (err, existing) => {
      if (err) return res.status(500).json({ error: 'Database error' });
      if (existing) return res.status(400).json({ error: 'You have already predicted this game' });

      db.get('SELECT * FROM games WHERE game_id = ?', [gameId], (err, game) => {
        if (err) return res.status(500).json({ error: 'Database error' });
        if (!game) return res.status(404).json({ error: 'Game not found' });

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

        db.serialize(() => {
          db.run(
            `INSERT INTO predictions (user_id, game_id, predicted_winner, predicted_home_score, predicted_away_score, actual_winner, points_awarded, is_correct)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [userId, gameId, predictedWinner, predictedHomeScore, predictedAwayScore, actualWinner, pointsAwarded, isCorrect],
            function (err) {
              if (err) return res.status(500).json({ error: 'Error saving prediction' });

              const predictionId = this.lastID;

              db.run(
                `UPDATE users SET points = (SELECT COALESCE(SUM(points_awarded), 0) FROM predictions WHERE user_id = ?) WHERE id = ?`,
                [userId, userId],
                () => {
                  res.status(201).json({ id: predictionId, message: 'Prediction saved successfully', pointsAwarded });
                }
              );
            }
          );
        });
      });
    }
  );
});

// Get history - shows all predictions for the user
app.get('/api/predictions/history', authenticateToken, (req, res) => {
  db.all(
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
     WHERE p.user_id = ?
     ORDER BY
       CASE
         WHEN g.game_status IN ('live', 'in progress', 'ao vivo') THEN 1
         WHEN g.game_status = 'scheduled' THEN 2
         ELSE 3
       END ASC,
       p.created_at DESC`,
    [req.user.id],
    (err, predictions) => {
      if (err) {
        console.error('Error fetching prediction history:', err);
        return res.status(500).json({ error: 'Database error' });
      }
      res.json(predictions || []);
    }
  );
});

// Profile
app.get('/api/user/profile', authenticateToken, (req, res) => {
  db.get(
    `SELECT id, username, points,
      (SELECT COUNT(*) FROM users u2 WHERE u2.points > u1.points) + 1 as rank
     FROM users u1 WHERE id = ?`,
    [req.user.id],
    (err, user) => {
      if (err) return res.status(500).json({ error: 'Database error' });
      if (!user) return res.status(404).json({ error: 'User not found' });
      res.json(user);
    }
  );
});

// Leaderboard
app.get('/api/leaderboard', authenticateToken, (req, res) => {
  db.all('SELECT username, points FROM users ORDER BY points DESC LIMIT 50', (err, users) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    res.json(users);
  });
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
