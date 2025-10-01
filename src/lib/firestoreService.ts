import {
    collection,
    doc,
    getDoc,
    getDocs,
    setDoc,
    updateDoc,
    deleteDoc,
    onSnapshot,
    query,
    orderBy,
    where,
    type Unsubscribe
} from 'firebase/firestore';
import { db } from './firebase';
import type { User, Report, Notification } from '../stores/appStore';

// Database and Collection references
export { db };
export const COLLECTIONS = {
    users: 'users',
    reports: 'reports',
    notifications: 'notifications',
    settings: 'settings',
    sessions: 'sessions'
};

// ============ USERS ============

export const firestoreAddUser = async (user: User): Promise<void> => {
    try {
        await setDoc(doc(db, COLLECTIONS.users, user.id), user);
    } catch (error) {
        console.error('Error adding user to Firestore:', error);
        throw error;
    }
};

export const firestoreGetUser = async (userId: string): Promise<User | null> => {
    try {
        const docSnap = await getDoc(doc(db, COLLECTIONS.users, userId));
        return docSnap.exists() ? (docSnap.data() as User) : null;
    } catch (error) {
        console.error('Error getting user from Firestore:', error);
        return null;
    }
};

export const firestoreGetUserByEmail = async (email: string): Promise<User | null> => {
    try {
        console.log('🔍 Looking up user by email:', email);
        const querySnapshot = await getDocs(collection(db, COLLECTIONS.users));

        // For phone-authenticated users, extract phone number from email
        // Email format: +919876543210@phone.srms.in
        const isPhoneEmail = email.includes('@phone.srms.in');
        const phoneNumber = isPhoneEmail ? email.split('@')[0] : null;

        for (const docSnap of querySnapshot.docs) {
            const user = docSnap.data() as User;

            // Check by email (exact match)
            if (user.email.toLowerCase() === email.toLowerCase()) {
                console.log('✅ Found user by email:', user.name, user.email);
                return user;
            }

            // For phone users, also check if phone number matches
            if (phoneNumber && user.phone) {
                // Normalize phone numbers for comparison (remove spaces, dashes)
                const normalizedUserPhone = user.phone.replace(/[\s\-]/g, '');
                const normalizedLookupPhone = phoneNumber.replace(/[\s\-]/g, '');

                // Check if the numbers match (with or without country code)
                if (normalizedUserPhone === normalizedLookupPhone ||
                    normalizedUserPhone.endsWith(normalizedLookupPhone.slice(-10)) ||
                    normalizedLookupPhone.endsWith(normalizedUserPhone.slice(-10))) {
                    console.log('✅ Found user by phone number:', user.name, user.phone);
                    return user;
                }
            }
        }
        console.log('❌ User not found for:', email);
        return null;
    } catch (error) {
        console.error('Error getting user by email:', error);
        return null;
    }
};

export const firestoreUpdateUser = async (userId: string, updates: Partial<User>): Promise<void> => {
    try {
        // Use setDoc with merge to create if doesn't exist or update if exists
        await setDoc(doc(db, COLLECTIONS.users, userId), updates, { merge: true });
        console.log('✅ User updated in Firestore:', userId, updates);
    } catch (error) {
        console.error('Error updating user in Firestore:', error);
        throw error;
    }
};

// Delete a user from Firestore (Admin function)
export const firestoreDeleteUser = async (userId: string): Promise<void> => {
    try {
        await deleteDoc(doc(db, COLLECTIONS.users, userId));
        console.log('✅ User deleted from Firestore:', userId);
    } catch (error) {
        console.error('Error deleting user from Firestore:', error);
        throw error;
    }
};

export const firestoreGetAllUsers = async (): Promise<User[]> => {
    try {
        const querySnapshot = await getDocs(collection(db, COLLECTIONS.users));
        return querySnapshot.docs.map(docSnap => docSnap.data() as User);
    } catch (error) {
        console.error('Error getting all users:', error);
        return [];
    }
};

// Real-time subscription to users
export const subscribeToUsers = (callback: (users: User[]) => void): Unsubscribe => {
    const q = query(collection(db, COLLECTIONS.users));
    return onSnapshot(q, (snapshot) => {
        const users = snapshot.docs.map(docSnap => docSnap.data() as User);
        callback(users);
    }, (error) => {
        console.error('Error in users subscription:', error);
    });
};

// ============ REPORTS ============

export const firestoreAddReport = async (report: Report): Promise<void> => {
    try {
        console.log('🔥 Saving report to Firestore...', report.id);
        await setDoc(doc(db, COLLECTIONS.reports, report.id), report);
        console.log('✅ Report saved to Firestore:', report.id);
    } catch (error) {
        console.error('❌ Error adding report to Firestore:', error);
        throw error;
    }
};

export const firestoreUpdateReport = async (reportId: string, updates: Partial<Report>): Promise<void> => {
    try {
        await updateDoc(doc(db, COLLECTIONS.reports, reportId), updates);
    } catch (error) {
        console.error('Error updating report in Firestore:', error);
        throw error;
    }
};

export const firestoreDeleteReport = async (reportId: string): Promise<void> => {
    try {
        await deleteDoc(doc(db, COLLECTIONS.reports, reportId));
    } catch (error) {
        console.error('Error deleting report from Firestore:', error);
        throw error;
    }
};

export const firestoreGetAllReports = async (): Promise<Report[]> => {
    try {
        const q = query(collection(db, COLLECTIONS.reports), orderBy('timestamp', 'desc'));
        const querySnapshot = await getDocs(q);
        return querySnapshot.docs.map(docSnap => docSnap.data() as Report);
    } catch (error) {
        console.error('Error getting all reports:', error);
        return [];
    }
};

// Real-time subscription to reports
export const subscribeToReports = (callback: (reports: Report[]) => void): Unsubscribe => {
    const q = query(collection(db, COLLECTIONS.reports), orderBy('timestamp', 'desc'));
    return onSnapshot(q, (snapshot) => {
        const reports = snapshot.docs.map(docSnap => docSnap.data() as Report);
        callback(reports);
    }, (error) => {
        console.error('Error in reports subscription:', error);
    });
};

// ============ FUNDS ============

interface FundsData {
    total: number;
    allocated: number;
}

export const firestoreGetFunds = async (): Promise<FundsData> => {
    try {
        const docSnap = await getDoc(doc(db, COLLECTIONS.settings, 'funds'));
        if (docSnap.exists()) {
            return docSnap.data() as FundsData;
        }
        // Return default if not exists
        return { total: 1000000, allocated: 0 };
    } catch (error) {
        console.error('Error getting funds:', error);
        return { total: 1000000, allocated: 0 };
    }
};

export const firestoreUpdateFunds = async (funds: FundsData): Promise<void> => {
    try {
        await setDoc(doc(db, COLLECTIONS.settings, 'funds'), funds);
    } catch (error) {
        console.error('Error updating funds:', error);
        throw error;
    }
};

// ============ NOTIFICATIONS ============

export const firestoreAddNotification = async (notification: Notification): Promise<void> => {
    try {
        await setDoc(doc(db, COLLECTIONS.notifications, notification.id), notification);
    } catch (error) {
        console.error('Error adding notification:', error);
        throw error;
    }
};

export const firestoreGetNotifications = async (): Promise<Notification[]> => {
    try {
        const q = query(collection(db, COLLECTIONS.notifications), orderBy('timestamp', 'desc'));
        const querySnapshot = await getDocs(q);
        return querySnapshot.docs.map(docSnap => docSnap.data() as Notification);
    } catch (error) {
        console.error('Error getting notifications:', error);
        return [];
    }
};

// Subscribe to notifications in real-time
export const subscribeToNotifications = (callback: (notifications: Notification[]) => void): Unsubscribe => {
    const q = query(collection(db, COLLECTIONS.notifications), orderBy('timestamp', 'desc'));
    return onSnapshot(q, (snapshot) => {
        const notifications = snapshot.docs.map(docSnap => docSnap.data() as Notification);
        callback(notifications);
    }, (error) => {
        console.error('Error in notifications subscription:', error);
    });
};

export const firestoreMarkNotificationRead = async (notificationId: string): Promise<void> => {
    try {
        await updateDoc(doc(db, COLLECTIONS.notifications, notificationId), { read: true });
    } catch (error) {
        console.error('Error marking notification read:', error);
        throw error;
    }
};

// ============ INITIALIZATION ============

// Initialize default users in Firestore if they don't exist
// NOTE: Workers are created by admin only, citizens register themselves
// Admin uses fixed credentials from adminConfig.ts
export const initializeDefaultUsers = async (): Promise<void> => {
    // No default users to initialize
    // Workers are created by admin via Create Worker feature
    // Citizens register via phone OTP
    // Admin uses adminConfig.ts credentials
    console.log('ℹ️ No default users to initialize - workers created by admin only');
};

// Initialize default funds if not exists
export const initializeDefaultFunds = async (): Promise<void> => {
    try {
        const docSnap = await getDoc(doc(db, COLLECTIONS.settings, 'funds'));
        if (!docSnap.exists()) {
            await firestoreUpdateFunds({ total: 1000000, allocated: 0 });
        }
    } catch (error) {
        console.error('Error initializing funds:', error);
    }
};

// ============ SESSION TRACKING ============

export interface SessionData {
    id: string;
    userId: string;
    userEmail: string;
    userRole: string;
    deviceInfo: string;
    loginTime: string;
    lastActive: string;
}

// Generate unique session ID
const generateSessionId = (): string => {
    return `session-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
};

// Get device info for session tracking
const getDeviceInfo = (): string => {
    const ua = navigator.userAgent;
    if (/Android/i.test(ua)) return '📱 Android';
    if (/iPhone|iPad/i.test(ua)) return '📱 iPhone/iPad';
    if (/Windows/i.test(ua)) return '💻 Windows PC';
    if (/Mac/i.test(ua)) return '💻 Mac';
    if (/Linux/i.test(ua)) return '💻 Linux';
    return '🖥️ Unknown Device';
};

// Create a new session when user logs in
export const createSession = async (user: { id: string; email: string; role: string }): Promise<string> => {
    const sessionId = generateSessionId();
    const deviceInfo = getDeviceInfo();
    const now = new Date().toISOString();

    const session: SessionData = {
        id: sessionId,
        userId: user.id,
        userEmail: user.email,
        userRole: user.role,
        deviceInfo: deviceInfo,
        loginTime: now,
        lastActive: now,
    };

    // 1. Add to sessions collection
    await setDoc(doc(db, COLLECTIONS.sessions, sessionId), session);

    // 2. Update the User document directly to store current session info
    // Using setDoc with merge to create the doc if it doesn't exist (e.g. admin user)
    try {
        await setDoc(doc(db, COLLECTIONS.users, user.id), {
            currentSessionId: sessionId,
            sessionLastActive: now,
            sessionDeviceInfo: deviceInfo,
            email: user.email,
            role: user.role
        }, { merge: true });
        console.log('👤 User doc updated with session:', user.id);
    } catch (error) {
        console.error('Error updating User doc with session:', error);
    }

    console.log('📍 Session created:', sessionId);
    return sessionId;
};

// Remove session on logout
export const removeSession = async (sessionId: string, userId?: string): Promise<void> => {
    try {
        console.log(`🔓 Attempting to remove session: ${sessionId}`);

        // 1. Get session data if userId not provided
        let targetUserId = userId;
        if (!targetUserId) {
            const sessionDoc = await getDoc(doc(db, COLLECTIONS.sessions, sessionId));
            if (sessionDoc.exists()) {
                targetUserId = sessionDoc.data().userId;
            }
        }

        // 2. Remove from sessions collection
        await deleteDoc(doc(db, COLLECTIONS.sessions, sessionId));

        // 3. Clear from user document ONLY if it still refers to THIS session
        // This prevents an old session from wiping out a new login (session stomping)
        if (targetUserId) {
            const userDocRef = doc(db, COLLECTIONS.users, targetUserId);
            const userDoc = await getDoc(userDocRef);

            if (userDoc.exists() && userDoc.data().currentSessionId === sessionId) {
                await updateDoc(userDocRef, {
                    currentSessionId: null,
                    sessionLastActive: null,
                    sessionDeviceInfo: null
                });
                console.log('👤 User doc session cleared successfully:', targetUserId);
            } else {
                console.log('👤 User doc session mismatch or already changed, skipping clear.');
            }
        }

        console.log('🔓 Session document removed:', sessionId);
    } catch (error) {
        console.error('Error removing session:', error);
    }
};

// Update last active time for a session
export const updateSessionActivity = async (sessionId: string, userId?: string): Promise<void> => {
    const now = new Date().toISOString();
    try {
        // 1. Update the session document itself
        await updateDoc(doc(db, COLLECTIONS.sessions, sessionId), {
            lastActive: now
        });

        // 2. Sync to User document ONLY if it matches THIS session
        if (userId) {
            const userDocRef = doc(db, COLLECTIONS.users, userId);
            const userDoc = await getDoc(userDocRef);

            if (userDoc.exists() && userDoc.data().currentSessionId === sessionId) {
                await updateDoc(userDocRef, {
                    sessionLastActive: now
                });
            } else {
                // This session is no longer the active one according to the server
                console.warn('⚠️ Session active update skipped: User doc has different sessionId');
            }
        }
    } catch (error) {
        // Only log error if not a "not found" error which is expected for deleted sessions
        console.error('Error updating session activity:', error);
    }
};

// Get all sessions for a specific user (fetches all, filters client-side to avoid index issues)
export const getUserSessions = async (userId: string): Promise<SessionData[]> => {
    try {
        const snapshot = await getDocs(collection(db, COLLECTIONS.sessions));
        const allSessions = snapshot.docs.map(d => d.data() as SessionData);

        // Filter by userId and remove stale sessions (older than 24 hours)
        const now = Date.now();
        const activeSessions = allSessions.filter(s => {
            if (s.userId !== userId) return false;
            const lastActive = new Date(s.lastActive).getTime();
            return now - lastActive < 24 * 60 * 60 * 1000; // 24 hours
        });

        console.log(`📊 Found ${activeSessions.length} active sessions for user ${userId}`);
        return activeSessions;
    } catch (error) {
        console.error('Error getting user sessions:', error);
        return [];
    }
};

// Get all active sessions (for admin dashboard)
export const getAllActiveSessions = async (): Promise<SessionData[]> => {
    try {
        const snapshot = await getDocs(collection(db, COLLECTIONS.sessions));
        const sessions = snapshot.docs.map(doc => doc.data() as SessionData);

        // Filter out stale sessions (older than 24 hours)
        const now = Date.now();
        return sessions.filter(s => {
            const lastActive = new Date(s.lastActive).getTime();
            return now - lastActive < 24 * 60 * 60 * 1000;
        });
    } catch (error) {
        console.error('Error getting all sessions:', error);
        return [];
    }
};

// Clean up stale sessions (older than 24 hours)
export const cleanupStaleSessions = async (): Promise<void> => {
    try {
        const snapshot = await getDocs(collection(db, COLLECTIONS.sessions));
        const now = Date.now();
        for (const docSnap of snapshot.docs) {
            const session = docSnap.data() as SessionData;
            const lastActive = new Date(session.lastActive).getTime();
            if (now - lastActive > 24 * 60 * 60 * 1000) {
                await deleteDoc(doc(db, COLLECTIONS.sessions, session.id));
            }
        }
    } catch (error) {
        console.error('Error cleaning up sessions:', error);
    }
};
