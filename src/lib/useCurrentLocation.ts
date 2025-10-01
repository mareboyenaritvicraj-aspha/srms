import { useState, useEffect, useCallback, useRef } from 'react';

interface LocationState {
    location: [number, number] | null;
    loading: boolean;
    error: string | null;
}

export function useCurrentLocation(autoTrigger: boolean = false) {
    const [state, setState] = useState<LocationState>({
        location: null,
        loading: false,
        error: null,
    });
    const watchIdRef = useRef<number | null>(null);

    const getLocation = useCallback(() => {
        if (!navigator.geolocation) {
            setState(prev => ({
                ...prev,
                error: 'Geolocation is not supported by your browser',
                loading: false,
            }));
            return;
        }

        setState(prev => ({ ...prev, loading: true, error: null }));

        navigator.geolocation.getCurrentPosition(
            (position) => {
                setState({
                    location: [position.coords.latitude, position.coords.longitude],
                    loading: false,
                    error: null,
                });
            },
            (error) => {
                let errorMessage = 'Failed to get location';
                switch (error.code) {
                    case error.PERMISSION_DENIED:
                        errorMessage = 'Location permission denied. Please enable location access.';
                        break;
                    case error.POSITION_UNAVAILABLE:
                        errorMessage = 'Location information is unavailable.';
                        break;
                    case error.TIMEOUT:
                        errorMessage = 'Location request timed out.';
                        break;
                }
                setState({
                    location: null,
                    loading: false,
                    error: errorMessage,
                });
            },
            {
                enableHighAccuracy: true,
                timeout: 15000,
                maximumAge: 0,
            }
        );
    }, []);

    // Start watching location continuously when autoTrigger is true
    useEffect(() => {
        if (!autoTrigger) {
            // Stop watching when not active
            if (watchIdRef.current !== null) {
                navigator.geolocation.clearWatch(watchIdRef.current);
                watchIdRef.current = null;
            }
            return;
        }

        if (!navigator.geolocation) {
            setState(prev => ({
                ...prev,
                error: 'Geolocation is not supported by your browser',
                loading: false,
            }));
            return;
        }

        setState(prev => ({ ...prev, loading: true, error: null }));

        // Use watchPosition for live location updates
        watchIdRef.current = navigator.geolocation.watchPosition(
            (position) => {
                setState({
                    location: [position.coords.latitude, position.coords.longitude],
                    loading: false,
                    error: null,
                });
            },
            (error) => {
                let errorMessage = 'Failed to get location';
                switch (error.code) {
                    case error.PERMISSION_DENIED:
                        errorMessage = 'Location permission denied. Please enable location access.';
                        break;
                    case error.POSITION_UNAVAILABLE:
                        errorMessage = 'Location information is unavailable.';
                        break;
                    case error.TIMEOUT:
                        errorMessage = 'Location request timed out.';
                        break;
                }
                setState(prev => ({
                    ...prev,
                    loading: false,
                    error: errorMessage,
                }));
            },
            {
                enableHighAccuracy: true,
                timeout: 15000,
                maximumAge: 0,
            }
        );

        // Cleanup: stop watching when component unmounts or autoTrigger changes
        return () => {
            if (watchIdRef.current !== null) {
                navigator.geolocation.clearWatch(watchIdRef.current);
                watchIdRef.current = null;
            }
        };
    }, [autoTrigger]);

    return {
        location: state.location,
        loading: state.loading,
        error: state.error,
        getLocation,
    };
}

