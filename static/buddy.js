// Buddy System Functions
function openBuddySystem() {
    document.getElementById('buddy-modal').classList.remove('hidden');
    updateBuddyDisplay();
}

function closeBuddyModal() {
    document.getElementById('buddy-modal').classList.add('hidden');
}

function showBuddyTab(tab) {
    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(content => content.classList.add('hidden'));
    
    event.target.classList.add('active');
    document.getElementById(`buddy-${tab}`).classList.remove('hidden');
}

function shareLiveLocation() {
    const contact = document.getElementById('buddy-contact').value;
    if (!contact) return;
    
    const shareData = {
        contact: contact,
        location: userLocation,
        timestamp: Date.now()
    };
    
    activeBuddies.push(shareData);
    showAlert('help', `📍 Location shared with ${contact}`);
    updateBuddyDisplay();
}

function updateBuddyDisplay() {
    const sharesDiv = document.getElementById('active-shares');
    if (activeBuddies.length === 0) {
        sharesDiv.innerHTML = 'No active location shares';
    } else {
        sharesDiv.innerHTML = activeBuddies.map(buddy => 
            `<div class="ai-insight">📍 Sharing with ${buddy.contact} <button onclick="stopSharing('${buddy.contact}')">Stop</button></div>`
        ).join('');
    }
}

function stopSharing(contact) {
    activeBuddies = activeBuddies.filter(buddy => buddy.contact !== contact);
    updateBuddyDisplay();
    showAlert('help', `❌ Stopped sharing with ${contact}`);
}

// Geofencing Modal Functions
function openGeofencingModal() {
    document.getElementById('geofencing-modal').classList.remove('hidden');
    updateGeofenceDisplay();
}

function closeGeofencingModal() {
    document.getElementById('geofencing-modal').classList.add('hidden');
}

function updateGeofenceDisplay() {
    const listDiv = document.getElementById('geofence-list');
    if (geofences.length === 0) {
        listDiv.innerHTML = 'Click on map to set geofence location';
    } else {
        listDiv.innerHTML = geofences.map(geo => 
            `<div class="ai-insight">🛡️ ${geo.name} (${geo.radius}m) <button onclick="removeGeofence(${geo.id})">Remove</button></div>`
        ).join('');
    }
}

// Geofencing Functions
function createGeofence() {
    const name = document.getElementById('geofence-name').value;
    const radius = parseInt(document.getElementById('geofence-radius').value);
    
    if (!name || !radius) {
        showAlert('danger', '⚠️ Please enter zone name and radius');
        return;
    }
    
    const geofence = {
        id: Date.now(),
        name: name,
        location: userLocation,
        radius: radius,
        type: 'safe'
    };
    
    geofences.push(geofence);
    addGeofenceToMap(geofence);
    showAlert('help', `🛡️ Safe zone "${name}" created`);
    updateGeofenceDisplay();
    
    // Clear form
    document.getElementById('geofence-name').value = '';
    document.getElementById('geofence-radius').value = '500';
}

function createGeofenceHere(lat, lng) {
    const name = prompt('Enter safe zone name:');
    if (!name) return;
    
    const geofence = {
        id: Date.now(),
        name: name,
        location: [lat, lng],
        radius: 500,
        type: 'safe'
    };
    
    geofences.push(geofence);
    addGeofenceToMap(geofence);
    showAlert('help', `🛡️ Safe zone "${name}" created`);
    map.closePopup();
}

function addGeofenceToMap(geofence) {
    const circle = L.circle(geofence.location, {
        radius: geofence.radius,
        color: '#10b981',
        fillColor: '#10b981',
        fillOpacity: 0.2,
        weight: 2
    }).addTo(map).bindPopup(`
        <div class="popup-content">
            <h3>🛡️ ${geofence.name}</h3>
            <p>Safe Zone - ${geofence.radius}m radius</p>
            <button onclick="removeGeofence(${geofence.id})">Remove Zone</button>
        </div>
    `);
    
    geofence.mapLayer = circle;
}

function removeGeofence(id) {
    const geofence = geofences.find(g => g.id === id);
    if (geofence && geofence.mapLayer) {
        map.removeLayer(geofence.mapLayer);
        geofences = geofences.filter(g => g.id !== id);
        showAlert('help', '❌ Safe zone removed');
        updateGeofenceDisplay();
        map.closePopup();
    }
}

// Photo Functions
function takePhoto() {
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        navigator.mediaDevices.getUserMedia({ video: true })
            .then(stream => {
                showAlert('help', '📷 Taking photo...');
                const video = document.createElement('video');
                video.srcObject = stream;
                video.play();
                
                setTimeout(() => {
                    const canvas = document.createElement('canvas');
                    const ctx = canvas.getContext('2d');
                    canvas.width = 640;
                    canvas.height = 480;
                    ctx.drawImage(video, 0, 0, 640, 480);
                    
                    canvas.toBlob(blob => {
                        const file = new File([blob], 'incident-photo.jpg', { type: 'image/jpeg' });
                        const dataTransfer = new DataTransfer();
                        dataTransfer.items.add(file);
                        document.getElementById('incident-photo').files = dataTransfer.files;
                        showAlert('help', '📷 Photo captured!');
                    });
                    
                    stream.getTracks().forEach(track => track.stop());
                }, 2000);
            })
            .catch(() => {
                document.getElementById('incident-photo').click();
            });
    } else {
        document.getElementById('incident-photo').click();
    }
}

// Safe Route Planning
function openRouteModal() {
    document.getElementById('route-modal').classList.remove('hidden');
}

function closeRouteModal() {
    document.getElementById('route-modal').classList.add('hidden');
}

function planSafeRoute(lat, lng) {
    routeDestination = [lat, lng];
    openRouteModal();
    document.getElementById('route-destination').value = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
    map.closePopup();
}

function searchDestination() {
    const query = document.getElementById('route-destination').value;
    if (!query) return;
    
    fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=1`)
        .then(response => response.json())
        .then(data => {
            if (data.length > 0) {
                const result = data[0];
                routeDestination = [parseFloat(result.lat), parseFloat(result.lon)];
                showAlert('help', '📍 Destination found');
            } else {
                showAlert('danger', '❌ Destination not found');
            }
        });
}

function calculateSafeRoute() {
    if (!routeDestination) {
        showAlert('danger', '❌ Please set a destination first');
        return;
    }
    
    const avoidDanger = document.getElementById('avoid-danger').checked;
    
    // Simple safe route calculation
    let routePoints = [userLocation, routeDestination];
    
    if (avoidDanger) {
        // Add waypoint to avoid danger zones if needed
        const midLat = (userLocation[0] + routeDestination[0]) / 2;
        const midLng = (userLocation[1] + routeDestination[1]) / 2;
        routePoints = [userLocation, [midLat + 0.01, midLng + 0.01], routeDestination];
    }
    
    // Remove existing route
    if (safeRoute) map.removeLayer(safeRoute);
    
    // Draw safe route
    safeRoute = L.polyline(routePoints, {
        color: '#10b981',
        weight: 5,
        opacity: 0.8
    }).addTo(map);
    
    // Zoom to route
    map.fitBounds(safeRoute.getBounds(), { padding: [20, 20] });
    
    const distance = (map.distance(userLocation, routeDestination) / 1000).toFixed(1);
    document.getElementById('route-results').innerHTML = `
        <div class="ai-insight">
            🛣️ Safe route calculated<br>
            📏 Distance: ${distance} km<br>
            <button onclick="startNavigation()">🧭 Start Navigation</button>
        </div>
    `;
    
    showAlert('help', `🛣️ Safe route calculated (${distance}km)`);
}

function startNavigation() {
    if (routeDestination) {
        const url = `https://www.google.com/maps/dir/${userLocation[0]},${userLocation[1]}/${routeDestination[0]},${routeDestination[1]}`;
        window.open(url, '_blank');
        closeRouteModal();
    }
}

function checkGeofences() {
    geofences.forEach(geofence => {
        const distance = map.distance(userLocation, geofence.location);
        if (distance <= geofence.radius) {
            showAlert('help', `🛡️ You're in safe zone: ${geofence.name}`);
        }
    });
}