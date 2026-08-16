@echo off
echo ========================================
echo 🚀 Thinkshell LMS - Frontend Runner
echo ========================================
echo.

if not exist "node_modules" (
    echo 📦 Installing dependencies...
    npm install
)

echo 🎨 Starting React development server...
echo 📡 Frontend: http://localhost:3000
echo ========================================
echo.

npm start
