import React, { useState } from 'react';
import axios from 'axios';
import { API_URL } from '../config';
import './Dashboard.css';

function Dashboard({ user, points, rank, onLogout, currentView, setCurrentView, token, onProfileUpdate }) {
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [profilePicture, setProfilePicture] = useState(user?.profile_picture || null);

  const getRankBadge = () => {
    if (!rank) return null;
    if (rank === 1) return <span className="rank-medal gold">🥇 #{rank}</span>;
    if (rank === 2) return <span className="rank-medal silver">🥈 #{rank}</span>;
    if (rank === 3) return <span className="rank-medal bronze">🥉 #{rank}</span>;
    return <span className="rank-badge">#{rank}</span>;
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      alert('Por favor, selecione uma imagem válida');
      return;
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      alert('A imagem deve ter menos de 5MB');
      return;
    }

    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64String = reader.result;
      setUploading(true);

      try {
        await axios.post(
          `${API_URL}/user/profile-picture`,
          { profilePicture: base64String },
          { headers: { Authorization: `Bearer ${token}` } }
        );

        setProfilePicture(base64String);
        setShowProfileModal(false);
        if (onProfileUpdate) onProfileUpdate();
      } catch (err) {
        alert(err.response?.data?.error || 'Erro ao fazer upload da imagem');
      } finally {
        setUploading(false);
      }
    };

    reader.readAsDataURL(file);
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
                  {profilePicture ? (
                    <img
                      src={profilePicture}
                      alt="Profile"
                      className="profile-avatar"
                      onClick={() => setShowProfileModal(true)}
                    />
                  ) : (
                    <div
                      className="profile-avatar-placeholder"
                      onClick={() => setShowProfileModal(true)}
                    >
                      {user?.username?.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <span className="username">{user?.username}</span>
                  {getRankBadge()}
                </div>
                <span className="points">Pontos: {points}</span>
              </div>
              <button onClick={onLogout} className="btn btn-danger">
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

      {showProfileModal && (
        <div className="modal-overlay" onClick={() => setShowProfileModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h3>Foto de Perfil</h3>
            <div className="profile-preview">
              {profilePicture ? (
                <img src={profilePicture} alt="Preview" className="preview-image" />
              ) : (
                <div className="preview-placeholder">
                  {user?.username?.charAt(0).toUpperCase()}
                </div>
              )}
            </div>
            <input
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
              disabled={uploading}
              id="profile-upload"
              style={{ display: 'none' }}
            />
            <label htmlFor="profile-upload" className="btn btn-primary">
              {uploading ? 'Enviando...' : 'Escolher Imagem'}
            </label>
            <button
              onClick={() => setShowProfileModal(false)}
              className="btn btn-secondary"
              style={{ marginLeft: '10px' }}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default Dashboard;
