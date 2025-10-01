import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap, useMapEvents, Circle } from 'react-leaflet';
import L from 'leaflet';

// Fix Leaflet marker icon issue
import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';

// CSS fix for Leaflet tiles z-index and rendering issues
const leafletFixStyles = `
  .leaflet-container {
    width: 100%;
    height: 100%;
    z-index: 1;
  }
  .leaflet-tile-pane {
    z-index: 1 !important;
  }
  .leaflet-overlay-pane {
    z-index: 2 !important;
  }
  .leaflet-marker-pane {
    z-index: 3 !important;
  }
  .leaflet-popup-pane {
    z-index: 4 !important;
  }
  .leaflet-tile {
    visibility: visible !important;
  }
`;

const DefaultIcon = L.icon({
    iconUrl: icon,
    shadowUrl: iconShadow,
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [0, -41],
});
L.Marker.prototype.options.icon = DefaultIcon;

// Custom colored marker icons for different issue types
const createColoredIcon = (color: string) => {
    return L.divIcon({
        className: 'custom-marker',
        html: `
            <div style="
                background: ${color};
                width: 30px;
                height: 30px;
                border-radius: 50% 50% 50% 0;
                transform: rotate(-45deg);
                border: 3px solid white;
                box-shadow: 0 2px 8px rgba(0,0,0,0.3);
                display: flex;
                align-items: center;
                justify-content: center;
            ">
                <div style="
                    transform: rotate(45deg);
                    font-size: 14px;
                "></div>
            </div>
        `,
        iconSize: [30, 30],
        iconAnchor: [15, 30],
        popupAnchor: [0, -30],
    });
};

// Worker location icon with pulsing effect
const workerLocationIcon = L.divIcon({
    className: 'worker-location-marker',
    html: `
        <div style="position: relative;">
            <div style="
                background: #3b82f6;
                width: 16px;
                height: 16px;
                border-radius: 50%;
                border: 3px solid white;
                box-shadow: 0 2px 8px rgba(59, 130, 246, 0.5);
                position: relative;
                z-index: 2;
            "></div>
            <div style="
                position: absolute;
                top: 50%;
                left: 50%;
                transform: translate(-50%, -50%);
                width: 40px;
                height: 40px;
                border-radius: 50%;
                background: rgba(59, 130, 246, 0.2);
                animation: pulse 2s infinite;
            "></div>
        </div>
        <style>
            @keyframes pulse {
                0% { transform: translate(-50%, -50%) scale(0.5); opacity: 1; }
                100% { transform: translate(-50%, -50%) scale(1.5); opacity: 0; }
            }
        </style>
    `,
    iconSize: [40, 40],
    iconAnchor: [20, 20],
});

// Issue type colors mapping
const ISSUE_COLORS: Record<string, string> = {
    'pothole': '#f97316',      // orange
    'drainage': '#3b82f6',     // blue
    'road_damage': '#ef4444',  // red
    'streetlight': '#eab308',  // yellow
    'footpath': '#a855f7',     // purple
    'other': '#6b7280',        // gray
};

export interface MapMarker {
    id: string;
    position: [number, number];
    title?: string;
    issueType?: string;
    description?: string;
    location?: string;
    imageUrl?: string;
    onAccept?: () => void;
}

interface MapComponentProps {
    interactive?: boolean;
    onLocationSelect?: (lat: number, lng: number) => void;
    markers?: MapMarker[];
    center?: [number, number];
    workerLocation?: [number, number] | null;
    showWorkerLocation?: boolean;
    onCenterOnMe?: () => void;
}

function LocationMarker({ onSelect, initialPosition }: { onSelect?: (lat: number, lng: number) => void; initialPosition?: [number, number] }) {
    const [position, setPosition] = React.useState<L.LatLng | null>(
        initialPosition ? L.latLng(initialPosition[0], initialPosition[1]) : null
    );

    // Sync with external initialPosition changes
    useEffect(() => {
        if (initialPosition) {
            const newPos = L.latLng(initialPosition[0], initialPosition[1]);
            // eslint-disable-next-line react-hooks/exhaustive-deps
            setPosition(prev => {
                if (!prev || prev.lat !== newPos.lat || prev.lng !== newPos.lng) {
                    return newPos;
                }
                return prev;
            });
        }
    }, [initialPosition]);

    const map = useMapEvents({
        click(e) {
            if (onSelect) {
                setPosition(e.latlng);
                onSelect(e.latlng.lat, e.latlng.lng);
                map.flyTo(e.latlng, Math.max(map.getZoom(), 15));
            }
        },
        locationfound(e) {
            setPosition(e.latlng);
            if (onSelect) {
                onSelect(e.latlng.lat, e.latlng.lng);
            }
            map.flyTo(e.latlng, 15);
        },
    });

    return position === null ? null : (
        <Marker position={position} />
    );
}

// Component to fly to location when it changes
function FlyToLocation({ position, zoom = 12 }: { position: [number, number] | null; zoom?: number }) {
    const map = useMap();

    useEffect(() => {
        if (position) {
            // Small delay to ensure map is fully ready before flying
            const timeout = setTimeout(() => {
                map.invalidateSize(); // Force recalculate map size
                map.flyTo(position, zoom, {
                    duration: 1.5 // Smooth animation duration
                });
            }, 100);
            return () => clearTimeout(timeout);
        }
    }, [position, map, zoom]);

    return null;
}

// Component to fix map size on mount
function MapSizeFixer() {
    const map = useMap();

    useEffect(() => {
        // Multiple invalidateSize calls to handle various rendering scenarios
        const timers = [
            setTimeout(() => map.invalidateSize(), 0),
            setTimeout(() => map.invalidateSize(), 100),
            setTimeout(() => map.invalidateSize(), 300),
        ];
        return () => timers.forEach(t => clearTimeout(t));
    }, [map]);

    return null;
}

export function MapComponent({
    interactive = false,
    onLocationSelect,
    markers = [],
    center,
    workerLocation = null,
    showWorkerLocation = false,
}: MapComponentProps) {
    const [mapReady, setMapReady] = useState(false);
    const defaultPosition: [number, number] = workerLocation || center || [20.5937, 78.9629];
    const initialZoom = workerLocation ? 12 : 5;

    // Inject CSS fix on mount
    useEffect(() => {
        const styleId = 'leaflet-fix-styles';
        if (!document.getElementById(styleId)) {
            const style = document.createElement('style');
            style.id = styleId;
            style.innerHTML = leafletFixStyles;
            document.head.appendChild(style);
        }

        // Use requestAnimationFrame to defer state update and avoid sync-setState warning
        const handle = requestAnimationFrame(() => setMapReady(true));
        return () => cancelAnimationFrame(handle);
    }, []);

    if (!mapReady) {
        return (
            <div className="h-full w-full rounded-lg bg-gray-100 flex items-center justify-center" style={{ minHeight: '300px' }}>
                <div className="text-gray-500 animate-pulse">Loading map...</div>
            </div>
        );
    }

    return (
        <MapContainer
            center={defaultPosition}
            zoom={initialZoom}
            className="h-full w-full rounded-lg"
            style={{ height: '100%', minHeight: '300px', zIndex: 1 }}
        >
            <MapSizeFixer />
            <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            {/* Fly to worker location or center when available */}
            {(workerLocation || center) && <FlyToLocation position={workerLocation || center || null} />}

            {interactive && <LocationMarker onSelect={onLocationSelect} initialPosition={center} />}

            {/* Worker location marker with pulse effect */}
            {showWorkerLocation && workerLocation && (
                <>
                    <Circle
                        center={workerLocation}
                        radius={5000}
                        pathOptions={{
                            color: '#3b82f6',
                            fillColor: '#3b82f6',
                            fillOpacity: 0.1,
                            weight: 1,
                        }}
                    />
                    <Marker position={workerLocation} icon={workerLocationIcon}>
                        <Popup>
                            <div className="text-center p-1">
                                <p className="font-bold text-blue-600">📍 Your Location</p>
                            </div>
                        </Popup>
                    </Marker>
                </>
            )}

            {/* Issue markers with colored icons and popups */}
            {markers.map((marker) => {
                const markerColor = ISSUE_COLORS[marker.issueType || 'other'] || ISSUE_COLORS.other;
                const coloredIcon = createColoredIcon(markerColor);

                return (
                    <Marker
                        key={marker.id}
                        position={marker.position}
                        icon={coloredIcon}
                    >
                        <Popup>
                            <div className="min-w-[200px] p-1">
                                {marker.imageUrl && (
                                    <img
                                        src={marker.imageUrl}
                                        alt="Issue"
                                        className="w-full h-24 object-cover rounded-lg mb-2"
                                    />
                                )}
                                <p className="font-bold text-gray-900 text-sm mb-1">
                                    {marker.title || 'Issue'}
                                </p>
                                {marker.location && (
                                    <p className="text-xs text-gray-600 mb-1">📍 {marker.location}</p>
                                )}
                                {marker.description && (
                                    <p className="text-xs text-gray-500 mb-2 line-clamp-2">{marker.description}</p>
                                )}
                                <div className="flex items-center justify-between gap-2 mt-2">
                                    <span className="text-xs font-bold text-green-600">₹5,000</span>
                                    {marker.onAccept && (
                                        <button
                                            onClick={marker.onAccept}
                                            className="px-3 py-1 bg-teal-600 text-white text-xs font-medium rounded-full hover:bg-teal-700 transition-colors"
                                        >
                                            Accept Job
                                        </button>
                                    )}
                                </div>
                            </div>
                        </Popup>
                    </Marker>
                );
            })}
        </MapContainer>
    );
}
