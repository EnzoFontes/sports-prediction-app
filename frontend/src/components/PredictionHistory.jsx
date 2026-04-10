import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { API_URL } from '../config';
import './PredictionHistory.css';

function PredictionHistory({ token }) {
  const [predictions, setPredictions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchHistory(true);

    const hasPending = predictions.some(p => {
      const isFinished = p.game_status === 'final' || p.game_status === 'completed';
      return !isFinished;
    });

    let interval;
    if (hasPending || predictions.length === 0) {
      interval = setInterval(() => {
        fetchHistory(false);
      }, 30000); // Refresh every 30 seconds if there are pending games
    }

    return () => clearInterval(interval);
  }, [predictions.length]); // Dependency on predictions length to restart timer if list changes

  const fetchHistory = async (showLoading = false) => {
    try {
      if (showLoading) setLoading(true);
      const response = await axios.get(`${API_URL}/predictions/history`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setPredictions(response.data);
      setError('');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to fetch prediction history');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="container">
        <div className="card">
          <div className="loading">Carregando histórico de previsões...</div>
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

  if (predictions.length === 0) {
    return (
      <div className="container">
        <div className="card">
          <h2>Nenhuma Previsão Ainda</h2>
          <p>Comece a fazer previsões nos jogos atuais para ver seu histórico aqui!</p>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      <div className="history-header">
        <h2>Seu Histórico de Previsões</h2>
        <button onClick={() => fetchHistory(true)} className="btn btn-success">
          Atualizar
        </button>
      </div>

      <div className="predictions-list">
        {predictions.map(prediction => {
          const gameDate = new Date(prediction.game_date);
          const formattedDate = gameDate.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            hour: 'numeric',
            minute: '2-digit'
          });

          const isFinished = prediction.game_status === 'final' ||
            prediction.game_status === 'completed';
          const isLive = !isFinished && prediction.game_status !== 'scheduled';
          const isCorrect = prediction.is_correct;

          // Determine which team lost (for incorrect predictions)
          const homeTeamLost = isFinished && !isCorrect && prediction.home_score < prediction.away_score;
          const awayTeamLost = isFinished && !isCorrect && prediction.away_score < prediction.home_score;

          return (
            <div
              key={prediction.id}
              className={`prediction-card ${isFinished ? (isCorrect ? 'correct' : 'incorrect') : 'pending'}`}
            >
              <div className="prediction-header">
                <span className="sport-badge">{prediction.sport.toUpperCase()}</span>
                <span className="prediction-date">{formattedDate}</span>
              </div>

              <div className="prediction-game">
                <div className="game-teams">
                  <div className={`team ${homeTeamLost ? 'loser' : ''}`}>
                    <div className="team-logo-container">
                      {prediction.home_team_logo ? (
                        <img src={prediction.home_team_logo} alt={prediction.home_team} className="team-logo" />
                      ) : (
                        <div className="team-logo-placeholder">
                          {prediction.home_team.charAt(0)}
                        </div>
                      )}
                    </div>
                    <span className="team-name">{prediction.home_team}</span>
                    {isFinished && (
                      <span className="team-score">{prediction.home_score ?? 'N/A'}</span>
                    )}
                  </div>
                  <span className="vs">VS</span>
                  <div className={`team ${awayTeamLost ? 'loser' : ''}`}>
                    <div className="team-logo-container">
                      {prediction.away_team_logo ? (
                        <img src={prediction.away_team_logo} alt={prediction.away_team} className="team-logo" />
                      ) : (
                        <div className="team-logo-placeholder">
                          {prediction.away_team.charAt(0)}
                        </div>
                      )}
                    </div>
                    <span className="team-name">{prediction.away_team}</span>
                    {isFinished && (
                      <span className="team-score">{prediction.away_score ?? 'N/A'}</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="prediction-result">
                <div className="result-row">
                  <span className="result-label">Sua Previsão:</span>
                  <span className="result-value predicted">
                    <div className="result-winner-container">
                      {prediction.predicted_winner === prediction.home_team ? (
                        prediction.home_team_logo && <img src={prediction.home_team_logo} alt="" className="result-mini-logo" />
                      ) : (
                        prediction.away_team_logo && <img src={prediction.away_team_logo} alt="" className="result-mini-logo" />
                      )}
                      {prediction.predicted_winner}
                    </div>
                  </span>
                </div>

                {isFinished && (
                  <>
                    <div className="result-row">
                      <span className="result-label">Vencedor Real:</span>
                      <span className="result-value actual">
                        <div className="result-winner-container">
                          {prediction.actual_winner === prediction.home_team ? (
                            prediction.home_team_logo && <img src={prediction.home_team_logo} alt="" className="result-mini-logo" />
                          ) : prediction.actual_winner === prediction.away_team ? (
                            prediction.away_team_logo && <img src={prediction.away_team_logo} alt="" className="result-mini-logo" />
                          ) : null}
                          {prediction.actual_winner || 'S/V'}
                        </div>
                      </span>
                    </div>
                    <div className="result-row">
                      <span className="result-label">Pontos:</span>
                      <span className={`result-value points ${prediction.points_awarded > 0 ? 'positive' : 'negative'}`}>
                        {prediction.points_awarded > 0 ? '+' : ''}{prediction.points_awarded}
                      </span>
                    </div>
                    <div className="result-status">
                      {isCorrect ? (
                        <span className="status-badge correct">✅ Correto</span>
                      ) : (
                        <span className="status-badge incorrect">❌ Incorreto</span>
                      )}
                    </div>
                  </>
                )}

                {!isFinished && (
                  <div className="result-status">
                    {isLive ? (
                      <span className="status-badge live">🔴 AO VIVO</span>
                    ) : (
                      <span className="status-badge pending">⏳ Pendente</span>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default PredictionHistory;
