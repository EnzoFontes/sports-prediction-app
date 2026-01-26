# Sports Prediction App

A full-stack web application where users can predict scores for NFL, soccer, and basketball games. Earn points for correct predictions!

## Features

- 🏈 **Multi-Sport Support**: Predict games for NFL, NBA, and Soccer
- 📊 **Points System**: 
  - +100 points for correct predictions
  - -20 points for incorrect predictions
- 📅 **Week-Based Games**: Shows only current week's games
- ⏰ **3-Day Visibility**: Games remain visible for 3 days after conclusion
- 👤 **User Authentication**: Secure registration and login system
- 📈 **Prediction History**: View all your past predictions and results
- 🎯 **Real-Time Data**: Fetches live game data from ESPN API

## Tech Stack

### Backend
- Node.js with Express
- SQLite database
- JWT authentication
- bcryptjs for password hashing
- Axios for API calls

### Frontend
- React 18
- Vite for build tooling
- React Router for navigation
- Axios for API communication
- Modern CSS with gradients and animations

## Setup Instructions

### Prerequisites
- Node.js (v16 or higher)
- npm or yarn

### Backend Setup

1. Navigate to the backend directory:
```bash
cd backend
```

2. Install dependencies:
```bash
npm install
```

3. Start the server:
```bash
npm start
```

The backend server will run on `http://localhost:5000`

### Frontend Setup

1. Navigate to the frontend directory:
```bash
cd frontend
```

2. Install dependencies:
```bash
npm install
```

3. Start the development server:
```bash
npm run dev
```

The frontend will run on `http://localhost:3000`

## Usage

1. **Register/Login**: Create an account or login with existing credentials
2. **View Games**: Browse current week's games for NFL, NBA, and Soccer
3. **Make Predictions**: Select the winner and optionally predict scores
4. **Track Points**: Your points update automatically when games conclude
5. **View History**: Check your prediction history and results

## API Endpoints

### Authentication
- `POST /api/register` - Register a new user
- `POST /api/login` - Login with username and password

### Games
- `GET /api/games` - Get current week's games (requires authentication)
- `POST /api/games/process` - Process completed games and update points

### Predictions
- `POST /api/predictions` - Submit a prediction (requires authentication)
- `GET /api/predictions/history` - Get user's prediction history (requires authentication)

### User
- `GET /api/user/profile` - Get user profile and points (requires authentication)

## Database Schema

### Users Table
- `id` - Primary key
- `username` - Unique username
- `password` - Hashed password
- `points` - User's total points
- `created_at` - Account creation timestamp

### Games Table
- `id` - Primary key
- `game_id` - Unique game identifier from API
- `sport` - Sport type (nfl, nba, soccer)
- `home_team` - Home team name
- `away_team` - Away team name
- `home_score` - Home team score
- `away_score` - Away team score
- `game_date` - Game date/time
- `game_status` - Game status (scheduled, in_progress, final, etc.)
- `week_number` - Week number
- `year` - Year

### Predictions Table
- `id` - Primary key
- `user_id` - Foreign key to users table
- `game_id` - Game identifier
- `predicted_winner` - User's predicted winner
- `predicted_home_score` - Predicted home score (optional)
- `predicted_away_score` - Predicted away score (optional)
- `actual_winner` - Actual game winner (after game ends)
- `points_awarded` - Points awarded for this prediction
- `is_correct` - Boolean indicating if prediction was correct
- `created_at` - Prediction timestamp

## Notes

- The app uses ESPN API for game data (free, no API key required)
- Games are cached in the SQLite database
- Points are automatically calculated when games conclude
- Games remain visible for 3 days after conclusion before switching to next week
- The database file (`database.db`) is created automatically in the backend directory

## Future Enhancements

- Leaderboard showing top users
- Email notifications for game results
- More detailed statistics
- Social features (share predictions)
- Mobile app version
