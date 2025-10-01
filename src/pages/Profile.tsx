import { useState, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../stores/appStore';
import { User, Mail, Save, Camera, Phone, MapPin, Briefcase, Award, Shield, Clock, Calendar, Building, BadgeCheck, X, Image, Loader2, LocateFixed } from 'lucide-react';
import { useLanguage } from '../lib/LanguageContext';

export function Profile() {
    const { user, updateUser } = useAppStore();
    const navigate = useNavigate();
    const { t } = useLanguage();
    const [isEditing, setIsEditing] = useState(false);
    const [showCameraModal, setShowCameraModal] = useState(false);
    const [isCameraActive, setIsCameraActive] = useState(false);
    const [isCameraLoading, setIsCameraLoading] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const [formData, setFormData] = useState({
        name: user?.name || '',
        email: user?.email || '',
        phone: user?.phone || '',
        address: user?.address || '',
        // Worker-specific
        skills: user?.skills || '',
        experience: user?.experience || '',
        availability: user?.availability || 'full-time',
        // Admin-specific
        department: user?.department || '',
        employeeId: user?.employeeId || '',
    });
    const [profilePhoto, setProfilePhoto] = useState<string>(
        user?.profilePhoto || ''
    );

    // Worker GPS location for 10km radius filtering
    const [workerCoordinates, setWorkerCoordinates] = useState<[number, number] | null>(
        user?.coordinates || null
    );
    const [isDetectingLocation, setIsDetectingLocation] = useState(false);
    const [locationStatus, setLocationStatus] = useState<string>('');

    // Detect worker's GPS location
    const detectWorkerLocation = () => {
        if (!navigator.geolocation) {
            setLocationStatus('GPS not supported');
            return;
        }
        setIsDetectingLocation(true);
        setLocationStatus('Detecting...');
        navigator.geolocation.getCurrentPosition(
            (position) => {
                setWorkerCoordinates([position.coords.latitude, position.coords.longitude]);
                setLocationStatus(`Location saved: ${position.coords.latitude.toFixed(4)}, ${position.coords.longitude.toFixed(4)}`);
                setIsDetectingLocation(false);
            },
            (error) => {
                setLocationStatus('Failed to detect location');
                setIsDetectingLocation(false);
                console.error('Location error:', error);
            },
            { enableHighAccuracy: true, timeout: 10000 }
        );
    };

    // Open camera modal
    const handlePhotoClick = () => {
        setShowCameraModal(true);
    };

    // Start camera
    const startCamera = useCallback(async () => {
        setIsCameraLoading(true);
        try {
            // Check if camera is supported
            if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
                alert('Camera is not supported in this browser. Please use file upload.');
                setIsCameraLoading(false);
                return;
            }

            const stream = await navigator.mediaDevices.getUserMedia({
                video: true // Simplified - just request video
            });

            streamRef.current = stream;
            setIsCameraActive(true); // Show the camera view immediately
            setIsCameraLoading(false);

            // Set the video source after state update
            setTimeout(() => {
                if (videoRef.current) {
                    videoRef.current.srcObject = stream;
                    videoRef.current.play().catch(console.error);
                }
            }, 100);

        } catch (err: unknown) {
            setIsCameraLoading(false);
            const error = err as Error;
            if (error.name === 'NotAllowedError') {
                alert('Camera permission denied. Please allow camera access in your browser settings.');
            } else if (error.name === 'NotFoundError') {
                alert('No camera found. Please connect a camera or use file upload.');
            } else {
                alert('Unable to access camera: ' + error.message);
            }
            console.error('Camera error:', err);
        }
    }, []);

    // Stop camera
    const stopCamera = useCallback(() => {
        if (streamRef.current) {
            streamRef.current.getTracks().forEach(track => track.stop());
            streamRef.current = null;
        }
        setIsCameraActive(false);
    }, []);

    // Capture photo from camera
    const capturePhoto = () => {
        if (videoRef.current && canvasRef.current) {
            const video = videoRef.current;
            const canvas = canvasRef.current;

            // Use actual video dimensions or fallback values
            const videoWidth = video.videoWidth || 640;
            const videoHeight = video.videoHeight || 480;

            // Passport photo size (3.5 x 4.5 ratio, centered crop)
            const passportRatio = 3.5 / 4.5;
            let cropWidth, cropHeight, offsetX, offsetY;

            if (videoWidth / videoHeight > passportRatio) {
                // Video is wider, crop width
                cropHeight = videoHeight;
                cropWidth = cropHeight * passportRatio;
                offsetX = (videoWidth - cropWidth) / 2;
                offsetY = 0;
            } else {
                // Video is taller, crop height
                cropWidth = videoWidth;
                cropHeight = cropWidth / passportRatio;
                offsetX = 0;
                offsetY = (videoHeight - cropHeight) / 2;
            }

            // Set canvas to passport photo dimensions
            canvas.width = 350;
            canvas.height = 450;

            const ctx = canvas.getContext('2d');
            if (ctx) {
                // Flip horizontally to match mirror view
                ctx.translate(canvas.width, 0);
                ctx.scale(-1, 1);

                // Draw cropped passport-size image
                ctx.drawImage(
                    video,
                    offsetX, offsetY, cropWidth, cropHeight,  // Source crop
                    0, 0, canvas.width, canvas.height          // Destination
                );

                const imageData = canvas.toDataURL('image/jpeg', 0.9);
                setProfilePhoto(imageData);
                closeCameraModal();
            }
        } else {
            alert('Camera not ready. Please try again.');
        }
    };

    // Close camera modal
    const closeCameraModal = () => {
        stopCamera();
        setShowCameraModal(false);
    };

    // Handle file upload
    const handleFileUpload = () => {
        fileInputRef.current?.click();
    };

    const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            if (!file.type.startsWith('image/')) {
                alert('Please select an image file');
                return;
            }
            if (file.size > 5 * 1024 * 1024) {
                alert('Image size should be less than 5MB');
                return;
            }
            const reader = new FileReader();
            reader.onloadend = () => {
                setProfilePhoto(reader.result as string);
                closeCameraModal();
            };
            reader.readAsDataURL(file);
        }
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        if (user) {
            try {
                // Include all essential fields from form + existing user data
                await updateUser({
                    ...formData,
                    profilePhoto,
                    coordinates: workerCoordinates || undefined,
                    role: user.role, // Ensure role is preserved
                    id: user.id, // Ensure id is preserved
                    email: user.email, // Ensure email is preserved
                });
                setIsEditing(false);
                alert('Profile saved successfully!');
            } catch (error) {
                console.error('Failed to save profile:', error);
                alert('Failed to save profile. Please try again.');
            }
        }
    };

    if (!user) return <div className="p-8 text-center text-gray-500">{t('profile.pleaseLogin')}</div>;

    return (
        <div className="max-w-3xl mx-auto space-y-6">
            {/* Hidden file input */}
            <input
                type="file"
                ref={fileInputRef}
                onChange={handlePhotoChange}
                accept="image/*"
                className="hidden"
            />
            {/* Hidden canvas for capturing */}
            <canvas ref={canvasRef} className="hidden" />

            {/* Camera Modal */}
            {showCameraModal && (
                <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-[1000] p-4">
                    <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden">
                        <div className="p-4 border-b border-gray-100 flex items-center justify-between">
                            <h3 className="text-lg font-bold text-gray-900">Take Profile Photo</h3>
                            <button onClick={closeCameraModal} className="p-2 hover:bg-gray-100 rounded-full">
                                <X size={20} className="text-gray-500" />
                            </button>
                        </div>

                        <div className="p-4">
                            {!isCameraActive ? (
                                <div className="text-center py-8">
                                    <div className="w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                                        {isCameraLoading ? (
                                            <Loader2 size={40} className="text-brand-600 animate-spin" />
                                        ) : (
                                            <Camera size={40} className="text-gray-400" />
                                        )}
                                    </div>
                                    <p className="text-gray-600 mb-6">
                                        {isCameraLoading ? 'Accessing camera...' : "Choose how you'd like to add your photo"}
                                    </p>
                                    <div className="flex flex-col sm:flex-row gap-3 justify-center">
                                        <button
                                            onClick={startCamera}
                                            disabled={isCameraLoading}
                                            className="flex items-center justify-center gap-2 px-6 py-3 bg-brand-600 text-white rounded-lg hover:bg-brand-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                        >
                                            {isCameraLoading ? <Loader2 size={20} className="animate-spin" /> : <Camera size={20} />}
                                            {isCameraLoading ? 'Starting...' : 'Use Camera'}
                                        </button>
                                        <button
                                            onClick={handleFileUpload}
                                            className="flex items-center justify-center gap-2 px-6 py-3 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
                                        >
                                            <Image size={20} />
                                            Choose File
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    {/* Camera View */}
                                    <div className="relative bg-gray-900 rounded-xl overflow-hidden flex items-center justify-center" style={{ height: '350px' }}>
                                        <video
                                            ref={videoRef}
                                            autoPlay
                                            playsInline
                                            muted
                                            style={{
                                                width: '100%',
                                                height: '350px',
                                                objectFit: 'cover',
                                                transform: 'scaleX(-1)',
                                                display: 'block'
                                            }}
                                        />
                                        {/* Passport Photo Frame - Simple white border */}
                                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                                            <div className="w-44 h-52 border-4 border-white rounded-lg" style={{ boxShadow: '0 0 0 1000px rgba(0,0,0,0.4)' }}>
                                            </div>
                                        </div>
                                        <p className="absolute bottom-4 left-1/2 transform -translate-x-1/2 text-white text-sm bg-black/50 px-3 py-1 rounded-full">
                                            Align face in frame
                                        </p>
                                    </div>
                                    <div className="flex justify-center gap-3">
                                        <button
                                            onClick={stopCamera}
                                            className="px-6 py-3 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors font-medium"
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            onClick={capturePhoto}
                                            className="flex items-center gap-2 px-8 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium"
                                        >
                                            <Camera size={20} />
                                            Capture
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Profile Header with Photo */}
            <div className="bg-gradient-to-r from-brand-600 to-brand-700 rounded-2xl p-6 text-white shadow-lg">
                <div className="flex flex-col sm:flex-row items-center gap-6">
                    <div className="relative group">
                        <div className="w-28 h-28 rounded-full border-4 border-white/30 overflow-hidden bg-white/20 shadow-xl">
                            {profilePhoto ? (
                                <img src={profilePhoto} alt="Profile" className="w-full h-full object-cover" />
                            ) : (
                                <div className="w-full h-full flex items-center justify-center text-white/70">
                                    <User size={48} />
                                </div>
                            )}
                        </div>
                        {(user.role === 'citizen' || user.role === 'worker' || isEditing) && (
                            <button
                                type="button"
                                onClick={handlePhotoClick}
                                className="absolute bottom-0 right-0 w-10 h-10 bg-white text-brand-600 rounded-full shadow-lg flex items-center justify-center hover:bg-gray-100 transition-colors"
                                title="Change profile photo"
                            >
                                <Camera size={18} />
                            </button>
                        )}
                    </div>
                    <div className="text-center sm:text-left">
                        <h1 className="text-2xl font-bold">{user.name}</h1>
                        <p className="text-brand-100 flex items-center justify-center sm:justify-start gap-2 mt-1">
                            <BadgeCheck size={16} />
                            <span className="capitalize">{t(`role.${user.role}`)} {t('profile.account')}</span>
                        </p>
                        <p className="text-brand-200 text-sm mt-2 flex items-center justify-center sm:justify-start gap-2">
                            <Mail size={14} />
                            {user.email}
                        </p>
                    </div>
                </div>
            </div>

            {/* Main Profile Form */}
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                <div className="flex items-center justify-between mb-6">
                    <div>
                        <h2 className="text-xl font-bold text-gray-900">{t('profile.personalInfo')}</h2>
                        <p className="text-gray-500 text-sm">
                            {isEditing ? t('profile.editDetails') : t('profile.clickEdit')}
                        </p>
                    </div>
                    {!isEditing && (
                        <button
                            type="button"
                            onClick={() => setIsEditing(true)}
                            className="px-4 py-2 text-sm font-medium text-white bg-brand-600 hover:bg-brand-700 rounded-lg shadow-sm transition-colors"
                        >
                            ✏️ {t('profile.editProfile')}
                        </button>
                    )}
                </div>

                <form onSubmit={handleSave} className="space-y-6">
                    {/* Common Fields */}
                    <div className="grid gap-5 sm:grid-cols-2">
                        <div className="space-y-2">
                            <label className="text-sm font-medium text-gray-700 flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <User size={16} className="text-gray-400" />
                                    {t('form.fullName')}
                                </div>
                                <span className="text-[10px] font-bold text-brand-600 bg-brand-50 px-1.5 py-0.5 rounded uppercase tracking-wider">Mandatory</span>
                            </label>
                            <input
                                type="text"
                                disabled={!isEditing}
                                value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                className="w-full px-4 py-2.5 rounded-lg border border-gray-200 focus:border-brand-500 focus:ring-2 focus:ring-brand-200 outline-none disabled:bg-gray-50 disabled:text-gray-500 transition-all"
                            />
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm font-medium text-gray-700 flex items-center gap-2">
                                <Mail size={16} className="text-gray-400" />
                                {t('form.email')}
                            </label>
                            <input
                                type="email"
                                disabled={!isEditing}
                                value={formData.email}
                                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                className="w-full px-4 py-2.5 rounded-lg border border-gray-200 focus:border-brand-500 focus:ring-2 focus:ring-brand-200 outline-none disabled:bg-gray-50 disabled:text-gray-500 transition-all"
                            />
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm font-medium text-gray-700 flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <Phone size={16} className="text-gray-400" />
                                    {t('profile.phone')}
                                </div>
                                <span className="text-[10px] font-bold text-brand-600 bg-brand-50 px-1.5 py-0.5 rounded uppercase tracking-wider">Mandatory</span>
                            </label>
                            <input
                                type="tel"
                                disabled={!isEditing}
                                value={formData.phone}
                                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                                placeholder="+91 XXXXX XXXXX"
                                className="w-full px-4 py-2.5 rounded-lg border border-gray-200 focus:border-brand-500 focus:ring-2 focus:ring-brand-200 outline-none disabled:bg-gray-50 disabled:text-gray-500 transition-all"
                            />
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm font-medium text-gray-700 flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <MapPin size={16} className="text-gray-400" />
                                    {t('profile.address')}
                                </div>
                                <span className="text-[10px] font-bold text-brand-600 bg-brand-50 px-1.5 py-0.5 rounded uppercase tracking-wider">Mandatory</span>
                            </label>
                            <input
                                type="text"
                                disabled={!isEditing}
                                value={formData.address}
                                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                                placeholder="Your address"
                                className="w-full px-4 py-2.5 rounded-lg border border-gray-200 focus:border-brand-500 focus:ring-2 focus:ring-brand-200 outline-none disabled:bg-gray-50 disabled:text-gray-500 transition-all"
                            />
                        </div>
                    </div>

                    {/* Worker-Specific Fields */}
                    {user.role === 'worker' && (
                        <div className="pt-6 border-t border-gray-100">
                            <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                                <Briefcase size={18} className="text-brand-600" />
                                Worker Details
                            </h3>

                            {/* GPS Location for Job Assignment */}
                            <div className="mb-6 p-4 bg-blue-50 rounded-xl border border-blue-100">
                                <div className="flex items-center justify-between mb-2">
                                    <div className="flex items-center gap-2">
                                        <LocateFixed size={18} className="text-blue-600" />
                                        <span className="font-medium text-gray-800">Your Service Location (GPS)</span>
                                    </div>
                                    <span className="text-[10px] font-bold text-blue-600 bg-blue-100 px-1.5 py-0.5 rounded uppercase tracking-wider">Mandatory for Work</span>
                                </div>
                                <p className="text-sm text-gray-600 mb-3">
                                    Save your location so admin can assign jobs within 10km of you.
                                </p>
                                <div className="flex items-center gap-3">
                                    <button
                                        type="button"
                                        onClick={detectWorkerLocation}
                                        disabled={isDetectingLocation}
                                        className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium flex items-center gap-2 disabled:opacity-50 transition-colors"
                                    >
                                        <LocateFixed size={16} className={isDetectingLocation ? 'animate-pulse' : ''} />
                                        {isDetectingLocation ? 'Detecting...' : 'Detect My Location'}
                                    </button>
                                    {workerCoordinates && (
                                        <span className="text-sm text-green-600 font-medium">
                                            ✓ {workerCoordinates[0].toFixed(4)}, {workerCoordinates[1].toFixed(4)}
                                        </span>
                                    )}
                                    {locationStatus && !workerCoordinates && (
                                        <span className="text-sm text-gray-500">{locationStatus}</span>
                                    )}
                                </div>
                            </div>

                            <div className="grid gap-5 sm:grid-cols-2">
                                <div className="space-y-2">
                                    <label className="text-sm font-medium text-gray-700 flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-2">
                                            <Award size={16} className="text-gray-400" />
                                            Skills
                                        </div>
                                        <span className="text-[10px] font-bold text-brand-600 bg-brand-50 px-1.5 py-0.5 rounded uppercase tracking-wider">Mandatory</span>
                                    </label>
                                    <input
                                        type="text"
                                        disabled={!isEditing}
                                        value={formData.skills}
                                        onChange={(e) => setFormData({ ...formData, skills: e.target.value })}
                                        placeholder="Road repair, Pothole filling, etc."
                                        className="w-full px-4 py-2.5 rounded-lg border border-gray-200 focus:border-brand-500 focus:ring-2 focus:ring-brand-200 outline-none disabled:bg-gray-50 disabled:text-gray-500 transition-all"
                                    />
                                </div>

                                <div className="space-y-2">
                                    <label className="text-sm font-medium text-gray-700 flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-2">
                                            <Calendar size={16} className="text-gray-400" />
                                            Experience (Years)
                                        </div>
                                        <span className="text-[10px] font-bold text-brand-600 bg-brand-50 px-1.5 py-0.5 rounded uppercase tracking-wider">Mandatory</span>
                                    </label>
                                    <input
                                        type="text"
                                        disabled={!isEditing}
                                        value={formData.experience}
                                        onChange={(e) => setFormData({ ...formData, experience: e.target.value })}
                                        placeholder="e.g., 5 years"
                                        className="w-full px-4 py-2.5 rounded-lg border border-gray-200 focus:border-brand-500 focus:ring-2 focus:ring-brand-200 outline-none disabled:bg-gray-50 disabled:text-gray-500 transition-all"
                                    />
                                </div>

                                <div className="space-y-2 sm:col-span-2">
                                    <label className="text-sm font-medium text-gray-700 flex items-center gap-2">
                                        <Clock size={16} className="text-gray-400" />
                                        Availability
                                    </label>
                                    <select
                                        disabled={!isEditing}
                                        value={formData.availability}
                                        onChange={(e) => setFormData({ ...formData, availability: e.target.value })}
                                        className="w-full px-4 py-2.5 rounded-lg border border-gray-200 focus:border-brand-500 focus:ring-2 focus:ring-brand-200 outline-none disabled:bg-gray-50 disabled:text-gray-500 transition-all"
                                    >
                                        <option value="full-time">Full Time</option>
                                        <option value="part-time">Part Time</option>
                                        <option value="weekends">Weekends Only</option>
                                        <option value="on-call">On Call</option>
                                    </select>
                                </div>

                                <div className="space-y-2 sm:col-span-2">
                                    <label className="text-sm font-medium text-gray-700 flex items-center gap-2">
                                        <BadgeCheck size={16} className="text-gray-400" />
                                        Employee ID
                                        <span className="text-xs text-gray-400 font-normal">(Auto-generated from phone)</span>
                                    </label>
                                    <div className="w-full px-4 py-2.5 rounded-lg border border-gray-200 bg-gray-50 text-gray-600 font-mono">
                                        {formData.phone && formData.phone.replace(/\D/g, '').length >= 5
                                            ? `EMP-${formData.phone.replace(/\D/g, '').slice(-5)}`
                                            : 'Enter phone number to generate ID'}
                                    </div>
                                </div>
                            </div>

                            {/* Worker Stats */}
                            <div className="grid grid-cols-3 gap-4 mt-6">
                                <div className="bg-green-50 rounded-xl p-4 text-center">
                                    <p className="text-2xl font-bold text-green-700">₹{user.earnings?.toLocaleString() || 0}</p>
                                    <p className="text-xs text-green-600 mt-1">Total Earnings</p>
                                </div>
                                <div className="bg-blue-50 rounded-xl p-4 text-center">
                                    <p className="text-2xl font-bold text-blue-700">0</p>
                                    <p className="text-xs text-blue-600 mt-1">Jobs Completed</p>
                                </div>
                                <div className="bg-yellow-50 rounded-xl p-4 text-center">
                                    <p className="text-2xl font-bold text-yellow-700">4.8</p>
                                    <p className="text-xs text-yellow-600 mt-1">Rating</p>
                                </div>
                            </div>
                            <button
                                onClick={() => navigate('/worker-payments')}
                                className="w-full mt-4 px-4 py-2.5 bg-brand-600 hover:bg-brand-700 text-white rounded-lg font-medium transition-colors shadow-sm"
                            >
                                📊 {t('worker.earningsHistory')}
                            </button>
                        </div>
                    )}

                    {/* Admin-Specific Fields */}
                    {user.role === 'admin' && (
                        <div className="pt-6 border-t border-gray-100 space-y-6">
                            <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                                <Shield size={18} className="text-brand-600" />
                                Admin Details
                            </h3>

                            {/* Admin Info Grid */}
                            <div className="grid gap-5 sm:grid-cols-2">
                                <div className="space-y-2">
                                    <label className="text-sm font-medium text-gray-700 flex items-center gap-2">
                                        <Building size={16} className="text-gray-400" />
                                        Department
                                    </label>
                                    <input
                                        type="text"
                                        disabled={!isEditing}
                                        value={formData.department}
                                        onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                                        placeholder="Road Maintenance Dept."
                                        className="w-full px-4 py-2.5 rounded-lg border border-gray-200 focus:border-brand-500 focus:ring-2 focus:ring-brand-200 outline-none disabled:bg-gray-50 disabled:text-gray-500 transition-all"
                                    />
                                </div>

                                <div className="space-y-2">
                                    <label className="text-sm font-medium text-gray-700 flex items-center gap-2">
                                        <BadgeCheck size={16} className="text-gray-400" />
                                        Employee ID
                                    </label>
                                    <input
                                        type="text"
                                        disabled={!isEditing}
                                        value={formData.employeeId}
                                        onChange={(e) => setFormData({ ...formData, employeeId: e.target.value })}
                                        placeholder="ADM-XXXXX"
                                        className="w-full px-4 py-2.5 rounded-lg border border-gray-200 focus:border-brand-500 focus:ring-2 focus:ring-brand-200 outline-none disabled:bg-gray-50 disabled:text-gray-500 transition-all"
                                    />
                                </div>
                            </div>

                            {/* Admin Quick Actions */}
                            <div className="bg-gradient-to-br from-purple-50 to-indigo-50 rounded-xl p-5 border border-purple-100">
                                <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                                    ⚡ Quick Admin Actions
                                </h4>
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                    <button
                                        onClick={() => navigate('/admin')}
                                        className="flex flex-col items-center gap-2 p-4 bg-white rounded-xl border border-gray-200 hover:border-purple-300 hover:shadow-md transition-all group"
                                    >
                                        <div className="w-10 h-10 bg-purple-100 text-purple-600 rounded-lg flex items-center justify-center group-hover:bg-purple-600 group-hover:text-white transition-colors">
                                            <Shield size={20} />
                                        </div>
                                        <span className="text-xs font-medium text-gray-600">Dashboard</span>
                                    </button>
                                    <button
                                        onClick={() => navigate('/admin')}
                                        className="flex flex-col items-center gap-2 p-4 bg-white rounded-xl border border-gray-200 hover:border-green-300 hover:shadow-md transition-all group"
                                    >
                                        <div className="w-10 h-10 bg-green-100 text-green-600 rounded-lg flex items-center justify-center group-hover:bg-green-600 group-hover:text-white transition-colors">
                                            <BadgeCheck size={20} />
                                        </div>
                                        <span className="text-xs font-medium text-gray-600">Approvals</span>
                                    </button>
                                    <button
                                        onClick={() => navigate('/admin')}
                                        className="flex flex-col items-center gap-2 p-4 bg-white rounded-xl border border-gray-200 hover:border-blue-300 hover:shadow-md transition-all group"
                                    >
                                        <div className="w-10 h-10 bg-blue-100 text-blue-600 rounded-lg flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-colors">
                                            <User size={20} />
                                        </div>
                                        <span className="text-xs font-medium text-gray-600">Workers</span>
                                    </button>
                                    <button
                                        onClick={() => navigate('/settings')}
                                        className="flex flex-col items-center gap-2 p-4 bg-white rounded-xl border border-gray-200 hover:border-orange-300 hover:shadow-md transition-all group"
                                    >
                                        <div className="w-10 h-10 bg-orange-100 text-orange-600 rounded-lg flex items-center justify-center group-hover:bg-orange-600 group-hover:text-white transition-colors">
                                            <Building size={20} />
                                        </div>
                                        <span className="text-xs font-medium text-gray-600">Settings</span>
                                    </button>
                                </div>
                            </div>

                            {/* Admin Permissions */}
                            <div className="bg-white rounded-xl p-5 border border-gray-100">
                                <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                                    🔐 Admin Permissions
                                </h4>
                                <div className="grid grid-cols-2 gap-3">
                                    <div className="flex items-center gap-3 p-3 bg-green-50 rounded-lg">
                                        <div className="w-8 h-8 bg-green-500 rounded-full flex items-center justify-center">
                                            <BadgeCheck size={16} className="text-white" />
                                        </div>
                                        <div>
                                            <p className="text-sm font-medium text-gray-900">Fund Management</p>
                                            <p className="text-xs text-gray-500">Add & allocate funds</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3 p-3 bg-green-50 rounded-lg">
                                        <div className="w-8 h-8 bg-green-500 rounded-full flex items-center justify-center">
                                            <BadgeCheck size={16} className="text-white" />
                                        </div>
                                        <div>
                                            <p className="text-sm font-medium text-gray-900">Payment Approval</p>
                                            <p className="text-xs text-gray-500">Approve worker payments</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3 p-3 bg-green-50 rounded-lg">
                                        <div className="w-8 h-8 bg-green-500 rounded-full flex items-center justify-center">
                                            <BadgeCheck size={16} className="text-white" />
                                        </div>
                                        <div>
                                            <p className="text-sm font-medium text-gray-900">Report Management</p>
                                            <p className="text-xs text-gray-500">View & manage all reports</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3 p-3 bg-green-50 rounded-lg">
                                        <div className="w-8 h-8 bg-green-500 rounded-full flex items-center justify-center">
                                            <BadgeCheck size={16} className="text-white" />
                                        </div>
                                        <div>
                                            <p className="text-sm font-medium text-gray-900">Worker Assignment</p>
                                            <p className="text-xs text-gray-500">Assign jobs to workers</p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* System Information */}
                            <div className="bg-gray-50 rounded-xl p-5 border border-gray-200">
                                <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                                    💻 System Information
                                </h4>
                                <div className="grid grid-cols-2 gap-4 text-sm">
                                    <div className="flex justify-between">
                                        <span className="text-gray-500">Role Level:</span>
                                        <span className="font-medium text-purple-600">Super Admin</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-gray-500">Access Level:</span>
                                        <span className="font-medium text-green-600">Full Access</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-gray-500">Last Login:</span>
                                        <span className="font-medium text-gray-700">{new Date().toLocaleDateString()}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-gray-500">Account Status:</span>
                                        <span className="font-medium text-green-600">Active</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-gray-500">Region:</span>
                                        <span className="font-medium text-gray-700">Telangana</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-gray-500">District:</span>
                                        <span className="font-medium text-gray-700">Hyderabad</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}


                    {/* Account Role Badge */}
                    <div className="pt-4">
                        <label className="text-sm font-medium text-gray-700">Account Type</label>
                        <div className="mt-2 inline-flex items-center gap-2 px-4 py-2 bg-gray-50 rounded-lg border border-gray-200 text-gray-600 capitalize">
                            {user.role === 'admin' && <Shield size={16} className="text-purple-500" />}
                            {user.role === 'worker' && <Briefcase size={16} className="text-blue-500" />}
                            {user.role === 'citizen' && <User size={16} className="text-green-500" />}
                            {user.role}
                        </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="pt-4 flex justify-end gap-3">
                        {isEditing ? (
                            <>
                                <button
                                    type="button"
                                    onClick={() => setIsEditing(false)}
                                    className="px-5 py-2.5 text-sm font-medium text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="px-5 py-2.5 text-sm font-medium text-white bg-brand-600 hover:bg-brand-700 rounded-lg shadow-sm flex items-center gap-2 transition-colors"
                                >
                                    <Save size={16} />
                                    Save Changes
                                </button>
                            </>
                        ) : (
                            <button
                                type="button"
                                onClick={() => setIsEditing(true)}
                                className="px-5 py-2.5 text-sm font-medium text-brand-600 bg-brand-50 hover:bg-brand-100 rounded-lg transition-colors"
                            >
                                Edit Profile
                            </button>
                        )}
                    </div>
                </form>
            </div>
        </div>
    );
}
