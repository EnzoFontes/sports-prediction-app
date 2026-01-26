import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { API_URL } from '../config';
import './Leaderboard.css';

function Leaderboard({ token, currentUser }) {
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        fetchLeaderboard(true);
        const interval = setInterval(() => {
            fetchLeaderboard(false);
        }, 30000);
        return () => clearInterval(interval);
    }, []);

    const fetchLeaderboard = async (showLoading = false) => {
        try {
            if (showLoading) setLoading(true);
            const response = await axios.get(`${API_URL}/leaderboard`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setUsers(response.data);
            setError('');
        } catch (err) {
            setError('Falha ao carregar classificação');
            console.error(err);
        } finally {
            if (showLoading) setLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="container">
                <div className="card">
                    <div className="loading">Carregando classificação...</div>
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

    return (
        <div className="container">
            <div className="leaderboard-header">
                <h2>🏆 Classificação</h2>
                <p>Melhores preditores desta temporada</p>
            </div>

            <div className="card leaderboard-card">
                <div className="leaderboard-table">
                    <div className="table-header">
                        <div className="rank-col">Posição</div>
                        <div className="user-col">Usuário</div>
                        <div className="points-col">Pontos</div>
                    </div>

                    {users.map((user, index) => (
                        <div
                            key={index}
                            className={`table-row ${user.username === currentUser?.username ? 'current-user' : ''} ${index < 3 ? `top-${index + 1}` : ''}`}
                        >
                            <div className="rank-col">
                                {index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : index + 1}
                            </div>
                            <div className="user-col">{user.username}</div>
                            <div className="points-col">{user.points}</div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

export default Leaderboard;
