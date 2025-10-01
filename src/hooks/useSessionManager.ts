import { useEffect, useCallback, useRef } from 'react';
import { useAppStore } from '../stores/appStore';
import { useNavigate } from 'react-router-dom';

export function useSessionManager() {
    const { user, logout } = useAppStore();
    const navigate = useNavigate();
    const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const lastActivityRef = useRef<number>(Date.now());

    // Calculate dynamic timeout based on user role
    const getTimeoutMs = useCallback(() => {
        if (!user) return 30 * 60 * 1000; // Default 30 min
        if (user.role === 'admin') return 10 * 60 * 1000; // 10 min for admin
        return 30 * 60 * 1000; // 30 min for citizens/workers
    }, [user?.role]);

    const IDLE_TIMEOUT_MS = getTimeoutMs();

    // Reset idle timer on activity
    const resetIdleTimer = useCallback(() => {
        lastActivityRef.current = Date.now();

        if (idleTimerRef.current) {
            clearTimeout(idleTimerRef.current);
        }

        if (user) {
            idleTimerRef.current = setTimeout(() => {
                // Auto logout after inactivity
                console.log(`Session expired due to inactivity (${IDLE_TIMEOUT_MS / 60000} minutes)`);
                logout();
                navigate('/');
            }, IDLE_TIMEOUT_MS);
        }
    }, [user, logout, navigate, IDLE_TIMEOUT_MS]);

    // Handle page refresh/close - show confirmation
    useEffect(() => {
        if (!user) return;

        const handleBeforeUnload = (e: BeforeUnloadEvent) => {
            // Standard way to show confirmation dialog
            e.preventDefault();
            e.returnValue = 'You will be logged out if you leave or refresh. Are you sure?';
            return e.returnValue;
        };

        window.addEventListener('beforeunload', handleBeforeUnload);

        return () => {
            window.removeEventListener('beforeunload', handleBeforeUnload);
        };
    }, [user]);

    // Monitor user activity and reset idle timer
    useEffect(() => {
        if (!user) return;

        const events = ['mousedown', 'mousemove', 'keydown', 'scroll', 'touchstart', 'click'];

        const handleActivity = () => {
            resetIdleTimer();
        };

        // Set initial timer
        resetIdleTimer();

        // Listen for activity
        events.forEach(event => {
            window.addEventListener(event, handleActivity, { passive: true });
        });

        return () => {
            events.forEach(event => {
                window.removeEventListener(event, handleActivity);
            });
            if (idleTimerRef.current) {
                clearTimeout(idleTimerRef.current);
            }
        };
    }, [user, resetIdleTimer]);

    return {
        resetIdleTimer,
        lastActivity: lastActivityRef.current
    };
}
