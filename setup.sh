#!/bin/bash

echo "🚀 AlertSphere Setup & Launch Script"
echo "===================================="

# Check if Python is installed
if ! command -v python3 &> /dev/null; then
    echo "❌ Python3 not found. Please install Python3 first."
    exit 1
fi

# Check if pip is installed
if ! command -v pip3 &> /dev/null; then
    echo "❌ pip3 not found. Please install pip3 first."
    exit 1
fi

echo "✅ Python3 and pip3 found"

# Install required packages
echo "📦 Installing dependencies..."
pip3 install flask flask-socketio flask-cors

# Create requirements.txt if it doesn't exist
if [ ! -f "requirements.txt" ]; then
    echo "📝 Creating requirements.txt..."
    cat > requirements.txt << EOF
Flask==2.3.3
Flask-SocketIO==5.3.6
Flask-CORS==4.0.0
EOF
fi

# Create run.py if it doesn't exist
if [ ! -f "run.py" ]; then
    echo "📝 Creating run.py..."
    cat > run.py << EOF
from app import app, socketio

if __name__ == '__main__':
    socketio.run(app, debug=True, host='0.0.0.0', port=5000)
EOF
fi

echo "✅ Setup complete!"
echo ""
echo "🌐 Starting AlertSphere..."
echo "📍 Open http://localhost:5000 in your browser"
echo "🛑 Press Ctrl+C to stop"
echo ""

# Start the application
python3 run.py