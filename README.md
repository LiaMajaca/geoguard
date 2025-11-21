# 🛡️ AlertSphere - Advanced Safety Navigation

Real-time safety app with AI-powered risk assessment, danger zone detection, and comprehensive safety features.

## ✨ Features

### 🗺️ Core Safety
- **Live Danger Map**: Interactive heat map with intensity-based risk zones
- **Real-time GPS Tracking**: Continuous location monitoring with path visualization
- **Emergency System**: One-tap emergency reporting with automatic safe zone routing
- **Safe Zone Network**: Police stations, hospitals, churches, and verified safe locations

### 🤖 AI Intelligence
- **Risk Assessment**: AI-powered behavioral pattern analysis
- **Movement Analysis**: Speed calculation and route prediction
- **Smart Recommendations**: Personalized safety suggestions
- **Predictive Alerts**: Time and location-based risk scoring

### 👥 Social Safety
- **Buddy System**: Live location sharing with trusted contacts
- **Incident Reporting**: Photo evidence and anonymous reporting
- **Community Alerts**: Real-time incident notifications

### 🛡️ Advanced Protection
- **Geofencing**: Custom safe zone creation with notifications
- **Safe Route Planning**: Avoid danger zones with optimized routing
- **Multi-layer Maps**: Street, satellite, and terrain views
- **Offline Support**: Cached maps and emergency contacts

## 🚀 One-Command Setup

```bash
./setup.sh
```

That's it! The script will:
- Check prerequisites (Python3, pip3)
- Install all dependencies
- Create missing files
- Launch AlertSphere at http://localhost:5000

## ⌨️ Keyboard Shortcuts

- `E` - Emergency button
- `L` - Center on location
- `R` - Report incident
- `A` - AI assistant
- `B` - Buddy system
- `G` - Geofencing
- `M` - Switch map layer
- `N` - Navigate to safety

## 🔧 Tech Stack

- **Frontend**: HTML5/CSS3/JavaScript + Leaflet.js
- **Backend**: Python Flask + Flask-SocketIO
- **Real-time**: WebSocket connections
- **Maps**: OpenStreetMap + multiple tile providers
- **AI**: Behavioral analysis algorithms

## 📱 Mobile Ready

Fully responsive design with touch-optimized controls and GPS integration.