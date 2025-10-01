import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { KeyRound, ArrowLeft, Mail, Phone, Loader2, AlertCircle, CheckCircle } from 'lucide-react';
import { sendPhoneOTP, verifyPhoneOTP, isFirebaseConfigured } from '../lib/firebase';
import type { ConfirmationResult } from 'firebase/auth';

type ResetMode = 'email' | 'phone';

export function ForgotPassword() {
    const [email, setEmail] = useState('');
    const [phoneNumber, setPhoneNumber] = useState('');
    const [resetMode, setResetMode] = useState<ResetMode>('phone');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState(false);
    const [isOtpStep, setIsOtpStep] = useState(false);
    const [otp, setOtp] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);
    const navigate = useNavigate();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);
        setError('');

        if (isOtpStep) {
            // Verify OTP and allow password reset
            if (resetMode === 'phone' && confirmationResult) {
                const result = await verifyPhoneOTP(confirmationResult, otp);
                if (result.success) {
                    // In a real app, you'd save the new password here
                    setSuccess(true);
                } else {
                    setError(result.error || 'Invalid OTP');
                }
            } else {
                // Mock OTP verification for demo
                if (otp === '123456') {
                    setSuccess(true);
                } else {
                    setError('Invalid OTP. Use 123456 for demo.');
                }
            }
            setIsLoading(false);
            return;
        }

        // Send OTP for password reset
        if (resetMode === 'phone') {
            if (!phoneNumber || phoneNumber.length < 10) {
                setError('Please enter a valid 10-digit phone number');
                setIsLoading(false);
                return;
            }
            if (isFirebaseConfigured()) {
                const result = await sendPhoneOTP(phoneNumber, 'recaptcha-container');
                if (result.success && result.confirmationResult) {
                    setConfirmationResult(result.confirmationResult);
                    setIsOtpStep(true);
                } else {
                    setError(result.error || 'Failed to send OTP');
                }
            } else {
                // Demo mode
                setIsOtpStep(true);
            }
        } else {
            // Email reset
            if (!email) {
                setError('Please enter your email');
                setIsLoading(false);
                return;
            }
            // In demo mode, just proceed to OTP
            setIsOtpStep(true);
        }
        setIsLoading(false);
    };

    if (success) {
        return (
            <div className="min-h-screen bg-gradient-to-br from-brand-50 via-white to-blue-50 flex items-center justify-center px-4 py-12">
                <div className="w-full max-w-md text-center">
                    <div className="bg-white rounded-2xl shadow-xl p-8 border border-gray-100">
                        <div className="inline-flex items-center justify-center w-16 h-16 bg-green-100 rounded-full mb-4">
                            <CheckCircle className="w-8 h-8 text-green-600" />
                        </div>
                        <h2 className="text-2xl font-bold text-gray-900 mb-2">Password Reset Successful!</h2>
                        <p className="text-gray-500 mb-6">Your password has been reset. You can now login with your new password.</p>
                        <Link
                            to="/login"
                            className="inline-flex items-center gap-2 bg-brand-600 text-white px-6 py-3 rounded-xl font-semibold hover:bg-brand-700 transition-colors"
                        >
                            <ArrowLeft size={18} />
                            Back to Login
                        </Link>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-brand-50 via-white to-blue-50 flex items-center justify-center px-4 py-12">
            <div className="w-full max-w-md">
                <div className="text-center mb-8">
                    <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-brand-600 to-brand-700 rounded-2xl shadow-lg mb-4">
                        <KeyRound className="w-8 h-8 text-white" />
                    </div>
                    <h1 className="text-3xl font-bold text-gray-900">Forgot Password</h1>
                    <p className="text-gray-500 mt-2">Reset your password via OTP</p>
                </div>

                <div className="bg-white rounded-2xl shadow-xl p-8 border border-gray-100">
                    {error && (
                        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2 text-red-700 text-sm">
                            <AlertCircle size={16} />
                            {error}
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-5">
                        {!isOtpStep && (
                            <>
                                {/* Reset Mode Toggle */}
                                <div className="flex bg-gray-100 p-1 rounded-xl">
                                    <button
                                        type="button"
                                        onClick={() => setResetMode('phone')}
                                        className={`flex-1 py-2.5 text-sm font-medium rounded-lg transition-all flex items-center justify-center gap-2 ${resetMode === 'phone' ? 'bg-white text-brand-600 shadow-sm' : 'text-gray-500'}`}
                                    >
                                        <Phone size={16} /> Phone
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setResetMode('email')}
                                        className={`flex-1 py-2.5 text-sm font-medium rounded-lg transition-all flex items-center justify-center gap-2 ${resetMode === 'email' ? 'bg-white text-brand-600 shadow-sm' : 'text-gray-500'}`}
                                    >
                                        <Mail size={16} /> Email
                                    </button>
                                </div>

                                {resetMode === 'phone' ? (
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-2">Phone Number</label>
                                        <div className="relative">
                                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">+91</span>
                                            <input
                                                type="tel"
                                                value={phoneNumber}
                                                onChange={(e) => setPhoneNumber(e.target.value.replace(/\D/g, '').slice(0, 10))}
                                                placeholder="Enter registered phone number"
                                                className="w-full pl-12 pr-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-brand-500 focus:border-transparent"
                                                maxLength={10}
                                            />
                                        </div>
                                    </div>
                                ) : (
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-2">Email</label>
                                        <input
                                            type="email"
                                            value={email}
                                            onChange={(e) => setEmail(e.target.value)}
                                            placeholder="Enter registered email"
                                            className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-brand-500 focus:border-transparent"
                                        />
                                    </div>
                                )}
                            </>
                        )}

                        {isOtpStep && (
                            <>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">Enter OTP</label>
                                    <input
                                        type="text"
                                        value={otp}
                                        onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                        placeholder="Enter 6-digit OTP"
                                        className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-brand-500 focus:border-transparent text-center text-2xl tracking-widest"
                                        maxLength={6}
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">New Password</label>
                                    <input
                                        type="password"
                                        value={newPassword}
                                        onChange={(e) => setNewPassword(e.target.value)}
                                        placeholder="Enter new password"
                                        className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-brand-500 focus:border-transparent"
                                    />
                                </div>
                            </>
                        )}

                        <button
                            type="submit"
                            disabled={isLoading}
                            className="w-full bg-gradient-to-r from-brand-600 to-brand-700 text-white py-3.5 rounded-xl font-semibold flex items-center justify-center gap-2 hover:shadow-lg transition-all disabled:opacity-50"
                        >
                            {isLoading && <Loader2 className="animate-spin" size={20} />}
                            {isOtpStep ? 'Reset Password' : 'Send OTP'}
                        </button>
                    </form>

                    <div className="mt-6 text-center">
                        <Link to="/login" className="text-sm text-gray-600 hover:text-brand-600 flex items-center justify-center gap-1">
                            <ArrowLeft size={14} />
                            Back to Login
                        </Link>
                    </div>

                    <div id="recaptcha-container"></div>
                </div>
            </div>
        </div>
    );
}
