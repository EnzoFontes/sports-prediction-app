# Quick Start Guide

## Running the Application

### Option 1: Run Both Servers Manually

**Terminal 1 - Backend:**
```bash
cd backend
npm install
npm start
```

**Terminal 2 - Frontend:**
```bash
cd frontend
npm install
npm run dev
```

### Option 2: Using PowerShell (Windows)

Open PowerShell and run:

```powershell
# Backend
cd backend
npm install
Start-Process powershell -ArgumentList "-NoExit", "-Command", "npm start"

# Frontend (in new window)
cd ..\frontend
npm install
npm run dev
```

## First Time Setup

1. **Install Backend Dependencies:**
   ```bash
   cd backend
   npm install
   ```

2. **Install Frontend Dependencies:**
   ```bash
   cd frontend
   npm install
   ```

3. **Start Backend Server:**
   ```bash
   cd backend
   npm start
   ```
   Server runs on: http://localhost:5000

4. **Start Frontend Server:**
   ```bash
   cd frontend
   npm run dev
   ```
   App opens at: http://localhost:3000

## Testing the App

1. Open http://localhost:3000 in your browser
2. Click "Register" tab
3. Create a new account (username and password)
4. You'll be automatically logged in
5. Browse current week's games
6. Make predictions on upcoming games
7. Check your points and prediction history

## Troubleshooting

### Port Already in Use
If port 5000 or 3000 is already in use:
- Backend: Change `PORT` in `backend/server.js` or set `PORT` environment variable
- Frontend: Change port in `frontend/vite.config.js`

### API Errors
If games don't load:
- Check that the backend server is running
- Verify ESPN API endpoints are accessible
- Check browser console for errors

### Database Issues
- The database is created automatically on first run
- If you need to reset, delete `backend/database.db` and restart the server
