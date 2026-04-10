import sqlite3 from 'sqlite3';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const db = new sqlite3.Database(join(__dirname, 'database.db'));

// Get username from command line argument or use default
const searchTerm = process.argv[2] || 'joazinho';

console.log(`Procurando usuários que contenham "${searchTerm}"...`);

// Search for users (case-insensitive, partial match)
db.all('SELECT id, username, points FROM users WHERE LOWER(username) LIKE LOWER(?)', [`%${searchTerm}%`], (err, users) => {
  if (err) {
    console.error('Erro ao buscar usuários:', err);
    db.close();
    return;
  }

  if (users.length === 0) {
    console.log(`Nenhum usuário encontrado contendo "${searchTerm}".`);
    console.log('\nUsuários disponíveis no banco:');
    db.all('SELECT id, username, points FROM users ORDER BY username', (err, allUsers) => {
      if (!err && allUsers.length > 0) {
        allUsers.forEach(u => console.log(`  - ${u.username} (ID: ${u.id}, Points: ${u.points})`));
      }
      db.close();
    });
    return;
  }

  if (users.length === 1) {
    const user = users[0];
    const userId = user.id;
    console.log(`Usuário encontrado:`, user);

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

          console.log(`✓ Usuário "${user.username}" removido com sucesso!`);
          console.log(`Total: ${predictionCount} previsões e 1 usuário removidos.`);
          db.close();
        });
      });
    });
  } else {
    console.log(`Múltiplos usuários encontrados (${users.length}):`);
    users.forEach(u => console.log(`  - ${u.username} (ID: ${u.id}, Points: ${u.points})`));
    console.log('\nUse: node remove_user_flexible.js "nome_exato" para remover um usuário específico.');
    db.close();
  }
});
