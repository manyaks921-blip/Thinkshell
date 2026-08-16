#!/bin/bash

echo "========================================"
echo "🚀 Thinkshell LMS - Backend Runner"
echo "========================================"
echo ""

# Check if virtual environment exists
if [ ! -d "venv" ]; then
    echo "📦 Creating virtual environment..."
    python3 -m venv venv
fi

# Activate virtual environment
echo "🔧 Activating virtual environment..."
source venv/bin/activate

# Install dependencies
echo "📚 Installing dependencies..."
pip install -r requirements.txt

echo ""
echo "========================================"
echo "✅ Setup complete! Starting server..."
echo "========================================"
echo ""

# Run the application
python run.py
