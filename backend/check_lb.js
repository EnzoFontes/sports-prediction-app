import sqlite3 from 'sqlite3';
const db = new sqlite3.Database('./database.db');
db.all('SELECT username, points FROM users ORDER BY points DESC', (err, rows) => {
    console.log(JSON.stringify(rows, null, 2));
    db.close();
});
