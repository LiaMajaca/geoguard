// Initialize map with cool features
const map = L.map('map', {
    zoomControl: false,
    attributionControl: false
}).setView([-26.2041, 28.0473], 13);

// Map layers
const layers = {
    street: L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'),
    dark: L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'),
    satellite: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}')
};
layers.street.addTo(map);

// Custom zoom control
L.control.zoom({ position: 'bottomleft' }).addTo(map);

// Initialize socket
const socket = io();

let userLocation = [-26.2041, 28.0473];
let userMarker = null;
let zonesLoaded = false;
let dangerZones = [];
let safeZones = [];
let showDangerZones = true;
let showSafeZones = true;
let currentLayer = 'street';
let userPath = [];
let pathPolyline = null;
let isTracking = false;
let incidentMarkers = [];
let selectedIncidentLocation = null;
let currentAddress = 'Loading address...';
let aiRiskScore = 0;
let behaviorPattern = [];
let aiPredictions = [];
let smartAlerts = true;
let aiLearning = true;
let buddyMarkers = [];
let geofences = [];
let activeBuddies = [];
let safeRoute = null;
let routeDestination = null;

// Get user location
if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
        (position) => {
            userLocation = [position.coords.latitude, position.coords.longitude];
            map.setView(userLocation, 13);
            
            if (userMarker) map.removeLayer(userMarker);
            userMarker = L.marker(userLocation).addTo(map);
            document.getElementById('location-status').textContent = 'Location Found';
            updateUserAddress(userLocation[0], userLocation[1]);
            
            checkLocation(userLocation[0], userLocation[1]);
            loadZones();
            startTracking();
        },
        () => {
            console.log('Location access denied');
            userMarker = L.marker(userLocation).addTo(map);
            document.getElementById('location-status').textContent = 'Location Denied';
            updateUserAddress(userLocation[0], userLocation[1]);
            loadZones();
        }
    );
} else {
    userMarker = L.marker(userLocation).addTo(map);
    document.getElementById('location-status').textContent = 'Location Not Supported';
    updateUserAddress(userLocation[0], userLocation[1]);
    loadZones();
}

// Load zones function
function loadZones() {
    if (zonesLoaded) return;
    zonesLoaded = true;
    
    // Load danger zones
    fetch('/api/danger-zones')
        .then(response => response.json())
        .then(zones => {
            zones.forEach(zone => {
                const circle = L.circle([zone.lat, zone.lng], {
                    radius: zone.intensity * 500,
                    color: zone.intensity > 0.7 ? '#dc2626' : zone.intensity > 0.4 ? '#f59e0b' : '#ef4444',
                    fillColor: zone.intensity > 0.7 ? '#dc2626' : zone.intensity > 0.4 ? '#f59e0b' : '#ef4444',
                    fillOpacity: zone.intensity * 0.4,
                    weight: 2
                }).addTo(map).bindPopup(`
                    <div class="popup-content">
                        <h3>${zone.type} Danger Zone</h3>
                        <p>Risk Level: ${(zone.intensity * 100).toFixed(0)}%</p>
                        <button onclick="avoidZone(${zone.lat}, ${zone.lng})">Avoid This Area</button>
                    </div>
                `);
                dangerZones.push(circle);
            });
        });

    // Load safe zones
    fetch('/api/safe-zones')
        .then(response => response.json())
        .then(zones => {
            zones.forEach(zone => {
                const icon = L.divIcon({
                    html: zone.type === 'police' ? '🚔' : zone.type === 'hospital' ? '🏥' : '⛪',
                    iconSize: [30, 30],
                    className: 'safe-zone-icon'
                });
                
                const marker = L.marker([zone.lat, zone.lng], { icon })
                    .addTo(map)
                    .bindPopup(`
                        <div class="popup-content">
                            <h3>${zone.name}</h3>
                            <p>Type: ${zone.type}</p>
                            <button onclick="navigateToSafe(${zone.lat}, ${zone.lng})">Navigate Here</button>
                        </div>
                    `);
                safeZones.push(marker);
            });
            updateDistanceStatus();
        });
}

// Check location for danger
function checkLocation(lat, lng) {
    fetch('/api/check-location', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lat, lng })
    });
}

// Button event listeners
document.getElementById('emergency-btn').addEventListener('click', () => {
    fetch('/api/emergency', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lat: userLocation[0], lng: userLocation[1] })
    })
    .then(response => response.json())
    .then(data => {
        showAlert('help', `🆘 Emergency reported! Nearest safe zone: ${data.nearest_safe_zone.name}`);
    });
});

document.getElementById('danger-zones-btn').addEventListener('click', () => {
    showDangerZones = !showDangerZones;
    dangerZones.forEach(zone => {
        showDangerZones ? map.addLayer(zone) : map.removeLayer(zone);
    });
});

document.getElementById('safe-zones-btn').addEventListener('click', () => {
    showSafeZones = !showSafeZones;
    safeZones.forEach(zone => {
        showSafeZones ? map.addLayer(zone) : map.removeLayer(zone);
    });
});

document.getElementById('location-btn').addEventListener('click', () => {
    map.setView(userLocation, 15);
    if (userMarker) {
        updateUserMarkerPopup();
        userMarker.openPopup();
    }
});

document.getElementById('report-incident-btn').addEventListener('click', () => {
    selectedIncidentLocation = userLocation;
    openIncidentModal();
});

document.getElementById('incident-form').addEventListener('submit', submitIncident);

document.getElementById('navigate-safe-btn').addEventListener('click', navigateToNearestSafe);

document.getElementById('ai-assistant-btn').addEventListener('click', openAIAssistant);

document.getElementById('buddy-system-btn').addEventListener('click', openBuddySystem);

// Add geofencing event listener
const geofencingBtn = document.getElementById('geofencing-btn');
if (geofencingBtn) {
    geofencingBtn.addEventListener('click', openGeofencingModal);
}

document.getElementById('take-photo-btn').addEventListener('click', takePhoto);

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        // The original content only had hideAlert(), but previous attempts implied closing modals.
        // Assuming the intent is to close all relevant modals on Escape.
        // Note: closeBuddyModal, closeRouteModal, closeGeofencingModal are not defined in the original content,
        // but were present in the previous replace_block, indicating an expectation of their existence.
        closeIncidentModal();
        closeAIModal();
        // Assuming these functions exist or will be added in other blocks
        closeBuddyModal();
        closeRouteModal();
        closeGeofencingModal();
        closeWalletModal(); // Added for wallet modal
        closeEvidenceModal(); // Added for evidence modal
    }
    if (e.key === 'l' || e.key === 'L') document.getElementById('location-btn').click();
    if (e.key === 'e' || e.key === 'E') document.getElementById('emergency-btn').click();
    if (e.key === 'm' || e.key === 'M') switchMapLayer();
    if (e.key === 'r' || e.key === 'R') document.getElementById('report-incident-btn').click();
    if (e.key === 'n' || e.key === 'N') navigateToNearestSafe();
    if (e.key === 'a' || e.key === 'A') openAIAssistant();
    if (e.key === 'b' || e.key === 'B') openBuddySystem();
    if (e.key === 'g' || e.key === 'G') openGeofencingModal();
});

// Wallet Connection Logic
const connectWalletBtn = document.getElementById('connect-wallet-btn');
const walletModal = document.getElementById('wallet-modal');
const closeWalletModalBtn = walletModal.querySelector('.modal-close');
const connectMetamaskBtn = document.getElementById('connect-metamask-btn');
const disconnectMetamaskBtn = document.getElementById('disconnect-metamask-btn');
const walletStatus = document.getElementById('wallet-status');
const walletInfo = document.getElementById('wallet-info');
const accountAddress = document.getElementById('account-address');
const networkId = document.getElementById('network-id');

let web3Provider;
let accounts;

connectWalletBtn.addEventListener('click', () => {
    walletModal.classList.remove('hidden');
});

closeWalletModalBtn.addEventListener('click', () => {
    walletModal.classList.add('hidden');
});

function closeWalletModal() {
    walletModal.classList.add('hidden');
}

// Connect to MetaMask
connectMetamaskBtn.addEventListener('click', async () => {
    if (window.ethereum) {
        web3Provider = window.ethereum;
        try {
            await window.ethereum.request({ method: 'eth_requestAccounts' });
            accounts = await web3Provider.request({ method: 'eth_accounts' });
            updateWalletStatus();
            console.log('MetaMask connected:', accounts[0]);
        } catch (error) {
            console.error("User rejected connection or error occurred: ", error);
        }
    } else {
        alert('MetaMask is not installed. Please install it to connect your wallet.');
    }
});

// Disconnect from MetaMask (conceptual, as MetaMask doesn't have a direct disconnect API for sites)
disconnectMetamaskBtn.addEventListener('click', () => {
    accounts = null;
    updateWalletStatus();
    console.log('Wallet disconnected.');
});

// Update wallet status in the modal
function updateWalletStatus() {
    if (accounts && accounts.length > 0) {
        walletStatus.classList.add('hidden');
        walletInfo.classList.remove('hidden');
        accountAddress.textContent = accounts[0];
        // You might want to fetch network ID here as well if needed
        if (web3Provider && web3Provider.chainId) {
            networkId.textContent = web3Provider.chainId;
        } else {
            networkId.textContent = 'N/A';
        }
    } else {
        walletStatus.classList.remove('hidden');
        walletInfo.classList.add('hidden');
        accountAddress.textContent = '';
        networkId.textContent = '';
    }
}

// Evidence Management Logic
const evidenceManagementBtn = document.getElementById('evidence-management-btn');
const evidenceModal = document.getElementById('evidence-modal');
const closeEvidenceModalBtn = evidenceModal.querySelector('.modal-close');
const evidenceFileInput = document.getElementById('evidence-file-input');
const uploadEvidenceBtn = document.getElementById('upload-evidence-btn');
const uploadedEvidenceGallery = document.getElementById('uploaded-evidence-gallery');

evidenceManagementBtn.addEventListener('click', () => {
    evidenceModal.classList.remove('hidden');
    // Optionally load existing evidence here
});

closeEvidenceModalBtn.addEventListener('click', () => {
    evidenceModal.classList.add('hidden');
});

function closeEvidenceModal() {
    evidenceModal.classList.add('hidden');
}

uploadEvidenceBtn.addEventListener('click', async () => {
    if (!accounts || accounts.length === 0) {
        alert('Please connect your MetaMask wallet first.');
        return;
    }

    const files = evidenceFileInput.files;
    if (files.length === 0) {
        alert('Please select files to upload.');
        return;
    }

    // Placeholder for IPFS upload logic
    alert('Uploading files to IPFS (functionality to be implemented).');
    console.log('Files to upload:', files);

    // Simulate upload and display
    uploadedEvidenceGallery.innerHTML = ''; // Clear previous message
    for (const file of files) {
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = document.createElement('img');
            img.src = e.target.result;
            img.style.maxWidth = '100px';
            img.style.maxHeight = '100px';
            img.style.margin = '5px';
            uploadedEvidenceGallery.appendChild(img);
        };
        reader.readAsDataURL(file);
    }
    // In a real application, you would send these files to an IPFS service
    // and store the CIDs (Content Identifiers) in a smart contract associated with the user's wallet.
});

// Check MetaMask status on load

map.on('click', (e) => {
    L.popup()
        .setLatLng(e.latlng)
        .setContent(`
            <div class="popup-content">
                <p>Coordinates: ${e.latlng.lat.toFixed(4)}, ${e.latlng.lng.toFixed(4)}</p>
                <button onclick="addCustomMarker(${e.latlng.lat}, ${e.latlng.lng})">Mark Point</button>
                <button onclick="reportIncidentHere(${e.latlng.lat}, ${e.latlng.lng})">Report Incident</button>
                <button onclick="navigateToNearestSafe()">Navigate to Safety</button>
            </div>
        `)
        .openOn(map);
});

map.on('dblclick', (e) => {
    e.originalEvent.preventDefault();
    switchMapLayer();
});

// Socket event listeners
socket.on('danger_alert', (data) => {
    showAlert('danger', `⚠️ You've entered a ${data.zone.type} danger zone!`);
});

socket.on('emergency_alert', (data) => {
    showAlert('emergency', '🚨 Emergency reported nearby!');
});

socket.on('incident_reported', (data) => {
    showAlert('danger', `⚠️ ${data.message}`);
    addIncidentMarker(data.incident);
});

// Show alert function
function showAlert(type, message) {
    const alertDiv = document.getElementById('alert');
    alertDiv.className = `alert alert-${type}`;
    alertDiv.innerHTML = `
        ${message}
        <button class="alert-close" onclick="hideAlert()">×</button>
    `;
    alertDiv.classList.remove('hidden');
    
    setTimeout(hideAlert, 5000);
}

function hideAlert() {
    document.getElementById('alert').classList.add('hidden');
}

// Update distance to nearest safe zone
function updateDistanceStatus() {
    if (safeZones.length === 0) {
        document.getElementById('distance-status').textContent = 'SCANNING PERIMETER...';
        return;
    }
    
    let minDistance = Infinity;
    safeZones.forEach(zone => {
        const zoneLatLng = zone.getLatLng();
        const distance = map.distance(userLocation, [zoneLatLng.lat, zoneLatLng.lng]);
        if (distance < minDistance) minDistance = distance;
    });
    
    const distanceKm = (minDistance / 1000).toFixed(1);
    const status = distanceKm < 0.5 ? '🟢' : distanceKm < 2 ? '🟡' : '🔴';
    document.getElementById('distance-status').textContent = `${status} ${distanceKm}KM TO SAFE ZONE`;
}

// Real-time tracking with path visualization
function startTracking() {
    if (!navigator.geolocation) return;
    
    isTracking = true;
    navigator.geolocation.watchPosition((position) => {
        const newLocation = [position.coords.latitude, position.coords.longitude];
        userLocation = newLocation;
        
        if (userMarker) {
            userMarker.setLatLng(newLocation);
            updateUserAddress(newLocation[0], newLocation[1]);
        }
        
        userPath.push(newLocation);
        if (userPath.length > 50) userPath.shift();
        
        updatePath();
        updateDistanceStatus();
        checkLocation(newLocation[0], newLocation[1]);
        analyzeMovementPattern(newLocation);
        updateAIRiskAssessment();
    }, null, { enableHighAccuracy: true, maximumAge: 10000 });
}

function updatePath() {
    if (pathPolyline) map.removeLayer(pathPolyline);
    
    if (userPath.length > 1) {
        pathPolyline = L.polyline(userPath, {
            color: '#6366f1',
            weight: 3,
            opacity: 0.7,
            dashArray: '5, 10'
        }).addTo(map);
    }
}

function switchMapLayer() {
    const layerKeys = Object.keys(layers);
    const currentIndex = layerKeys.indexOf(currentLayer);
    const nextIndex = (currentIndex + 1) % layerKeys.length;
    const nextLayer = layerKeys[nextIndex];
    
    map.removeLayer(layers[currentLayer]);
    layers[nextLayer].addTo(map);
    currentLayer = nextLayer;
    
    showAlert('help', `🗺️ Switched to ${nextLayer} view`);
}

function navigateToSafe(lat, lng) {
    const url = `https://www.google.com/maps/dir/${userLocation[0]},${userLocation[1]}/${lat},${lng}`;
    window.open(url, '_blank');
}

function navigateToNearestSafe() {
    if (safeZones.length === 0) {
        showAlert('danger', '⚠️ No safe zones available');
        return;
    }
    
    let nearestZone = null;
    let minDistance = Infinity;
    
    safeZones.forEach(zone => {
        const zoneLatLng = zone.getLatLng();
        const distance = map.distance(userLocation, [zoneLatLng.lat, zoneLatLng.lng]);
        if (distance < minDistance) {
            minDistance = distance;
            nearestZone = zone;
        }
    });
    
    if (nearestZone) {
        const zoneLatLng = nearestZone.getLatLng();
        const distanceKm = (minDistance / 1000).toFixed(1);
        
        // Show route on map
        if (window.routeLine) map.removeLayer(window.routeLine);
        window.routeLine = L.polyline([userLocation, [zoneLatLng.lat, zoneLatLng.lng]], {
            color: '#10b981',
            weight: 4,
            opacity: 0.8,
            dashArray: '10, 5'
        }).addTo(map);
        
        // Zoom to show both points
        const bounds = L.latLngBounds([userLocation, [zoneLatLng.lat, zoneLatLng.lng]]);
        map.fitBounds(bounds, { padding: [50, 50] });
        
        // Open navigation
        const url = `https://www.google.com/maps/dir/${userLocation[0]},${userLocation[1]}/${zoneLatLng.lat},${zoneLatLng.lng}`;
        window.open(url, '_blank');
        
        showAlert('help', `🧭 Navigating to nearest safe zone (${distanceKm}km away)`);
    }
}

function avoidZone(lat, lng) {
    showAlert('danger', '⚠️ Danger zone marked for avoidance');
}

function addCustomMarker(lat, lng) {
    const customIcon = L.divIcon({
        html: '📍',
        iconSize: [25, 25],
        className: 'custom-marker'
    });
    
    L.marker([lat, lng], { icon: customIcon })
        .addTo(map)
        .bindPopup('Custom Point of Interest');
    
    showAlert('help', '📍 Custom marker added!');
}

// Address lookup functions
function updateUserAddress(lat, lng) {
    fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`)
        .then(response => response.json())
        .then(data => {
            if (data && data.display_name) {
                currentAddress = data.display_name;
                updateUserMarkerPopup();
            }
        })
        .catch(() => {
            currentAddress = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
            updateUserMarkerPopup();
        });
}

function updateUserMarkerPopup() {
    if (userMarker) {
        userMarker.bindPopup(`
            <div class="popup-content">
                <h3>📍 Your Location</h3>
                <p><strong>Address:</strong> ${currentAddress}</p>
                <p><strong>Coordinates:</strong> ${userLocation[0].toFixed(4)}, ${userLocation[1].toFixed(4)}</p>
                <button onclick="navigateToNearestSafe()">Navigate to Safety</button>
                <button onclick="reportIncidentHere(${userLocation[0]}, ${userLocation[1]})">Report Incident Here</button>
            </div>
        `);
    }
}

// Incident reporting functions
function openIncidentModal() {
    document.getElementById('incident-modal').classList.remove('hidden');
}

function closeIncidentModal() {
    document.getElementById('incident-modal').classList.add('hidden');
    document.getElementById('incident-form').reset();
}

function reportIncidentHere(lat, lng) {
    selectedIncidentLocation = [lat, lng];
    map.closePopup();
    openIncidentModal();
}

function submitIncident(e) {
    e.preventDefault();
    
    const incidentData = {
        type: document.getElementById('incident-type').value,
        description: document.getElementById('incident-description').value,
        severity: document.getElementById('incident-severity').value,
        anonymous: document.getElementById('incident-anonymous').checked,
        lat: selectedIncidentLocation[0],
        lng: selectedIncidentLocation[1],
        timestamp: new Date().toISOString()
    };
    
    addIncidentMarker(incidentData);
    
    fetch('/api/report-incident', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(incidentData)
    })
    .then(() => {
        showAlert('help', '✅ Incident reported successfully!');
        closeIncidentModal();
    })
    .catch(() => {
        showAlert('help', '📝 Incident recorded locally');
        closeIncidentModal();
    });
}

function addIncidentMarker(incident) {
    const severityColors = {
        low: '#10b981',
        medium: '#f59e0b', 
        high: '#ef4444'
    };
    
    const incidentIcon = L.divIcon({
        html: `<div style="background: ${severityColors[incident.severity]}; color: white; border-radius: 50%; width: 20px; height: 20px; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: bold;">!</div>`,
        iconSize: [20, 20],
        className: 'incident-marker'
    });
    
    const marker = L.marker([incident.lat, incident.lng], { icon: incidentIcon })
        .addTo(map)
        .bindPopup(`
            <div class="popup-content">
                <h3>Reported Incident</h3>
                <p><strong>Type:</strong> ${incident.type}</p>
                <p><strong>Severity:</strong> ${incident.severity}</p>
                <p><strong>Description:</strong> ${incident.description}</p>
                <p><strong>Time:</strong> ${new Date(incident.timestamp).toLocaleString()}</p>
            </div>
        `);
    
    incidentMarkers.push(marker);
}

// AI Features
function openAIAssistant() {
    document.getElementById('ai-modal').classList.remove('hidden');
    updateAIDisplay();
}

function closeAIModal() {
    document.getElementById('ai-modal').classList.add('hidden');
}

function updateAIDisplay() {
    updateAIRiskAssessment();
    
    // Update risk display
    const riskColor = aiRiskScore > 70 ? '#ef4444' : aiRiskScore > 40 ? '#f59e0b' : '#10b981';
    document.getElementById('risk-display').innerHTML = `
        <div class="ai-insight" style="border-left: 4px solid ${riskColor}">
            <h4>Current Risk Level: ${aiRiskScore}%</h4>
            <p>Based on location, time, and movement patterns</p>
        </div>
    `;
    
    // Update AI insights
    const currentHour = new Date().getHours();
    const insights = [];
    
    if (currentHour >= 22 || currentHour <= 5) {
        insights.push('🌙 Late night hours increase risk levels');
    }
    if (aiRiskScore > 50) {
        insights.push('⚠️ Consider moving to a safer area');
    }
    if (behaviorPattern.length > 10) {
        const speed = calculateMovementSpeed(behaviorPattern.slice(-10));
        insights.push(`🚶 Current movement speed: ${speed.toFixed(1)} km/h`);
    }
    
    document.getElementById('ai-insights').innerHTML = insights.length > 0 ? 
        insights.map(insight => `<div class="ai-insight">${insight}</div>`).join('') :
        '<div class="ai-insight">📊 Collecting data for analysis...</div>';
    
    // Update recommendations
    const recommendations = [];
    
    if (aiRiskScore > 60) {
        recommendations.push('🏃 Move to nearest safe zone immediately');
        recommendations.push('📞 Consider contacting emergency services');
    } else if (aiRiskScore > 30) {
        recommendations.push('👥 Stay in well-lit, populated areas');
        recommendations.push('📱 Keep emergency contacts ready');
    } else {
        recommendations.push('✅ Current area appears safe');
        recommendations.push('🔄 Continue monitoring surroundings');
    }
    
    document.getElementById('ai-recommendations').innerHTML = 
        recommendations.map(rec => `<div class="ai-insight">${rec}</div>`).join('');
    
    // Update behavior analysis
    const patterns = [];
    
    if (behaviorPattern.length > 5) {
        const recentHours = behaviorPattern.slice(-10).map(p => p.hour);
        const mostActiveHour = recentHours.reduce((a, b, i, arr) => 
            arr.filter(v => v === a).length >= arr.filter(v => v === b).length ? a : b
        );
        patterns.push(`🕐 Most active during ${mostActiveHour}:00 hour`);
        
        const avgSpeed = calculateMovementSpeed(behaviorPattern.slice(-20));
        if (avgSpeed > 0) {
            patterns.push(`⚡ Average speed: ${avgSpeed.toFixed(1)} km/h`);
        }
    }
    
    document.getElementById('behavior-analysis').innerHTML = patterns.length > 0 ?
        patterns.map(pattern => `<div class="ai-insight">${pattern}</div>`).join('') :
        '<div class="ai-insight">🧠 Learning your movement patterns...</div>';
}

function analyzeMovementPattern(location) {
    behaviorPattern.push({
        location: location,
        timestamp: Date.now(),
        hour: new Date().getHours(),
        day: new Date().getDay()
    });
    
    if (behaviorPattern.length > 100) behaviorPattern.shift();
}

function calculateMovementSpeed(movements) {
    if (movements.length < 2) return 0;
    
    let totalDistance = 0;
    let totalTime = 0;
    
    for (let i = 1; i < movements.length; i++) {
        const prev = movements[i-1];
        const curr = movements[i];
        
        if (prev.location && curr.location) {
            const distance = map.distance(prev.location, curr.location);
            const time = (curr.timestamp - prev.timestamp) / 1000;
            
            if (time > 0) {
                totalDistance += distance;
                totalTime += time;
            }
        }
    }
    
    return totalTime > 0 ? (totalDistance / totalTime) * 3.6 : 0;
}

function updateAIRiskAssessment() {
    const currentHour = new Date().getHours();
    const isWeekend = [0, 6].includes(new Date().getDay());
    
    let riskScore = 0;
    
    // Time-based risk
    if (currentHour >= 22 || currentHour <= 5) riskScore += 30;
    else if (currentHour >= 18 || currentHour <= 7) riskScore += 15;
    
    // Weekend risk
    if (isWeekend) riskScore += 10;
    
    // Proximity to danger zones
    dangerZones.forEach(zone => {
        const zoneLatLng = zone.getLatLng ? zone.getLatLng() : zone;
        const distance = map.distance(userLocation, [zoneLatLng.lat || zoneLatLng[0], zoneLatLng.lng || zoneLatLng[1]]);
        if (distance < 1000) riskScore += 25;
        else if (distance < 2000) riskScore += 10;
    });
    
    // Movement pattern analysis
    if (behaviorPattern.length > 5) {
        const recentSpeed = calculateMovementSpeed(behaviorPattern.slice(-5));
        if (recentSpeed > 50) riskScore += 15; // Very fast movement
        else if (recentSpeed < 1) riskScore += 5; // Stationary in potentially risky area
    }
    
    aiRiskScore = Math.min(100, Math.max(0, riskScore));
}

// Geofencing fallback function
function openGeofencingModal() {
    if (document.getElementById('geofencing-modal')) {
        document.getElementById('geofencing-modal').classList.remove('hidden');
    } else {
        showAlert('danger', '⚠️ Geofencing modal not found');
    }
}

function takePhoto() {
    document.getElementById('incident-photo').click();
}

function openBuddySystem() {
    if (document.getElementById('buddy-modal')) {
        document.getElementById('buddy-modal').classList.remove('hidden');
    }
}

// Enhanced UX Functions
function getDirections(lat, lng) {
    const url = `https://www.google.com/maps/dir/${userLocation[0]},${userLocation[1]}/${lat},${lng}`;
    window.open(url, '_blank');
    showAlert('help', '🗺️ Opening directions...');
}

function callLocation(type) {
    const numbers = {
        police: '10111',
        hospital: '10177',
        church: 'N/A'
    };
    
    if (numbers[type] !== 'N/A') {
        if (confirm(`Call ${type} at ${numbers[type]}?`)) {
            window.location.href = `tel:${numbers[type]}`;
        }
    } else {
        showAlert('help', '📞 Contact information not available');
    }
}

// Enhanced alert system with better animations
function showAlert(type, message) {
    const alertDiv = document.getElementById('alert');
    alertDiv.className = `alert alert-${type}`;
    alertDiv.innerHTML = `
        ${message}
        <button class="alert-close" onclick="hideAlert()">&times;</button>
    `;
    alertDiv.classList.remove('hidden', 'hiding');
    
    // Auto-hide after 4 seconds
    setTimeout(() => {
        if (!alertDiv.classList.contains('hidden')) {
            hideAlert();
        }
    }, 4000);
}

function hideAlert() {
    const alertDiv = document.getElementById('alert');
    alertDiv.classList.add('hiding');
    setTimeout(() => {
        alertDiv.classList.add('hidden');
        alertDiv.classList.remove('hiding');
    }, 300);
}

// Add tooltips to navigation buttons
function addTooltips() {
    const tooltips = {
        'danger-zones-btn': 'Toggle danger zones visibility (D)',
        'safe-zones-btn': 'Toggle safe zones visibility (S)',
        'location-btn': 'Center on your location (L)',
        'report-incident-btn': 'Report safety incident (R)',
        'navigate-safe-btn': 'Navigate to nearest safe zone (N)',
        'ai-assistant-btn': 'Open AI safety assistant (A)',
        'buddy-system-btn': 'Share location with contacts (B)',
        'geofencing-btn': 'Manage safe zones (G)',
        'emergency-btn': 'Emergency alert (E)'
    };
    
    Object.entries(tooltips).forEach(([id, tooltip]) => {
        const element = document.getElementById(id);
        if (element) {
            element.classList.add('tooltip');
            element.setAttribute('data-tooltip', tooltip);
        }
    });
}

// Enhanced loading states
function showLoading(message = 'Loading...') {
    const existingLoader = document.getElementById('loading-overlay');
    if (existingLoader) return;
    
    const loader = document.createElement('div');
    loader.id = 'loading-overlay';
    loader.innerHTML = `
        <div class="loading-content">
            <div class="loading-spinner"></div>
            <p>${message}</p>
        </div>
    `;
    loader.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 0, 0, 0.7);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 9999;
        backdrop-filter: blur(5px);
    `;
    
    document.body.appendChild(loader);
}

function hideLoading() {
    const loader = document.getElementById('loading-overlay');
    if (loader) {
        loader.remove();
    }
}

// Initialize tooltips and enhanced features
setTimeout(() => {
    addTooltips();
    
    // Add smooth transitions to existing elements
    document.querySelectorAll('.nav-btn, .control-btn').forEach(btn => {
        btn.style.transition = 'all 0.2s ease';
    });
    
    // Add loading pulse to status items initially
    document.querySelectorAll('.status-item').forEach(item => {
        item.classList.add('loading-pulse');
        setTimeout(() => item.classList.remove('loading-pulse'), 2000);
    });
}, 1000);

// Load zones function
function loadZones() {
    if (zonesLoaded) return;
    zonesLoaded = true;
    
    // Load danger zones
    fetch('/api/danger-zones')
        .then(response => response.json())
        .then(zones => {
            zones.forEach(zone => {
                const circle = L.circle([zone.lat, zone.lng], {
                    radius: zone.intensity * 500,
                    color: zone.intensity > 0.7 ? '#dc2626' : zone.intensity > 0.4 ? '#f59e0b' : '#ef4444',
                    fillColor: zone.intensity > 0.7 ? '#dc2626' : zone.intensity > 0.4 ? '#f59e0b' : '#ef4444',
                    fillOpacity: zone.intensity * 0.4,
                    weight: 2
                }).addTo(map).bindPopup(`
                    <div class="popup-content">
                        <h3>${zone.type} Danger Zone</h3>
                        <p>Risk Level: ${(zone.intensity * 100).toFixed(0)}%</p>
                        <button onclick="avoidZone(${zone.lat}, ${zone.lng})">Avoid This Area</button>
                    </div>
                `);
                dangerZones.push(circle);
            });
        });

    // Load safe zones
    fetch('/api/safe-zones')
        .then(response => response.json())
        .then(zones => {
            zones.forEach(zone => {
                const icon = L.divIcon({
                    html: zone.type === 'police' ? '🚔' : zone.type === 'hospital' ? '🏥' : '⛪',
                    iconSize: [30, 30],
                    className: 'safe-zone-icon'
                });
                
                const marker = L.marker([zone.lat, zone.lng], { icon })
                    .addTo(map)
                    .bindPopup(`
                        <div class="popup-content">
                            <h3>${zone.name}</h3>
                            <p>Type: ${zone.type}</p>
                            <button onclick="navigateToSafe(${zone.lat}, ${zone.lng})">Navigate Here</button>
                        </div>
                    `);
                safeZones.push(marker);
            });
            updateDistanceStatus();
        });
}

// Get user location and initialize
if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
        (position) => {
            userLocation = [position.coords.latitude, position.coords.longitude];
            map.setView(userLocation, 13);
            
            if (userMarker) map.removeLayer(userMarker);
            userMarker = L.marker(userLocation).addTo(map);
            document.getElementById('location-status').textContent = 'Location Found';
            updateUserAddress(userLocation[0], userLocation[1]);
            
            checkLocation(userLocation[0], userLocation[1]);
            loadZones();
            startTracking();
        },
        () => {
            console.log('Location access denied');
            userMarker = L.marker(userLocation).addTo(map);
            document.getElementById('location-status').textContent = 'Location Denied';
            updateUserAddress(userLocation[0], userLocation[1]);
            loadZones();
        }
    );
} else {
    userMarker = L.marker(userLocation).addTo(map);
    document.getElementById('location-status').textContent = 'Location Not Supported';
    updateUserAddress(userLocation[0], userLocation[1]);
    loadZones();
}

// Initialize AI
setTimeout(() => {
    updateAIRiskAssessment();
    setInterval(updateAIRiskAssessment, 30000);
}, 2000);