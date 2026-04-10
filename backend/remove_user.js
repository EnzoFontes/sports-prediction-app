import sqlite3 from 'sqlite3';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const db = new sqlite3.Database(join(__dirname, 'database.db'));

const username = 'joazinho';

console.log(`Procurando usuário "${username}" (case-insensitive)...`);

// First, find the user (case-insensitive search)
db.get('SELECT id, username, points FROM users WHERE LOWER(username) = LOWER(?)', [username], (err, user) => {
  if (err) {
    console.error('Erro ao buscar usuário:', err);
    db.close();
    return;
  }

  if (!user) {
    console.log(`Usuário "${username}" não encontrado no banco de dados.`);
    db.close();
    return;
  }

  console.log(`Usuário encontrado:`, user);
  const userId = user.id;

  // Count predictions
  db.get('SELECT COUNT(*) as count FROM predictions WHERE user_id = ?', [userId], (err, result) => {
    if (err) {
      console.error('Erro ao contar previsões:', err);
      db.close();
      return;
    }

    const predictionCount = result.count;
    console.log(`Encontradas ${predictionCount} previsões para remover.`);

    // Delete all predictions for this user
    db.run('DELETE FROM predictions WHERE user_id = ?', [userId], function(err) {
      if (err) {
        console.error('Erro ao deletar previsões:', err);
        db.close();
        return;
      }

      console.log(`✓ ${this.changes} previsões removidas.`);

      // Delete the user
      db.run('DELETE FROM users WHERE id = ?', [userId], function(err) {
        if (err) {
          console.error('Erro ao deletar usuário:', err);
          db.close();
          return;
        }

        console.log(`✓ Usuário "${username}" removido com sucesso!`);
        console.log(`Total: ${predictionCount} previsões e 1 usuário removidos.`);
        db.close();
      });
    });
  });
});
