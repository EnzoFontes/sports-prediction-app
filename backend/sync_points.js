import sqlite3 from 'sqlite3';

const db = new sqlite3.Database('./database.db');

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

console.log('--- STARTING GLOBAL POINT RECALCULATION ---');

db.serialize(() => {
    // 1. Recalculate every individual prediction that is already finished
    db.all(
        `SELECT p.id, p.user_id, p.predicted_winner, p.actual_winner, g.sport 
     FROM predictions p 
     JOIN games g ON p.game_id = g.game_id 
     WHERE p.is_correct IS NOT NULL`,
        (err, predictions) => {
            if (err) {
                console.error('Error fetching predictions:', err);
                return;
            }

            console.log(`Found ${predictions.length} processed predictions to verify.`);

            let processedCount = 0;
            if (predictions.length === 0) finishSync();

            for (const p of predictions) {
                const isCorrect = p.predicted_winner === p.actual_winner;
                const newPoints = calculatePoints(p.sport, isCorrect);

                db.run(
                    'UPDATE predictions SET points_awarded = ?, is_correct = ? WHERE id = ?',
                    [newPoints, isCorrect, p.id],
                    (err) => {
                        if (err) console.error(`Error updating prediction ${p.id}:`, err);

                        processedCount++;
                        if (processedCount === predictions.length) {
                            console.log('All individual predictions updated.');
                            syncUsers();
                        }
                    }
                );
            }
        }
    );

    // 2. Sync the users table with the SUM of their predictions
    function syncUsers() {
        console.log('Syncing user totals...');
        db.run('UPDATE users SET points = 0', (err) => {
            if (err) console.error('Error resetting points:', err);

            db.all(
                'SELECT user_id, SUM(points_awarded) as total FROM predictions WHERE is_correct IS NOT NULL GROUP BY user_id',
                (err, totals) => {
                    if (err) {
                        console.error('Error calculating totals:', err);
                        return;
                    }

                    let updatedUsers = 0;
                    if (totals.length === 0) finishSync();

                    for (const row of totals) {
                        db.run(
                            'UPDATE users SET points = ? WHERE id = ?',
                            [row.total, row.user_id],
                            (err) => {
                                if (err) console.error(`Error updating user ${row.user_id}:`, err);

                                updatedUsers++;
                                if (updatedUsers === totals.length) {
                                    console.log('User levels synchronized.');
                                    finishSync();
                                }
                            }
                        );
                    }
                }
            );
        });
    }

    function finishSync() {
        console.log('--- SYNC COMPLETE ---');
        db.close();
    }
});
