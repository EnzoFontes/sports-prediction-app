import sqlite3 from 'sqlite3';
const db = new sqlite3.Database('./database.db');
db.all('SELECT user_id, SUM(points_awarded) as total FROM predictions GROUP BY user_id', (err, rows) => {
    console.log(JSON.stringify(rows, null, 2));
    db.close();
});
