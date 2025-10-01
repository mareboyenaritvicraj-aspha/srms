// Location utility functions for distance calculation and filtering

/**
 * Calculate distance between two coordinates using Haversine formula
 * @param coord1 - First coordinate [lat, lng]
 * @param coord2 - Second coordinate [lat, lng]
 * @returns Distance in kilometers
 */
export function calculateDistance(
    coord1: [number, number],
    coord2: [number, number]
): number {
    const R = 6371; // Earth's radius in kilometers
    const lat1 = coord1[0] * Math.PI / 180;
    const lat2 = coord2[0] * Math.PI / 180;
    const deltaLat = (coord2[0] - coord1[0]) * Math.PI / 180;
    const deltaLng = (coord2[1] - coord1[1]) * Math.PI / 180;

    const a = Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2) +
        Math.cos(lat1) * Math.cos(lat2) *
        Math.sin(deltaLng / 2) * Math.sin(deltaLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c;
}

/**
 * Filter reports by proximity to worker's location
 * @param reports - Array of reports with coordinates
 * @param workerCoords - Worker's location [lat, lng]
 * @param radiusKm - Maximum radius in kilometers (default 10)
 * @returns Reports within the radius, sorted by distance (nearest first)
 */
export function filterByRadius<T extends { coordinates: [number, number] }>(
    reports: T[],
    workerCoords: [number, number],
    radiusKm: number = 10
): (T & { distance: number })[] {
    return reports
        .map(report => ({
            ...report,
            distance: calculateDistance(workerCoords, report.coordinates)
        }))
        .filter(report => report.distance <= radiusKm)
        .sort((a, b) => a.distance - b.distance);
}

/**
 * Format distance for display
 * @param distanceKm - Distance in kilometers
 * @returns Formatted string (e.g., "2.3 km" or "500 m")
 */
export function formatDistance(distanceKm: number): string {
    if (distanceKm < 1) {
        return `${Math.round(distanceKm * 1000)} m`;
    }
    return `${distanceKm.toFixed(1)} km`;
}

/**
 * Default service radius for workers (in km)
 */
export const DEFAULT_SERVICE_RADIUS = 10;
