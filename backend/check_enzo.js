import sqlite3 from 'sqlite3';
const db = new sqlite3.Database('./database.db');
db.all('SELECT p.*, g.home_team, g.away_team, g.home_score, g.away_score, g.game_status FROM predictions p JOIN games g ON p.game_id = g.game_id WHERE p.user_id = 1', (err, rows) => {
    console.log(JSON.stringify(rows.map(r => ({
        id: r.id,
        winner: r.predicted_winner,
        actual: r.actual_winner,
        status: r.game_status,
        points: r.points_awarded,
        is_correct: r.is_correct
    })), null, 2));
    db.close();
});
