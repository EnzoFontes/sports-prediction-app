import sqlite3 from 'sqlite3';
const db = new sqlite3.Database('./database.db');
db.all(`
    SELECT p.id, p.user_id, g.home_team, g.away_team, g.home_score, g.away_score, p.is_correct 
    FROM predictions p 
    JOIN games g ON p.game_id = g.game_id 
    WHERE (g.game_status = 'final' OR g.game_status = 'completed') AND p.is_correct IS NULL
`, (err, rows) => {
    console.log('Pending but finished predictions:', JSON.stringify(rows, null, 2));
    db.close();
});
