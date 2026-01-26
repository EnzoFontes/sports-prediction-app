import React, { useState, useEffect } from 'react';
import axios from 'axios';
import GameCard from './GameCard';
import { API_URL } from '../config';
import './GameList.css';

function GameList({ token, updatePoints }) {
  const [games, setGames] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchGames();
    // Refresh games every 30 seconds
    const interval = setInterval(fetchGames, 30000);
    return () => clearInterval(interval);
  }, []);

  const fetchGames = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API_URL}/games`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setGames(response.data);
      setError('');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to fetch games');
    } finally {
      setLoading(false);
    }
  };

  const handlePredictionSubmit = async () => {
    // Refresh games after prediction
    await fetchGames();
    // Refresh user points
    try {
      const response = await axios.get(`${API_URL}/user/profile`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      updatePoints(response.data.points);
    } catch (err) {
      console.error('Failed to update points:', err);
    }
  };

  if (loading) {
    return (
      <div className="container">
        <div className="card">
          <div className="loading">Carregando jogos...</div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container">
        <div className="card">
          <div className="error-message">{error}</div>
        </div>
      </div>
    );
  }

  if (games.length === 0) {
    return (
      <div className="container">
        <div className="card">
          <div className="no-games">Nenhum jogo disponível no momento.</div>
        </div>
      </div>
    );
  }

  // Group games by sport
  const gamesBySport = games.reduce((acc, game) => {
    const sport = game.sport.toUpperCase();
    if (!acc[sport]) {
      acc[sport] = [];
    }
    acc[sport].push(game);
    return acc;
  }, {});

  const coreSports = ['SOCCER', 'NBA', 'NFL'];

  return (
    <div className="container">
      <div className="games-header">
        <h2>Jogos Disponíveis</h2>
        <button onClick={fetchGames} className="btn btn-secondary">
          Atualizar
        </button>
      </div>

      {coreSports.map(sport => {
        const sportGames = gamesBySport[sport] || [];
        return (
          <div key={sport} className="sport-section">
            <h3 className="sport-title">{sport}</h3>
            {sportGames.length > 0 ? (
              <div className="games-grid">
                {sportGames.map(game => (
                  <GameCard
                    key={game.id}
                    game={game}
                    token={token}
                    onPredictionSubmit={handlePredictionSubmit}
                  />
                ))}
              </div>
            ) : (
              <div className="no-sport-games">
                {sport === 'SOCCER'
                  ? 'O Campeonato Brasileiro está em pré-temporada. Próximos jogos em 28 de Janeiro.'
                  : `Nenhum jogo de ${sport} disponível para esta semana.`}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default GameList;
