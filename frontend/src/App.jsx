// src/App.jsx
import { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Polyline, useMap } from 'react-leaflet';
import axios from 'axios';
import { decode } from '@googlemaps/polyline-codec';
import 'leaflet/dist/leaflet.css';

const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;

// Helper component to automatically fit the map to the route bounds
function ChangeView({ bounds }) {
  const map = useMap();
  useEffect(() => {
    if (bounds) {
      map.fitBounds(bounds);
    }
  }, [bounds, map]);
  return null;
}

function App() {
  const [startLocation, setStartLocation] = useState('');
  const [endLocation, setEndLocation] = useState('');
  const [routeInfo, setRouteInfo] = useState(null);
  const [routePath, setRoutePath] = useState([]);
  const [mapBounds, setMapBounds] = useState(null);
  const [loading, setLoading] = useState(false);
  
  const geocodeAddress = async (address) => {
    const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(address)}&key=${GOOGLE_MAPS_API_KEY}&bounds=12.8,77.4|13.2,77.8`;
    try {
        const response = await axios.get(url);
        if (response.data.results && response.data.results.length > 0) {
            const location = response.data.results[0].geometry.location;
            return `${location.lat},${location.lng}`;
        } else {
            throw new Error(`No results found for "${address}"`);
        }
    } catch (error) {
        console.error(`Error geocoding address: ${address}`, error);
        throw error;
    }
  };

  const handleGetRoute = async (event) => {
    event.preventDefault();
    if (!startLocation || !endLocation) return;

    setLoading(true);
    setRouteInfo(null);
    setRoutePath([]);

    try {
      const [startCoords, endCoords] = await Promise.all([
        geocodeAddress(startLocation),
        geocodeAddress(endLocation)
      ]);
      
      const response = await axios.get('http://127.0.0.1:8000/api/v1/route', {
        params: { start_coords: startCoords, end_coords: endCoords }
      });
      
      const { overview_polyline, ...info } = response.data;
      setRouteInfo(info);
      
      const decodedPath = decode(overview_polyline); // Returns [lat, lng] pairs
      setRoutePath(decodedPath);
      
      if (decodedPath.length > 0) {
        const bounds = decodedPath.reduce((acc, point) => acc.extend(point), new window.L.LatLngBounds(decodedPath[0], decodedPath[0]));
        setMapBounds(bounds);
      }

    } catch (error) {
      alert(error.message || "Could not get the route. Please check locations.");
    } finally {
      setLoading(false);
    }
  };

  const center = [12.9716, 77.5946]; //It is Bengaluru's center coordinates

  return (
    <div>
      <MapContainer center={center} zoom={11} className="map-container">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {routePath.length > 0 && <Polyline positions={routePath} color="blue" />}
        <ChangeView bounds={mapBounds} />
      </MapContainer>

      <div className="sidebar">
        <h1>BLR Pulse 🚦</h1>
        <form onSubmit={handleGetRoute}>
          <input type="text" placeholder="Start location" value={startLocation} onChange={(e) => setStartLocation(e.target.value)} required />
          <input type="text" placeholder="End location" value={endLocation} onChange={(e) => setEndLocation(e.target.value)} required />
          <button type="submit" disabled={loading}>{loading ? 'Finding...' : 'Get Route'}</button>
        </form>

        {routeInfo && (
          <div className="info-box">
            <h3>Route Details</h3>
            <p><strong>Distance:</strong> {routeInfo.distance_text}</p>
            <p><strong>Est. Duration:</strong> {routeInfo.duration_in_traffic_text}</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;