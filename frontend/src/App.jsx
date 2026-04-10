import React, { useState, useEffect } from 'react';
import axios from 'axios';
import Login from './components/Login';
import Register from './components/Register';
import Dashboard from './components/Dashboard';
import GameList from './components/GameList';
import PredictionHistory from './components/PredictionHistory';
import Leaderboard from './components/Leaderboard';
import { API_URL } from './config';
import './App.css';

function App() {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [currentView, setCurrentView] = useState('games');
  const [points, setPoints] = useState(0);
  const [rank, setRank] = useState(null);

  useEffect(() => {
    if (token) {
      const fetchProfile = () => {
        axios.get(`${API_URL}/user/profile`, {
          headers: { Authorization: `Bearer ${token}` }
        })
          .then(response => {
            setUser(response.data);
            setPoints(response.data.points);
            setRank(response.data.rank);
          })
          .catch(() => {
            localStorage.removeItem('token');
            setToken(null);
          });
      };

      fetchProfile();
      const interval = setInterval(fetchProfile, 30000); // Sync account points/rank every 30s
      return () => clearInterval(interval);
    }
  }, [token]);

  const handleLogin = (userData, authToken) => {
    setUser(userData);
    setToken(authToken);
    setPoints(userData.points);
    setRank(userData.rank);
    localStorage.setItem('token', authToken);
  };

  const handleLogout = () => {
    setUser(null);
    setToken(null);
    setRank(null);
    localStorage.removeItem('token');
    setCurrentView('games');
  };

  const updatePoints = (newPoints) => {
    setPoints(newPoints);
    if (user) {
      setUser({ ...user, points: newPoints });
    }
  };

  if (!token) {
    return (
      <div className="app">
        <div className="auth-container">
          <div className="auth-tabs">
            <button
              className={currentView === 'login' ? 'active' : ''}
              onClick={() => setCurrentView('login')}
            >
              Entrar
            </button>
            <button
              className={currentView === 'register' ? 'active' : ''}
              onClick={() => setCurrentView('register')}
            >
              Registrar
            </button>
          </div>
          {currentView === 'login' ? (
            <Login onLogin={handleLogin} />
          ) : (
            <Register onRegister={handleLogin} />
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      <Dashboard
        user={user}
        points={points}
        rank={rank}
        onLogout={handleLogout}
        currentView={currentView}
        setCurrentView={setCurrentView}
        token={token}
        onProfileUpdate={() => {
          // Refresh profile data when picture is updated
          axios.get(`${API_URL}/user/profile`, {
            headers: { Authorization: `Bearer ${token}` }
          })
            .then(response => {
              setUser(response.data);
              setPoints(response.data.points);
              setRank(response.data.rank);
            })
            .catch(err => console.error('Error refreshing profile:', err));
        }}
      />
      {currentView === 'games' && (
        <GameList
          token={token}
          updatePoints={updatePoints}
        />
      )}
      {currentView === 'history' && (
        <PredictionHistory token={token} />
      )}
      {currentView === 'leaderboard' && (
        <Leaderboard token={token} currentUser={user} />
      )}
    </div>
  );
}

export default App;
