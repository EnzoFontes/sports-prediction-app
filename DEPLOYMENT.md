# Deployment Guide for Render

This guide will help you deploy the Sports Prediction App to Render.

## Prerequisites

1. A GitHub account
2. A Render account (sign up at https://render.com)
3. Your code pushed to a GitHub repository

## Deployment Steps

### 1. Push Your Code to GitHub

Make sure your code is pushed to a GitHub repository:
```bash
git add .
git commit -m "Prepare for Render deployment"
git push origin main
```

### 2. Create a New Web Service on Render

1. Log in to your Render dashboard
2. Click "New +" and select "Web Service"
3. Connect your GitHub repository
4. Select the repository containing this app

### 3. Configure the Service

Render will automatically detect the `render.yaml` file, but you can also configure manually:

- **Name**: `sports-prediction-app` (or your preferred name)
- **Environment**: `Node`
- **Build Command**: `npm run install:all && npm run build`
- **Start Command**: `npm start`
- **Plan**: Choose Free or Starter plan

### 4. Environment Variables

Render will automatically set:
- `NODE_ENV=production`
- `PORT=10000` (Render sets this automatically)
- `JWT_SECRET` (auto-generated)

You can also manually add environment variables in the Render dashboard if needed.

### 5. Deploy

Click "Create Web Service" and Render will:
1. Install dependencies for both frontend and backend
2. Build the frontend React app
3. Start the backend server

### 6. Access Your App

Once deployed, Render will provide you with a URL like:
`https://sports-prediction-app.onrender.com`

## Important Notes

### Database Persistence

⚠️ **Important**: The SQLite database is stored in the backend directory and will be **ephemeral** on Render's free tier. This means:
- Data will be lost when the service restarts
- For production use, consider:
  - Upgrading to a paid plan with persistent disk
  - Migrating to a PostgreSQL database (Render offers free PostgreSQL)

### Environment Variables

For local development, create a `.env` file in the root directory based on `.env.example`:
```bash
PORT=5000
NODE_ENV=development
JWT_SECRET=your-secret-key-change-in-production
```

### Troubleshooting

1. **Build fails**: Check the build logs in Render dashboard
2. **App doesn't load**: Verify the start command is correct
3. **API errors**: Check that environment variables are set correctly
4. **Database issues**: Remember that SQLite data is ephemeral on free tier

## Updating Your App

After making changes:
1. Push changes to GitHub
2. Render will automatically detect and redeploy (if auto-deploy is enabled)
3. Or manually trigger a deploy from the Render dashboard

## Next Steps

- Set up a PostgreSQL database on Render for persistent data storage
- Configure custom domain (available on paid plans)
- Set up environment-specific configurations
- Add monitoring and logging
