#!/bin/bash
echo "🚀 Setting up SplitSmart..."

echo ""
echo "📦 Installing backend dependencies..."
cd backend && npm install
cd ..

echo ""
echo "📦 Installing frontend dependencies..."
cd frontend && npm install
cd ..

echo ""
echo "✅ Setup complete!"
echo ""
echo "To run the app:"
echo "  Terminal 1:  cd backend && node server.js"
echo "  Terminal 2:  cd frontend && npm start"
echo ""
echo "App will open at: http://localhost:3000"
echo "API running at:   http://localhost:5000"
