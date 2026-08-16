#!/bin/bash

echo "========================================"
echo "🚀 Thinkshell LMS - Frontend Runner"
echo "========================================"
echo ""

# Check if node_modules exists
if [ ! -d "node_modules" ]; then
    echo "📦 Installing dependencies..."
    npm install
fi

echo "🎨 Starting React development server..."
echo "📡 Frontend: http://localhost:3000"
echo "========================================
"

npm start