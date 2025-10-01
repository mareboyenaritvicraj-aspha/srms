import { initializeApp } from 'firebase/app';
import {
    getAuth,
    GoogleAuthProvider,
    signInWithPopup,
    signInWithPhoneNumber,
    RecaptchaVerifier,
    signOut,
    onAuthStateChanged,
    type User as FirebaseUser,
    type ConfirmationResult
} from 'firebase/auth';
import { getFirestore, initializeFirestore } from 'firebase/firestore';
import firebaseConfig from './firebaseConfig';

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

// Initialize Firestore with custom database ID
export const db = initializeFirestore(app, {}, 'default12');

// Providers
const googleProvider = new GoogleAuthProvider();

// Google Sign In
export const signInWithGoogle = async () => {
    try {
        const result = await signInWithPopup(auth, googleProvider);
        return {
            success: true,
            user: {
                uid: result.user.uid,
                email: result.user.email,
                displayName: result.user.displayName,
                photoURL: result.user.photoURL
            }
        };
    } catch (error: unknown) {
        const err = error as { code?: string; message?: string };
        console.error('Google sign-in error:', err);
        return {
            success: false,
            error: err.message || 'Failed to sign in with Google'
        };
    }
};

// Phone Auth - reCAPTCHA Verifier
let recaptchaVerifier: RecaptchaVerifier | null = null;

// Clear existing reCAPTCHA
export const clearRecaptcha = () => {
    if (recaptchaVerifier) {
        try {
            recaptchaVerifier.clear();
        } catch (e) {
            // Ignore clear errors
        }
        recaptchaVerifier = null;
    }
    // Also clear the container
    const container = document.getElementById('recaptcha-container');
    if (container) {
        container.innerHTML = '';
    }
};

// Phone Auth - Send OTP with fresh reCAPTCHA
export const sendPhoneOTP = async (phoneNumber: string, containerId: string = 'recaptcha-container'): Promise<{ success: boolean; confirmationResult?: ConfirmationResult; error?: string }> => {
    try {
        // Always create fresh reCAPTCHA verifier
        clearRecaptcha();

        const container = document.getElementById(containerId);
        if (!container) {
            throw new Error('reCAPTCHA container not found');
        }

        // Create new verifier
        recaptchaVerifier = new RecaptchaVerifier(auth, containerId, {
            size: 'invisible',
            callback: () => {
                console.log('reCAPTCHA verified for phone auth');
            },
            'expired-callback': () => {
                console.log('reCAPTCHA expired');
                clearRecaptcha();
            }
        });

        // Ensure phone number has country code
        const formattedPhone = phoneNumber.startsWith('+') ? phoneNumber : `+91${phoneNumber}`;
        console.log('Sending OTP to:', formattedPhone);

        const confirmationResult = await signInWithPhoneNumber(auth, formattedPhone, recaptchaVerifier);
        return { success: true, confirmationResult };
    } catch (error: unknown) {
        const err = error as { code?: string; message?: string };
        console.error('Phone OTP error:', err);
        // Clear on error for retry
        clearRecaptcha();
        return {
            success: false,
            error: err.message || 'Failed to send OTP'
        };
    }
};

// Phone Auth - Verify OTP
export const verifyPhoneOTP = async (confirmationResult: ConfirmationResult, otp: string) => {
    try {
        const result = await confirmationResult.confirm(otp);
        return {
            success: true,
            user: {
                uid: result.user.uid,
                phoneNumber: result.user.phoneNumber
            }
        };
    } catch (error: unknown) {
        const err = error as { code?: string; message?: string };
        console.error('OTP verification error:', err);
        return {
            success: false,
            error: err.message || 'Invalid OTP'
        };
    }
};

// Sign Out
export const firebaseSignOut = async () => {
    try {
        await signOut(auth);
        return { success: true };
    } catch (error: unknown) {
        const err = error as { message?: string };
        return { success: false, error: err.message };
    }
};

// Auth State Observer
export const onAuthChange = (callback: (user: FirebaseUser | null) => void) => {
    return onAuthStateChanged(auth, callback);
};

// Check if Firebase is configured
export const isFirebaseConfigured = () => {
    return firebaseConfig.apiKey !== "YOUR_API_KEY";
};
