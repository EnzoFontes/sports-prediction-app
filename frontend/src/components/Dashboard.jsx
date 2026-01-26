import React from 'react';
import './Dashboard.css';

function Dashboard({ user, points, rank, onLogout, currentView, setCurrentView }) {
  const getRankBadge = () => {
    if (!rank) return null;
    if (rank === 1) return <span className="rank-medal gold">🥇 #{rank}</span>;
    if (rank === 2) return <span className="rank-medal silver">🥈 #{rank}</span>;
    if (rank === 3) return <span className="rank-medal bronze">🥉 #{rank}</span>;
    return <span className="rank-badge">#{rank}</span>;
  };
  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <div className="container">
          <div className="header-content">
            <h1>🏆 App de Previsões Esportivas</h1>
            <div className="header-right">
              <div className="user-info">
                <div className="user-header">
                  <span className="username">{user?.username}</span>
                  {getRankBadge()}
                </div>
                <span className="points">Pontos: {points}</span>
              </div>
              <button onClick={onLogout} className="btn btn-secondary">
                Sair
              </button>
            </div>
          </div>
        </div>
      </header>

      <nav className="dashboard-nav">
        <div className="container">
          <button
            className={`nav-btn ${currentView === 'games' ? 'active' : ''}`}
            onClick={() => setCurrentView('games')}
          >
            🎮 Jogos Atuais
          </button>
          <button
            className={`nav-btn ${currentView === 'history' ? 'active' : ''}`}
            onClick={() => setCurrentView('history')}
          >
            📊 Histórico de Previsões
          </button>
          <button
            className={`nav-btn ${currentView === 'leaderboard' ? 'active' : ''}`}
            onClick={() => setCurrentView('leaderboard')}
          >
            🏆 Classificação
          </button>
        </div>
      </nav>
    </div>
  );
}

export default Dashboard;
