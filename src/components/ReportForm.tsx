import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useAppStore, ISSUE_TYPES, type IssueType } from '../stores/appStore';
import { MapComponent } from './MapComponent';
import { Video, MapPin, X, AlertCircle, Trash2, ArrowRight } from 'lucide-react';
import { cn } from '../lib/utils';
import { useCurrentLocation } from '../lib/useCurrentLocation';
import { motion } from 'framer-motion';

export function ReportForm({ onClose }: { onClose: () => void }) {
    const { addReport } = useAppStore();
    const [step, setStep] = useState(1);
    const [issueType, setIssueType] = useState<IssueType | null>(null);
    const [description, setDescription] = useState('');
    const [location, setLocation] = useState<[number, number] | null>(null);
    const [customLocationName, setCustomLocationName] = useState('');
    const [video, setVideo] = useState<string | null>(null);
    const [videoThumbnail, setVideoThumbnail] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const videoRef = useRef<HTMLVideoElement>(null);
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const chunksRef = useRef<Blob[]>([]);
    const [isRecording, setIsRecording] = useState(false);
    const [isCameraOpen, setIsCameraOpen] = useState(false);
    const [cameraError, setCameraError] = useState<string | null>(null);
    const [recordingTime, setRecordingTime] = useState(0);
    const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

    // Auto-location hook - start detecting when entering video step (step 2)
    const { location: autoLocation, getLocation } = useCurrentLocation(step === 2);

    // Set location when auto-detected - always sync with latest autoLocation
    useEffect(() => {
        if (autoLocation) {
            setLocation(autoLocation);
        }
    }, [autoLocation]);

    // Cleanup camera stream on unmount
    useEffect(() => {
        return () => {
            if (streamRef.current) {
                streamRef.current.getTracks().forEach(track => track.stop());
            }
            if (timerRef.current) clearInterval(timerRef.current);
        };
    }, []);

    useEffect(() => {
        if (isRecording) {
            timerRef.current = setInterval(() => {
                setRecordingTime(prev => prev + 1);
            }, 1000);
        } else {
            if (timerRef.current) clearInterval(timerRef.current);
            setRecordingTime(0);
        }
    }, [isRecording]);

    const openCamera = useCallback(async () => {
        try {
            setCameraError(null);
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
                audio: true
            });
            streamRef.current = stream;
            if (videoRef.current) {
                videoRef.current.srcObject = stream;
            }
            setIsCameraOpen(true);
        } catch (err) {
            console.error('Camera error:', err);
            setCameraError('Unable to access camera. Please grant camera permission and try again.');
        }
    }, []);

    const closeCamera = useCallback(() => {
        if (streamRef.current) {
            streamRef.current.getTracks().forEach(track => track.stop());
            streamRef.current = null;
        }
        setIsCameraOpen(false);
        setIsRecording(false);
    }, []);

    const stopRecording = useCallback(() => {
        if (mediaRecorderRef.current?.state === 'recording') {
            mediaRecorderRef.current.stop();
        }
        closeCamera();
    }, [closeCamera]);

    const startRecording = useCallback(() => {
        if (!streamRef.current) return;
        chunksRef.current = [];
        const mediaRecorder = new MediaRecorder(streamRef.current, { mimeType: 'video/webm' });
        mediaRecorderRef.current = mediaRecorder;

        mediaRecorder.ondataavailable = (event) => {
            if (event.data.size > 0) {
                chunksRef.current.push(event.data);
            }
        };

        mediaRecorder.onstop = () => {
            const blob = new Blob(chunksRef.current, { type: 'video/webm' });
            const videoUrl = URL.createObjectURL(blob);
            setVideo(videoUrl);

            // Generate thumbnail
            const videoEl = document.createElement('video');
            videoEl.src = videoUrl;
            videoEl.onloadeddata = () => { videoEl.currentTime = 0.5; };
            videoEl.onseeked = () => {
                const canvas = document.createElement('canvas');
                canvas.width = videoEl.videoWidth;
                canvas.height = videoEl.videoHeight;
                const ctx = canvas.getContext('2d');
                ctx?.drawImage(videoEl, 0, 0);
                setVideoThumbnail(canvas.toDataURL('image/jpeg'));
            };
        };

        mediaRecorder.start();
        setIsRecording(true);

        // Auto-stop after 30 seconds
        setTimeout(() => {
            if (mediaRecorderRef.current?.state === 'recording') {
                stopRecording();
            }
        }, 30000);
    }, [stopRecording]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!location || !video || !issueType) return;

        setIsSubmitting(true);
        try {
            const locationName = customLocationName || `${location[0].toFixed(6)}, ${location[1].toFixed(6)}`;

            await addReport({
                location: locationName,
                coordinates: location,
                imageUrl: videoThumbnail || '/video-placeholder.jpg',
                videoUrl: video,
                issueType: issueType,
                description: description || undefined,
            });

            onClose();
        } catch (error) {
            console.error('Submission failed:', error);
        } finally {
            setIsSubmitting(false);
        }
    };

    const selectedIssue = ISSUE_TYPES.find(t => t.id === issueType);

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={onClose}
                className="absolute inset-0 bg-slate-900/60 backdrop-blur-xl"
            />

            <motion.div
                layoutId="report-modal"
                initial={{ opacity: 0, y: 50, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 50, scale: 0.95 }}
                className="bg-white sm:rounded-[2.5rem] w-full max-w-2xl overflow-hidden shadow-navy border-t-8 border-accent-600 relative z-10 h-full sm:h-auto max-h-[100vh] sm:max-h-[95vh] flex flex-col"
            >
                {/* Terminal Header */}
                <div className="px-10 pt-10 pb-6 border-b border-slate-100 flex items-center justify-between shrink-0">
                    <div>
                        <div className="flex items-center gap-3 mb-2">
                            <span className="w-10 h-1 bg-accent-600 rounded-full"></span>
                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em]">Institutional Submission Terminal</span>
                        </div>
                        <h2 className="text-xl sm:text-3xl font-black text-[#001a33] tracking-tighter">Infrastructure <span className="text-[#003366]">Integrity Filing</span></h2>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-4 hover:bg-slate-100 rounded-2xl transition-all text-slate-300 hover:text-[#003366]"
                    >
                        <X size={24} />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto p-10 custom-scrollbar">
                    {/* Secure Step Navigation */}
                    <div className="flex items-center gap-2 sm:gap-4 mb-10 sm:mb-12">
                        {[1, 2, 3].map((num) => (
                            <div key={num} className="flex-1 flex flex-col gap-2">
                                <div className={cn(
                                    "h-1.5 sm:h-2 rounded-full transition-all duration-700",
                                    step >= num ? "bg-[#003366] shadow-navy" : "bg-slate-100"
                                )} />
                                <span className={cn(
                                    "text-[8px] sm:text-[9px] font-black uppercase tracking-widest truncate",
                                    step >= num ? "text-[#003366]" : "text-slate-300"
                                )}>
                                    {num === 1 ? 'Class.' : num === 2 ? 'Evidence' : 'Location'}
                                </span>
                            </div>
                        ))}
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-8">
                        {step === 1 && (
                            <div className="space-y-8 animate-reveal">
                                <div>
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4 block">Select Issue Category</label>
                                    <div className="grid grid-cols-2 gap-4">
                                        {ISSUE_TYPES.map((type) => (
                                            <button
                                                key={type.id}
                                                type="button"
                                                onClick={() => setIssueType(type.id)}
                                                className={cn(
                                                    "p-6 rounded-2xl transition-all flex flex-col items-center gap-3 border-2 group",
                                                    issueType === type.id
                                                        ? "bg-[#003366] border-[#003366] text-white shadow-navy scale-[1.02]"
                                                        : "bg-white border-slate-100 hover:border-slate-300"
                                                )}
                                            >
                                                <span className="text-3xl transition-transform group-hover:scale-110">{type.icon}</span>
                                                <span className={cn(
                                                    "text-[10px] font-black uppercase tracking-widest",
                                                    issueType === type.id ? "text-white" : "text-slate-500"
                                                )}>{type.label}</span>
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div>
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4 block">Institutional Description</label>
                                    <textarea
                                        required
                                        placeholder="Provide specific details regarding the infrastructure defect..."
                                        className="w-full p-6 bg-slate-50 border-2 border-slate-100 rounded-2xl focus:border-[#003366] focus:bg-white outline-none transition-all text-sm font-medium min-h-[120px] resize-none"
                                        value={description}
                                        onChange={(e) => setDescription(e.target.value)}
                                    />
                                </div>
                            </div>
                        )}

                        {step === 2 && (
                            <div className="space-y-8 animate-reveal">
                                <div className="bg-slate-900 rounded-[2.5rem] aspect-video relative overflow-hidden shadow-2xl border-4 border-slate-800 ring-1 ring-white/10 group">
                                    {!isCameraOpen && !video ? (
                                        <div className="absolute inset-0 flex flex-col items-center justify-center gap-6 p-10 text-center">
                                            <div className="w-24 h-24 bg-white/5 rounded-3xl flex items-center justify-center border border-white/10 group-hover:bg-white/10 transition-all duration-500">
                                                <Video size={48} className="text-accent-500" />
                                            </div>
                                            <div>
                                                <h3 className="text-xl font-bold text-white mb-2">Video Evidence Capture</h3>
                                                <p className="text-slate-400 text-sm max-w-xs">30-second secure visual recording required for verification.</p>
                                                {cameraError && <p className="text-red-400 text-xs mt-2">{cameraError}</p>}
                                            </div>
                                            <button
                                                type="button"
                                                onClick={openCamera}
                                                className="bg-white text-[#003366] px-10 py-5 rounded-2xl font-black uppercase tracking-widest hover:bg-slate-50 transition-all text-xs shadow-xl active:scale-95"
                                            >
                                                Initiate Secure Link
                                            </button>
                                        </div>
                                    ) : isCameraOpen ? (
                                        <>
                                            <video
                                                ref={videoRef}
                                                autoPlay
                                                muted
                                                playsInline
                                                className="w-full h-full object-cover"
                                            />
                                            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent flex flex-col justify-end p-8">
                                                <div className="flex items-center justify-between">
                                                    <div className="flex items-center gap-3">
                                                        <div className={cn("w-3 h-3 rounded-full animate-pulse", isRecording ? "bg-red-600" : "bg-white/40")} />
                                                        <span className="text-white font-black uppercase tracking-widest text-[10px]">
                                                            {isRecording ? `REC - ${recordingTime}s` : 'System Ready'}
                                                        </span>
                                                    </div>
                                                    <div className="flex gap-4">
                                                        <button
                                                            type="button"
                                                            onClick={isRecording ? stopRecording : startRecording}
                                                            className={cn(
                                                                "px-8 py-3 rounded-xl font-black uppercase tracking-widest text-[10px] transition-all",
                                                                isRecording ? "bg-red-600 text-white" : "bg-white text-black"
                                                            )}
                                                        >
                                                            {isRecording ? 'Terminate' : 'Start Feed'}
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={closeCamera}
                                                            className="px-6 py-3 bg-white/10 backdrop-blur-md text-white border border-white/20 rounded-xl text-[10px] uppercase font-black tracking-widest"
                                                        >
                                                            Cancel
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        </>
                                    ) : video ? (
                                        <div className="relative w-full h-full">
                                            <video src={video} controls className="w-full h-full object-cover" />
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setVideo(null);
                                                    setVideoThumbnail(null);
                                                    openCamera();
                                                }}
                                                className="absolute top-5 right-5 p-3 bg-red-600 text-white rounded-xl shadow-lg hover:bg-red-700 transition-all"
                                            >
                                                <Trash2 size={18} />
                                            </button>
                                        </div>
                                    ) : null}
                                </div>
                                <div className="flex items-start gap-4 p-6 bg-amber-50 rounded-2xl border border-amber-100">
                                    <AlertCircle className="shrink-0 text-amber-600" size={20} />
                                    <p className="text-xs text-amber-800 font-medium leading-relaxed">
                                        Evidence must clearly show the infrastructure defect. Video recordings are encrypted and securely stored for administrative audit activities.
                                    </p>
                                </div>
                            </div>
                        )}

                        {step === 3 && (
                            <div className="space-y-8 animate-reveal">
                                <div>
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4 block">Geolocation Verification</label>
                                    <div className="relative group">
                                        <MapPin className="absolute left-6 top-6 text-[#003366] group-focus-within:scale-110 transition-transform" size={20} />
                                        <input
                                            type="text"
                                            required
                                            placeholder="Detecting precise coordinates..."
                                            className="w-full pl-16 pr-6 py-6 bg-slate-50 border-2 border-slate-100 rounded-2xl focus:border-[#003366] focus:bg-white outline-none transition-all text-sm font-medium"
                                            value={customLocationName}
                                            onChange={(e) => setCustomLocationName(e.target.value)}
                                        />
                                    </div>
                                    <div className="mt-4 flex flex-col md:flex-row items-center justify-between gap-4">
                                        <div className="flex items-center gap-2">
                                            <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Precision Lock: High</span>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={getLocation}
                                            className="text-[10px] font-black uppercase tracking-widest text-[#003366] hover:underline"
                                        >
                                            Re-Sync Coordinates
                                        </button>
                                    </div>
                                </div>

                                <div className="flex-1 rounded-[2rem] overflow-hidden border-4 border-slate-100 relative min-h-[300px] shadow-inner mb-6">
                                    <MapComponent
                                        interactive
                                        onLocationSelect={(lat, lng) => setLocation([lat, lng])}
                                        center={location || [20.5937, 78.9629]}
                                    />
                                    {location && (
                                        <div className="absolute bottom-5 left-5 right-5 bg-white/90 backdrop-blur-md p-4 rounded-2xl shadow-xl border border-white/40 z-[1000]">
                                            <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">GPS Lock Confirmation</p>
                                            <p className="text-xs font-mono font-bold text-[#003366]">{location[0].toFixed(6)}, {location[1].toFixed(6)}</p>
                                        </div>
                                    )}
                                </div>

                                <div className="p-8 bg-[#003366] rounded-[2rem] text-white shadow-navy border-t-4 border-accent-600">
                                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-accent-500 mb-2">Registry Summary</p>
                                    <div className="grid grid-cols-2 gap-6">
                                        <div>
                                            <p className="text-[8px] font-black text-blue-200 uppercase tracking-widest">Classification</p>
                                            <p className="text-sm font-bold uppercase tracking-tight">{selectedIssue?.label || 'AWAITING'}</p>
                                        </div>
                                        <div>
                                            <p className="text-[8px] font-black text-blue-200 uppercase tracking-widest">Evidence Status</p>
                                            <p className="text-sm font-bold uppercase tracking-tight">{video ? 'VISUAL LOCKED' : 'AWAITING'}</p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        <div className="flex flex-col sm:flex-row gap-4 pt-6 shrink-0">
                            {step > 1 && (
                                <button
                                    type="button"
                                    onClick={() => setStep(prev => prev - 1)}
                                    className="w-full sm:w-auto px-8 py-5 border-2 border-slate-100 text-slate-400 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:border-slate-300 hover:text-slate-600 transition-all active:scale-95 order-2 sm:order-1"
                                >
                                    Previous Stage
                                </button>
                            )}
                            <button
                                type={step === 3 ? 'submit' : 'button'}
                                onClick={step === 3 ? undefined : () => {
                                    if (step === 1 && !issueType) return;
                                    if (step === 2 && !video) return;
                                    setStep(prev => prev + 1);
                                }}
                                disabled={isSubmitting || (step === 1 && !issueType) || (step === 2 && !video)}
                                className={cn(
                                    "flex-1 py-5 rounded-2xl font-black uppercase tracking-[0.2em] text-[10px] transition-all flex items-center justify-center gap-3 shadow-navy active:scale-95 order-1 sm:order-2",
                                    isSubmitting || (step === 1 && !issueType) || (step === 2 && !video)
                                        ? "bg-slate-100 text-slate-300 shadow-none cursor-not-allowed"
                                        : "bg-[#003366] text-white hover:bg-[#001a33]"
                                )}
                            >
                                {isSubmitting ? (
                                    <>
                                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                        Transmitting...
                                    </>
                                ) : (
                                    <>
                                        {step === 3 ? 'Finalize Filing' : 'Continue Sequence'}
                                        <ArrowRight size={16} />
                                    </>
                                )}
                            </button>
                        </div>
                    </form>
                </div>
            </motion.div>
        </div>
    );
}
