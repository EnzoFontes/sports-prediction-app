import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { API_URL } from '../config';
import './GameCard.css';

function GameCard({ game, token, onPredictionSubmit }) {
  const [predictedWinner, setPredictedWinner] = useState('');
  const [predictedHomeScore, setPredictedHomeScore] = useState('');
  const [predictedAwayScore, setPredictedAwayScore] = useState('');
  const [hasPrediction, setHasPrediction] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    checkExistingPrediction();
  }, [game.id]);

  const checkExistingPrediction = async () => {
    try {
      const response = await axios.get(`${API_URL}/predictions/history`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const existing = response.data.find(p => p.game_id === game.game_id);
      if (existing) {
        setHasPrediction(true);
        setPredictedWinner(existing.predicted_winner);
        setPredictedHomeScore(existing.predicted_home_score);
        setPredictedAwayScore(existing.predicted_away_score);
      }
    } catch (err) {
      console.error('Error checking prediction:', err);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setMessage('');

    try {
      const response = await axios.post(
        `${API_URL}/predictions`,
        {
          gameId: game.game_id,
          predictedWinner,
          predictedHomeScore: predictedHomeScore ? parseInt(predictedHomeScore) : null,
          predictedAwayScore: predictedAwayScore ? parseInt(predictedAwayScore) : null
        },
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );

      setHasPrediction(true);
      if (response.data.pointsAwarded !== 0) {
        setMessage(
          response.data.pointsAwarded > 0
            ? `✅ Correto! +${response.data.pointsAwarded} pontos`
            : `❌ Errado! ${response.data.pointsAwarded} pontos`
        );
      } else {
        setMessage('Previsão salva! Pontos serão atribuídos após o fim do jogo.');
      }
      onPredictionSubmit();
    } catch (err) {
      setMessage(err.response?.data?.error || 'Falha ao enviar previsão');
    } finally {
      setSubmitting(false);
    }
  };

  const isGameFinished = game.game_status === 'final' || game.game_status === 'completed';
  const isGameInProgress = !isGameFinished && game.game_status !== 'scheduled';
  const showScore = isGameFinished || isGameInProgress;

  const gameDate = new Date(game.game_date);
  const formattedDate = gameDate.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  });

  return (
    <div className={`game-card ${isGameFinished ? 'finished' : ''} ${isGameInProgress ? 'live' : ''}`}>
      <div className="game-header">
        <span className="sport-badge">{game.sport.toUpperCase()}</span>
        <span className="game-date">{formattedDate}</span>
      </div>

      <div className="teams-container">
        <div className={`team ${showScore && game.home_score > game.away_score ? 'winner' : ''}`}>
          <div className="team-logo-container">
            {game.home_team_logo ? (
              <img src={game.home_team_logo} alt={game.home_team} className="team-logo" />
            ) : (
              <div className="team-logo-placeholder">
                {game.home_team.charAt(0)}
              </div>
            )}
          </div>
          <div className="team-name">{game.home_team}</div>
          {showScore && (
            <div className="team-score">{game.home_score ?? 0}</div>
          )}
        </div>

        <div className="vs-divider">VS</div>

        <div className={`team ${showScore && game.away_score > game.home_score ? 'winner' : ''}`}>
          <div className="team-logo-container">
            {game.away_team_logo ? (
              <img src={game.away_team_logo} alt={game.away_team} className="team-logo" />
            ) : (
              <div className="team-logo-placeholder">
                {game.away_team.charAt(0)}
              </div>
            )}
          </div>
          <div className="team-name">{game.away_team}</div>
          {showScore && (
            <div className="team-score">{game.away_score ?? 0}</div>
          )}
        </div>
      </div>

      {(game.odds_details || game.over_under) && !isGameFinished && (
        <div className="game-odds">
          {game.odds_details && (
            <div className="odds-item">
              <span className="odds-label">Spread</span>
              <span className="odds-value">{game.odds_details}</span>
            </div>
          )}
          {game.over_under && (
            <div className="odds-item">
              <span className="odds-label">O/U</span>
              <span className="odds-value">{game.over_under}</span>
            </div>
          )}
        </div>
      )}

      {isGameFinished && (
        <div className="game-status">
          <span className="status-badge final">Final</span>
        </div>
      )}

      {isGameInProgress && (
        <div className="game-status">
          <span className="status-badge live">🔴 AO VIVO</span>
        </div>
      )}

      {!hasPrediction && !isGameFinished && (
        <form onSubmit={handleSubmit} className="prediction-form">
          <div className="form-group">
            <label>Prever Vencedor</label>
            <select
              value={predictedWinner}
              onChange={(e) => setPredictedWinner(e.target.value)}
              required
            >
              <option value="">Selecione o vencedor</option>
              <option value={game.home_team}>{game.home_team}</option>
              <option value={game.away_team}>{game.away_team}</option>
            </select>
          </div>

          <div className="score-inputs">
            <div className="form-group">
              <label>{game.home_team} Placar</label>
              <input
                type="number"
                min="0"
                value={predictedHomeScore}
                onChange={(e) => setPredictedHomeScore(e.target.value)}
                placeholder="Opcional"
              />
            </div>
            <div className="form-group">
              <label>{game.away_team} Placar</label>
              <input
                type="number"
                min="0"
                value={predictedAwayScore}
                onChange={(e) => setPredictedAwayScore(e.target.value)}
                placeholder="Opcional"
              />
            </div>
          </div>

          {message && (
            <div className={message.includes('✅') ? 'success-message' : 'error-message'}>
              {message}
            </div>
          )}

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Enviando...' : 'Enviar Previsão'}
          </button>
        </form>
      )}

      {hasPrediction && (
        <div className="prediction-info">
          <div className="prediction-label">Sua Previsão:</div>
          <div className="prediction-details">
            <strong>{predictedWinner}</strong>
            {(predictedHomeScore || predictedAwayScore) && (
              <span className="predicted-scores">
                ({predictedHomeScore || '?'} - {predictedAwayScore || '?'})
              </span>
            )}
          </div>
          {message && (
            <div className={message.includes('✅') ? 'success-message' : 'error-message'}>
              {message}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default GameCard;
