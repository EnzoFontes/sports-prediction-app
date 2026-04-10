import sqlite3 from 'sqlite3';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const db = new sqlite3.Database(join(__dirname, 'database.db'));

console.log('Listando todos os usuários no banco de dados:');
console.log('----------------------------------------');

db.all('SELECT id, username, points, created_at FROM users ORDER BY username', (err, users) => {
  if (err) {
    console.error('Erro ao buscar usuários:', err);
    db.close();
    return;
  }

  if (users.length === 0) {
    console.log('Nenhum usuário encontrado.');
  } else {
    users.forEach(user => {
      console.log(`ID: ${user.id} | Username: "${user.username}" | Points: ${user.points} | Criado em: ${user.created_at}`);
    });
  }

  db.close();
});
