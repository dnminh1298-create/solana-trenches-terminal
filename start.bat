@echo off
cd /d "%~dp0"
echo Starting Solana Trenches Terminal at http://localhost:3000 ...
echo Close this window to stop the app.
start "" http://localhost:3000
npm run dev
