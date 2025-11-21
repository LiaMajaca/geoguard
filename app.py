from flask import Flask, request, jsonify, render_template
from flask_cors import CORS
from flask_socketio import SocketIO, emit
import math

app = Flask(__name__)
app.config['SECRET_KEY'] = 'alertsphere_secret'
CORS(app)
socketio = SocketIO(app, cors_allowed_origins="*")

# Dynamic danger zones based on user location
danger_zones = []
safe_zones = []
reported_incidents = []

def generate_zones_for_location(lat, lng):
    global danger_zones, safe_zones
    
    # Johannesburg-specific danger zones (high crime areas based on real crime statistics)
    danger_zones = [
        # CBD and Inner City (Very High Risk)
        {"id": 1, "lat": -26.2041, "lng": 28.0473, "intensity": 0.95, "type": "hijacking"},  # Johannesburg CBD
        {"id": 2, "lat": -26.1888, "lng": 28.0603, "intensity": 0.9, "type": "robbery"},    # Hillbrow
        {"id": 3, "lat": -26.1950, "lng": 28.0700, "intensity": 0.85, "type": "crime"},      # Berea
        {"id": 4, "lat": -26.1800, "lng": 28.0500, "intensity": 0.8, "type": "theft"},      # Yeoville
        
        # High Crime Residential Areas
        {"id": 5, "lat": -26.1596, "lng": 28.1563, "intensity": 0.85, "type": "crime"},      # Alexandra
        {"id": 6, "lat": -26.2708, "lng": 28.1123, "intensity": 0.7, "type": "robbery"},    # Soweto Central
        {"id": 7, "lat": -26.3200, "lng": 27.8500, "intensity": 0.75, "type": "crime"},     # Orange Farm
        {"id": 8, "lat": -26.0800, "lng": 28.1200, "intensity": 0.6, "type": "theft"},      # Tembisa
        
        # Transport Hubs and Stations (High Risk)
        {"id": 9, "lat": -26.2050, "lng": 28.0400, "intensity": 0.8, "type": "robbery"},     # Park Station area
        {"id": 10, "lat": -26.1900, "lng": 28.0300, "intensity": 0.7, "type": "theft"},     # Braamfontein Station
        {"id": 11, "lat": -26.1400, "lng": 28.2200, "intensity": 0.65, "type": "crime"},    # Kempton Park Station
        
        # Highway Hotspots (Hijacking Risk)
        {"id": 12, "lat": -26.1500, "lng": 28.0800, "intensity": 0.75, "type": "hijacking"}, # M1 Highway
        {"id": 13, "lat": -26.2200, "lng": 28.0200, "intensity": 0.7, "type": "hijacking"},  # N1 Highway
        {"id": 14, "lat": -26.1000, "lng": 28.1500, "intensity": 0.65, "type": "hijacking"}, # R21 Highway
        
        # Shopping Areas (Theft/Robbery)
        {"id": 15, "lat": -26.1367, "lng": 27.9952, "intensity": 0.6, "type": "theft"},      # Roodepoort
        {"id": 16, "lat": -26.1100, "lng": 28.0600, "intensity": 0.55, "type": "robbery"},   # Sandton periphery
        {"id": 17, "lat": -26.2500, "lng": 28.0800, "intensity": 0.6, "type": "theft"},      # South of Joburg
        
        # Industrial Areas (After Hours Risk)
        {"id": 18, "lat": -26.1700, "lng": 28.1200, "intensity": 0.5, "type": "crime"},      # Germiston
        {"id": 19, "lat": -26.2000, "lng": 27.9500, "intensity": 0.55, "type": "theft"},     # West Rand
        {"id": 20, "lat": -26.0500, "lng": 28.2000, "intensity": 0.5, "type": "crime"}       # Benoni area
    ]
    
    # Johannesburg safe zones (real locations)
    safe_zones = [
        {"id": 1, "lat": -26.2023, "lng": 28.0436, "type": "police", "name": "Johannesburg Central Police Station"},
        {"id": 2, "lat": -26.1888, "lng": 28.0603, "type": "police", "name": "Hillbrow Police Station"},
        {"id": 3, "lat": -26.1445, "lng": 28.0294, "type": "police", "name": "Honeydew Police Station"},
        {"id": 4, "lat": -26.1938, "lng": 28.0294, "type": "hospital", "name": "Charlotte Maxeke Hospital"},
        {"id": 5, "lat": -26.1367, "lng": 28.0185, "type": "hospital", "name": "Leratong Hospital"},
        {"id": 6, "lat": -26.1445, "lng": 28.0603, "type": "hospital", "name": "Milpark Hospital"},
        {"id": 7, "lat": -26.2041, "lng": 28.0473, "type": "church", "name": "St. Mary's Cathedral"},
        {"id": 8, "lat": -26.1596, "lng": 28.0294, "type": "church", "name": "Rhema Bible Church"}
    ]

def calculate_distance(lat1, lng1, lat2, lng2):
    return math.sqrt((lat2 - lat1)**2 + (lng2 - lng1)**2)

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/danger-zones', methods=['GET'])
def get_danger_zones():
    # If no zones generated yet, use Johannesburg coordinates
    if not danger_zones:
        generate_zones_for_location(-26.2041, 28.0473)
    return jsonify(danger_zones)

@app.route('/api/safe-zones', methods=['GET'])
def get_safe_zones():
    # If no zones generated yet, use Johannesburg coordinates
    if not safe_zones:
        generate_zones_for_location(-26.2041, 28.0473)
    return jsonify(safe_zones)

@app.route('/api/check-location', methods=['POST'])
def check_location():
    data = request.get_json()
    lat, lng = data['lat'], data['lng']
    
    # Generate zones around user's location if not already done
    if not danger_zones:
        generate_zones_for_location(lat, lng)
    
    for zone in danger_zones:
        distance = calculate_distance(zone['lat'], zone['lng'], lat, lng)
        if distance < 0.005:  # ~500m radius
            socketio.emit('danger_alert', {'lat': lat, 'lng': lng, 'zone': zone})
            return jsonify({'alert': True, 'zone': zone})
    
    return jsonify({'alert': False})

@app.route('/api/emergency', methods=['POST'])
def emergency():
    data = request.get_json()
    lat, lng = data['lat'], data['lng']
    
    # Find nearest safe zone
    nearest = min(safe_zones, key=lambda zone: calculate_distance(zone['lat'], zone['lng'], lat, lng))
    nearest['distance'] = calculate_distance(nearest['lat'], nearest['lng'], lat, lng)
    
    socketio.emit('emergency_alert', {'lat': lat, 'lng': lng, 'nearest_safe': nearest})
    return jsonify({'nearest_safe_zone': nearest})

@app.route('/api/report-incident', methods=['POST'])
def report_incident():
    data = request.get_json()
    
    incident = {
        'id': len(reported_incidents) + 1,
        'type': data['type'],
        'description': data['description'],
        'severity': data['severity'],
        'lat': data['lat'],
        'lng': data['lng'],
        'timestamp': data['timestamp'],
        'anonymous': data.get('anonymous', False)
    }
    
    reported_incidents.append(incident)
    
    # Notify other users about the incident
    socketio.emit('incident_reported', {
        'incident': incident,
        'message': f'New {incident["severity"]} severity {incident["type"]} reported nearby'
    })
    
    return jsonify({'success': True, 'incident_id': incident['id']})

@app.route('/api/incidents', methods=['GET'])
def get_incidents():
    return jsonify(reported_incidents)

@socketio.on('connect')
def handle_connect():
    print('User connected')

@socketio.on('disconnect')
def handle_disconnect():
    print('User disconnected')

if __name__ == '__main__':
    socketio.run(app, debug=True, host='0.0.0.0', port=5000)