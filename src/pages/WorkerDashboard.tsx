import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore, ISSUE_TYPES, type IssueType } from '../stores/appStore';
import { AlertCircle, Briefcase, Wallet, CheckCircle, Clock, Video, ArrowRight, Filter, MapPin, LocateFixed, Circle, Square, Play, X, Navigation, CreditCard, Banknote, Shield, Activity, Target, Zap } from 'lucide-react';
import { MapComponent, type MapMarker } from '../components/MapComponent';
import { cn } from '../lib/utils';
import { useLanguage } from '../lib/LanguageContext';
import { filterByRadius, formatDistance, DEFAULT_SERVICE_RADIUS } from '../lib/locationUtils';
import { processWorkerPayout, RAZORPAY_CONFIG } from '../lib/paymentService';
import { firestoreGetUser, updateSessionActivity, db, COLLECTIONS } from '../lib/firestoreService';
import { doc, onSnapshot } from 'firebase/firestore';
import { motion, AnimatePresence } from 'framer-motion';

export function WorkerDashboard() {
    const { reports, updateReportStatus, submitRepairEvidence, user } = useAppStore();
    const navigate = useNavigate();
    const { t } = useLanguage();
    const [selectedTask, setSelectedTask] = useState<string | null>(null);
    const [evidenceDesc, setEvidenceDesc] = useState('');
    const [filterType, setFilterType] = useState<IssueType | 'all'>('all');
    const [workerLocation, setWorkerLocation] = useState<[number, number] | null>(null);
    const [locationError, setLocationError] = useState<string | null>(null);
    const [isLocating, setIsLocating] = useState(false);

    // Video recording states
    const [isRecording, setIsRecording] = useState(false);
    const [recordedVideoUrl, setRecordedVideoUrl] = useState<string | null>(null);
    const [showVideoPreview, setShowVideoPreview] = useState(false);
    const videoRef = useRef<HTMLVideoElement>(null);
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const chunksRef = useRef<Blob[]>([]);

    // UPI Withdraw states
    const [showWithdrawModal, setShowWithdrawModal] = useState(false);
    const [upiId, setUpiId] = useState(user?.upiId || '');
    const [isProcessingWithdraw, setIsProcessingWithdraw] = useState(false);
    const [withdrawAmount, setWithdrawAmount] = useState(0);

    // Started tasks tracking (Uber/Rapido style flow)
    const [startedTasks, setStartedTasks] = useState<Set<string>>(new Set());
    const [sessionError, setSessionError] = useState<string | null>(null);

    // Session validation - auto-logout if worker is deleted or logged in elsewhere
    const logout = useAppStore(state => state.logout);
    const sessionId = useAppStore(state => state.sessionId);

    useEffect(() => {
        if (!user?.id || !sessionId) return;

        // 1. REAL-TIME SESSION MONITORING (onSnapshot)
        const userDocRef = doc(db, COLLECTIONS.users, user.id);
        const unsubscribe = onSnapshot(userDocRef, (snapshot) => {
            if (snapshot.exists()) {
                const userData = snapshot.data();

                // If session ID changed on the server, we've been logged out elsewhere
                if (userData.currentSessionId && userData.currentSessionId !== sessionId) {
                    console.log('🔄 Remote login detected! Initiating logout...');
                    setSessionError('You have been logged in from another device. This session will be closed.');
                    setTimeout(() => {
                        logout();
                        navigate('/');
                    }, 4000);
                }
            } else {
                setSessionError('Your account information could not be found.');
                setTimeout(() => {
                    logout();
                    navigate('/');
                }, 4000);
            }
        }, (error) => {
            console.error('Session listener error:', error);
        });

        // 2. HEARTBEAT
        const heartbeatInterval = setInterval(() => {
            updateSessionActivity(sessionId, user.id).catch(err => {
                console.error('Heartbeat failed:', err);
            });
        }, 30000);

        return () => {
            unsubscribe();
            clearInterval(heartbeatInterval);
        };
    }, [user?.id, sessionId, logout, navigate]);

    // Check if worker profile is complete
    // Admin provides: name, email, phone, coordinates during creation
    // Worker MUST fill: address, skills, experience (these are NOT set by admin)
    const isProfileComplete = Boolean(
        user?.address &&
        user?.skills &&
        user?.experience
    );

    // Open Google Maps navigation to task location
    const openNavigation = (taskId: string, coordinates: [number, number]) => {
        setStartedTasks(prev => new Set(prev).add(taskId));
        const [lat, lng] = coordinates;
        // Open Google Maps with navigation
        const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`;
        window.open(mapsUrl, '_blank');
    };

    const detectLocation = useCallback(() => {
        if (!navigator.geolocation) {
            setLocationError('Geolocation not supported');
            return;
        }

        setIsLocating(true);
        setLocationError(null);

        navigator.geolocation.getCurrentPosition(
            (position) => {
                setWorkerLocation([position.coords.latitude, position.coords.longitude]);
                setIsLocating(false);
            },
            (error) => {
                console.error('Location error:', error);
                setLocationError('Could not detect location');
                setIsLocating(false);
            },
            { enableHighAccuracy: true, timeout: 10000 }
        );
    }, []);

    // Auto-detect worker location on mount
    useEffect(() => {
        detectLocation();
    }, [detectLocation]);

    // Get worker's registered address from profile
    const workerAddress = user?.address?.toLowerCase().trim() || '';

    // Workers see only tasks that are assigned to them by admin
    const availableTasks = useMemo(() => {
        // Show tasks assigned to this worker (status = 'assigned' and not yet submitted for approval)
        const assignedToMe = reports.filter(r =>
            r.assignedTo === user?.id &&
            r.status === 'assigned' &&
            r.paymentStatus === 'unpaid'
        );
        return assignedToMe.map(t => ({ ...t, distance: 0 }));
    }, [reports, user?.id]);

    const filteredAvailableTasks = filterType === 'all'
        ? availableTasks
        : availableTasks.filter(r => r.issueType === filterType);

    // Filter tasks that are assigned OR completed but pending approval - ONLY for this worker
    const myTasks = reports.filter(r => (r.status === 'assigned' || r.paymentStatus === 'pending_approval') && r.assignedTo === user?.id);

    // Calculate earnings based on PAID reports - ONLY for this worker
    const myCompletedPaidTasks = reports.filter(r => r.paymentStatus === 'paid' && r.assignedTo === user?.id);
    const totalEarnings = myCompletedPaidTasks.length * 5000;

    // Active Value: Assigned but not paid - ONLY for this worker
    const myActiveTasks = reports.filter(r => (r.status === 'assigned' || r.paymentStatus === 'pending_approval') && r.assignedTo === user?.id);
    const myPotentialEarnings = myActiveTasks.length * 5000;

    const getIssueTypeInfo = (issueType?: IssueType) => {
        return ISSUE_TYPES.find(t => t.id === issueType) || ISSUE_TYPES[5];
    };

    const markers: MapMarker[] = filteredAvailableTasks.map(task => {
        const issueInfo = getIssueTypeInfo(task.issueType);
        return {
            id: task.id,
            position: task.coordinates,
            title: `${issueInfo.icon} ${issueInfo.label}`,
            issueType: task.issueType,
            description: task.description,
            location: task.location,
            imageUrl: task.imageUrl,
            onAccept: () => handleTaskAction(task.id, 'assign')
        };
    });

    const handleTaskAction = (taskId: string, action: 'assign' | 'complete') => {
        if (action === 'assign') {
            updateReportStatus(taskId, 'assigned', user?.id);
        } else {
            setSelectedTask(taskId);
            setRecordedVideoUrl(null);
            setShowVideoPreview(false);
        }
    };

    // Start video recording
    const startRecording = async () => {
        try {
            // Reset previous recording
            setRecordedVideoUrl(null);
            setShowVideoPreview(false);
            chunksRef.current = [];

            const stream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: 'environment' },
                audio: true
            });
            streamRef.current = stream;

            if (videoRef.current) {
                videoRef.current.srcObject = stream;
                await videoRef.current.play();
            }

            // Use simple webm format for Chrome
            const mediaRecorder = new MediaRecorder(stream);
            mediaRecorderRef.current = mediaRecorder;

            mediaRecorder.ondataavailable = (event) => {
                console.log('Data available:', event.data.size);
                if (event.data.size > 0) {
                    chunksRef.current.push(event.data);
                }
            };

            mediaRecorder.onstop = () => {
                console.log('Recording stopped, chunks:', chunksRef.current.length);
                const blob = new Blob(chunksRef.current, { type: 'video/webm' });
                console.log('Blob size:', blob.size);
                const url = URL.createObjectURL(blob);
                setRecordedVideoUrl(url);
                setShowVideoPreview(true);
                // Clear the live stream from video element
                if (videoRef.current) {
                    videoRef.current.srcObject = null;
                }
            };

            mediaRecorder.start();
            setIsRecording(true);
        } catch (err) {
            console.error('Error starting recording:', err);
            alert('Could not access camera. Please allow camera permissions.');
        }
    };

    // Stop video recording
    const stopRecording = () => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
            mediaRecorderRef.current.stop();
            setIsRecording(false);
            // Stop all tracks after a short delay
            setTimeout(() => {
                if (streamRef.current) {
                    streamRef.current.getTracks().forEach(track => track.stop());
                }
            }, 100);
        }
    };

    // Reset recording
    const resetRecording = () => {
        if (recordedVideoUrl) {
            URL.revokeObjectURL(recordedVideoUrl);
        }
        setRecordedVideoUrl(null);
        setShowVideoPreview(false);
        chunksRef.current = [];
        if (streamRef.current) {
            streamRef.current.getTracks().forEach(track => track.stop());
        }
    };

    const handleSubmitEvidence = (e: React.FormEvent) => {
        e.preventDefault();
        if (selectedTask && recordedVideoUrl) {
            submitRepairEvidence(selectedTask, {
                // Using a sample video URL for demo (in production, upload to server)
                videoUrl: recordedVideoUrl || 'https://sample-videos.com/video321/mp4/720/big_buck_bunny_720p_1mb.mp4',
                thumbnailUrl: 'https://images.unsplash.com/photo-1540661116512-12e516d30268?auto=format&fit=crop&q=80&w=200',
                description: evidenceDesc
            });
            setSelectedTask(null);
            setEvidenceDesc('');
            resetRecording();
        } else if (selectedTask && !recordedVideoUrl) {
            alert('Please record a video before submitting.');
        }
    };

    return (
        <div className="space-y-10 font-sans relative pb-20">
            {/* Session Expired Overlay */}
            {sessionError && (
                <div className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4">
                    <div className="bg-white rounded-[2.5rem] p-10 max-w-sm w-full text-center shadow-navy border-t-8 border-accent-600 animate-reveal">
                        <div className="w-24 h-24 bg-accent-50 rounded-3xl flex items-center justify-center mx-auto mb-8 shadow-inner">
                            <AlertCircle className="w-12 h-12 text-accent-600" />
                        </div>
                        <h2 className="text-3xl font-black text-[#001a33] mb-3 tracking-tighter">Session Inactive</h2>
                        <p className="text-slate-500 mb-8 font-medium leading-relaxed">{sessionError}</p>
                        <div className="flex items-center justify-center gap-3 py-3 px-6 bg-slate-50 rounded-2xl">
                            <div className="w-2 h-2 bg-accent-600 rounded-full animate-ping"></div>
                            <span className="text-xs font-black uppercase tracking-widest text-[#003366]">Redirecting to Terminal</span>
                        </div>
                    </div>
                </div>
            )}

            {/* Profile Security Notice */}
            {!isProfileComplete && (
                <div className="bg-[#003366] text-white rounded-[2rem] p-8 flex flex-col md:flex-row items-center justify-between gap-6 shadow-navy border-t-4 border-accent-600 relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-8 opacity-10 group-hover:rotate-12 transition-transform duration-700">
                        <Shield size={100} />
                    </div>
                    <div className="flex items-center gap-6 relative z-10">
                        <div className="p-4 bg-white/10 rounded-2xl backdrop-blur-md border border-white/20">
                            <Zap className="w-8 h-8 text-accent-500" />
                        </div>
                        <div>
                            <p className="font-black text-xs uppercase tracking-[0.2em] text-accent-500 mb-1">Operational Requirement</p>
                            <h3 className="text-xl font-bold">Unauthenticated Personnel Credentials</h3>
                            <p className="text-sm text-blue-100/80 mt-1 font-medium italic">Complete personnel registration records to enable field operation assignments.</p>
                        </div>
                    </div>
                    <button
                        onClick={() => navigate('/profile')}
                        className="px-8 py-4 bg-white text-[#003366] rounded-2xl text-xs font-black uppercase tracking-widest hover:bg-slate-50 transition-all shadow-xl active:scale-95 relative z-10"
                    >
                        Personnel Terminal
                    </button>
                </div>
            )}

            <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-10 animate-reveal">
                <div>
                    <div className="flex items-center gap-3 mb-4">
                        <span className="w-12 h-1.5 bg-accent-600 rounded-full"></span>
                        <span className="text-xs font-black text-slate-400 uppercase tracking-[0.4em]">Integrated Operations Command</span>
                    </div>
                    <h1 className="text-3xl sm:text-5xl font-black text-[#001a33] tracking-tighter leading-tight">Field <span className="text-[#003366]">Operations</span></h1>
                    <p className="text-slate-500 mt-2 font-medium italic">Monitoring infrastructure restoration activities across assigned districts.</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 shrink-0">
                    <div className="bg-white/70 backdrop-blur-xl border border-white/40 p-6 rounded-3xl shadow-xl shadow-slate-200/50 flex items-center gap-3 group">
                        <div className="p-3 bg-emerald-50 text-emerald-600 rounded-2xl">
                            <Wallet size={24} />
                        </div>
                        <div>
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Total Payouts</p>
                            <p className="text-2xl font-black text-[#001a33]">₹{totalEarnings.toLocaleString()}</p>
                        </div>
                    </div>

                    <div className="bg-white/70 backdrop-blur-xl border border-white/40 p-6 rounded-3xl shadow-xl shadow-slate-200/50 flex items-center gap-3 group">
                        <div className="p-3 bg-blue-50 text-blue-600 rounded-2xl">
                            <Activity size={24} />
                        </div>
                        <div>
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Active Claims</p>
                            <p className="text-2xl font-black text-[#001a33]">₹{myPotentialEarnings.toLocaleString()}</p>
                        </div>
                    </div>

                    {totalEarnings > 0 && (
                        <button
                            onClick={() => {
                                setWithdrawAmount(totalEarnings);
                                setShowWithdrawModal(true);
                            }}
                            className="bg-[#003366] text-white p-6 rounded-3xl shadow-navy flex items-center justify-center gap-3 hover:scale-105 active:scale-95 transition-all group"
                        >
                            <Banknote size={24} className="text-accent-500" />
                            <span className="text-xs font-black uppercase tracking-widest">Withdraw Funds</span>
                        </button>
                    )}
                </div>
            </div>

            <div className="grid lg:grid-cols-3 gap-10">
                <div className="lg:col-span-2 space-y-10">
                    {/* Mission Intelligence Map */}
                    <div className="bg-white rounded-[2.5rem] overflow-hidden shadow-2xl border border-white/40 ring-1 ring-slate-100 flex flex-col h-[400px] sm:h-[600px] animate-reveal [animation-delay:100ms]">
                        <div className="px-6 sm:px-8 py-6 border-b border-slate-50 flex items-center justify-between bg-slate-50/50">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 bg-[#003366] text-white rounded-xl flex items-center justify-center shadow-navy">
                                    <Target size={20} />
                                </div>
                                <h2 className="text-sm sm:text-lg font-black text-[#001a33] uppercase tracking-widest">Intelligence</h2>
                            </div>
                            <div className="flex items-center gap-4">
                                <button
                                    onClick={detectLocation}
                                    disabled={isLocating}
                                    className={cn(
                                        "flex items-center gap-2 px-4 sm:px-6 py-2 sm:py-3 rounded-2xl text-[9px] sm:text-[10px] font-black uppercase tracking-widest transition-all",
                                        isLocating
                                            ? "bg-slate-100 text-slate-400 cursor-not-allowed"
                                            : "bg-white text-[#003366] border border-slate-100 hover:border-[#003366]/20 shadow-sm"
                                    )}
                                >
                                    <LocateFixed size={14} className={isLocating ? 'animate-spin' : ''} />
                                    <span className="hidden xs:inline">{isLocating ? 'Locking Position' : 'Sync GPS'}</span>
                                    <span className="xs:hidden">{isLocating ? 'Syncing...' : 'GPS'}</span>
                                </button>
                            </div>
                        </div>
                        <div className="flex-1 relative">
                            <MapComponent
                                markers={markers}
                                center={workerLocation || [20.5937, 78.9629]}
                                workerLocation={workerLocation}
                                showWorkerLocation={!!workerLocation}
                            />
                            {locationError && (
                                <div className="absolute top-4 left-4 right-4">
                                    <div className="bg-red-50/90 backdrop-blur-md border border-red-100 p-4 rounded-xl flex items-center gap-3 text-red-600 shadow-xl">
                                        <AlertCircle size={20} />
                                        <p className="text-[9px] font-black uppercase tracking-widest">{locationError}</p>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Mission Queue */}
                    <div className="space-y-6 animate-reveal [animation-delay:200ms]">
                        <div className="flex items-center justify-between px-2">
                            <h2 className="text-2xl font-black text-[#001a33] tracking-tighter">Mission <span className="text-[#003366]">Queue</span></h2>
                            <div className="flex items-center gap-2">
                                <Filter size={16} className="text-slate-400" />
                                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar max-w-[300px] sm:max-w-none">
                                    <button
                                        onClick={() => setFilterType('all')}
                                        className={cn(
                                            "px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all whitespace-nowrap",
                                            filterType === 'all' ? "bg-slate-900 text-white shadow-navy" : "bg-white text-slate-400 border border-slate-100 hover:border-slate-300"
                                        )}
                                    >
                                        Global
                                    </button>
                                    {ISSUE_TYPES.map(type => {
                                        const count = availableTasks.filter(r => r.issueType === type.id).length;
                                        if (count === 0) return null;
                                        return (
                                            <button
                                                key={type.id}
                                                onClick={() => setFilterType(type.id)}
                                                className={cn(
                                                    "px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all flex items-center gap-2 whitespace-nowrap",
                                                    filterType === type.id ? "bg-slate-900 text-white shadow-navy" : "bg-white text-slate-400 border border-slate-100 hover:border-slate-300"
                                                )}
                                            >
                                                <span>{type.icon}</span>
                                                {type.label}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>

                        {!isProfileComplete ? (
                            <div className="bg-white/50 backdrop-blur-sm rounded-[3rem] p-24 text-center border-4 border-dashed border-slate-200">
                                <div className="w-24 h-24 bg-white rounded-3xl flex items-center justify-center mx-auto mb-8 shadow-xl">
                                    <Shield className="text-slate-200" size={48} />
                                </div>
                                <h3 className="text-3xl font-black text-[#001a33] mb-3 tracking-tighter">Operations Locked</h3>
                                <p className="text-slate-500 max-w-sm mx-auto mb-10 font-medium">
                                    Personnel records must be finalized and GPS credentials synchronized to access field operation missions.
                                </p>
                                <button
                                    onClick={() => navigate('/profile')}
                                    className="bg-[#003366] text-white px-10 py-5 rounded-[2rem] font-black uppercase tracking-[0.2em] shadow-navy hover:scale-105 active:scale-95 transition-all text-xs"
                                >
                                    Access Personnel Terminal
                                </button>
                            </div>
                        ) : filteredAvailableTasks.length === 0 ? (
                            <div className="bg-white/70 backdrop-blur-md rounded-[2.5rem] p-16 text-center border-2 border-slate-100 shadow-xl">
                                <p className="text-slate-400 font-black text-xs uppercase tracking-widest">Zero assigned missions in current district</p>
                            </div>
                        ) : (
                            <div className="grid gap-6 grid-cols-1 sm:grid-cols-2">
                                {filteredAvailableTasks.map((task) => {
                                    const issueInfo = getIssueTypeInfo(task.issueType);
                                    return (
                                        <div key={task.id} className="bg-white rounded-[2rem] overflow-hidden shadow-xl shadow-slate-200/50 hover:shadow-2xl transition-all duration-500 group border border-white/40 ring-1 ring-slate-100 flex flex-col">
                                            <div className="aspect-video bg-slate-900 relative overflow-hidden shrink-0">
                                                <img src={task.imageUrl} alt="Mission Target" className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-all duration-1000 group-hover:scale-110" />
                                                <div className="absolute inset-0 bg-gradient-to-t from-[#001a33]/80 via-transparent to-transparent" />
                                                <div className="absolute top-4 left-4 flex gap-2">
                                                    <div className="px-3 py-1.5 rounded-xl bg-white/90 backdrop-blur-md text-[9px] font-black uppercase tracking-widest text-[#003366] shadow-lg border border-white/40 flex items-center gap-2">
                                                        <span>{issueInfo.icon}</span>
                                                        {issueInfo.label}
                                                    </div>
                                                    <div className="px-3 py-1.5 rounded-xl bg-emerald-600/90 backdrop-blur-md text-[9px] font-black uppercase tracking-widest text-white shadow-lg border border-emerald-500">
                                                        ₹5,000
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="p-6 flex-1 flex flex-col">
                                                <div className="flex items-center gap-2 text-slate-400 text-[10px] font-black uppercase tracking-widest mb-3">
                                                    <MapPin size={14} className="text-accent-500" />
                                                    <span className="truncate">{task.location}</span>
                                                </div>
                                                <div className="flex-1">
                                                    {task.description && (
                                                        <p className="text-xs font-medium text-slate-600 line-clamp-2 mb-4 italic leading-relaxed">
                                                            "{task.description}"
                                                        </p>
                                                    )}
                                                </div>
                                                <div className="pt-6 border-t border-slate-50 flex items-center gap-3">
                                                    <button
                                                        onClick={() => openNavigation(task.id, task.coordinates)}
                                                        className="flex-1 flex items-center justify-center gap-2 py-4 bg-slate-100 text-[#003366] rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-200 transition-all active:scale-95"
                                                    >
                                                        <Navigation size={14} /> Open Nav
                                                    </button>
                                                    {startedTasks.has(task.id) && (
                                                        <button
                                                            onClick={() => handleTaskAction(task.id, 'complete')}
                                                            className="flex-1 flex items-center justify-center gap-2 py-4 bg-[#003366] text-white rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-navy hover:bg-[#001a33] transition-all active:scale-95"
                                                        >
                                                            <CheckCircle size={14} /> Finish
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>

                {/* Active Duty Sidebar/Bottom Sheet */}
                <div className="space-y-10">
                    <div className="bg-[#001a33] rounded-[2.5rem] p-6 sm:p-8 text-white shadow-navy border-t-8 border-accent-600 animate-reveal [animation-delay:300ms] lg:sticky lg:top-24">
                        <div className="flex items-center gap-3 mb-8">
                            <div className="w-12 h-12 bg-white/10 rounded-2xl flex items-center justify-center border border-white/20">
                                <Briefcase className="text-accent-500" size={24} />
                            </div>
                            <div>
                                <h2 className="text-xl font-black uppercase tracking-widest leading-none">Active Duty</h2>
                                <p className="text-[10px] font-black text-blue-300 uppercase tracking-widest mt-2">{myTasks.length} Live Operations</p>
                            </div>
                        </div>

                        {myTasks.length === 0 ? (
                            <div className="text-center py-10 border-2 border-dashed border-white/10 rounded-3xl">
                                <p className="text-blue-300/50 text-[10px] font-black uppercase tracking-widest">No active assignments</p>
                            </div>
                        ) : (
                            <div className="space-y-6">
                                {myTasks.map(task => {
                                    // const issueInfo = getIssueTypeInfo(task.issueType);
                                    return (
                                        <div key={task.id} className="p-6 bg-white/5 rounded-3xl border border-white/10 relative overflow-hidden group">
                                            <div className="flex items-center gap-4 mb-4">
                                                <div className="w-14 h-14 rounded-2xl overflow-hidden border-2 border-white/20 shrink-0">
                                                    <img src={task.imageUrl} alt="Target" className="w-full h-full object-cover" />
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="font-bold text-sm truncate">{task.location}</p>
                                                    <div className="flex items-center gap-2 mt-1">
                                                        <div className={cn("w-2 h-2 rounded-full", task.paymentStatus === 'pending_approval' ? "bg-amber-500 animate-pulse" : "bg-blue-500")} />
                                                        <span className="text-[9px] font-black uppercase tracking-widest text-blue-300">
                                                            {task.paymentStatus === 'pending_approval' ? 'Pending Approval' : 'In Transit'}
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>

                                            {task.paymentStatus !== 'pending_approval' && (
                                                <div className="flex gap-2">
                                                    <button
                                                        onClick={() => openNavigation(task.id, task.coordinates)}
                                                        className="flex-1 py-3 bg-white/10 hover:bg-white/20 rounded-xl text-[9px] font-black uppercase tracking-widest text-white border border-white/10 transition-all"
                                                    >
                                                        Nav Command
                                                    </button>
                                                    {startedTasks.has(task.id) && (
                                                        <button
                                                            onClick={() => handleTaskAction(task.id, 'complete')}
                                                            className="flex-1 py-3 bg-accent-600 hover:bg-accent-700 rounded-xl text-[9px] font-black uppercase tracking-widest text-[#001a33] transition-all"
                                                        >
                                                            Restored
                                                        </button>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}

                        <div className="mt-10 p-6 bg-white/5 rounded-3xl border border-white/10">
                            <div className="flex items-center justify-between mb-4">
                                <span className="text-[10px] font-black text-blue-300 uppercase tracking-widest">Protocol Sync</span>
                                <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                            </div>
                            <p className="text-[10px] text-blue-200/60 leading-relaxed italic">
                                All field activities are monitored via real-time GPS link. Institutional integrity records are updated upon verification of visual evidence.
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Video Evidence Recording Modal - Redesigned */}
            {selectedTask && (
                <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-xl flex items-center justify-center z-[1000] p-4">
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        className="bg-white rounded-[2.5rem] shadow-navy max-w-xl w-full overflow-hidden border-t-8 border-accent-600 relative flex flex-col max-h-[90vh]"
                    >
                        <div className="p-10 border-b border-slate-100 flex items-center justify-between shrink-0">
                            <div>
                                <div className="flex items-center gap-3 mb-2">
                                    <span className="w-8 h-1 bg-accent-600 rounded-full"></span>
                                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em]">Evidence Log Terminal</span>
                                </div>
                                <h3 className="text-3xl font-black text-[#001a33] tracking-tighter flex items-center gap-3">
                                    Visual <span className="text-[#003366]">Verification</span>
                                </h3>
                            </div>
                            <button
                                onClick={() => { setSelectedTask(null); resetRecording(); }}
                                className="p-4 hover:bg-slate-100 rounded-2xl transition-all text-slate-300 hover:text-[#003366]"
                            >
                                <X size={24} />
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto p-10 custom-scrollbar">
                            <form onSubmit={handleSubmitEvidence} className="space-y-8">
                                <div className="bg-slate-900 rounded-[2rem] overflow-hidden relative aspect-video shadow-2xl border-4 border-slate-800 ring-1 ring-white/10">
                                    {showVideoPreview && recordedVideoUrl ? (
                                        <video
                                            src={recordedVideoUrl}
                                            controls
                                            className="w-full h-full object-cover"
                                        />
                                    ) : (
                                        <video
                                            ref={videoRef}
                                            className="w-full h-full object-cover"
                                            muted
                                            playsInline
                                            autoPlay
                                        />
                                    )}

                                    {isRecording && (
                                        <div className="absolute top-6 left-6 flex items-center gap-3 bg-red-600 text-white px-5 py-2 rounded-full text-[10px] font-black uppercase tracking-widest shadow-lg">
                                            <div className="w-2 h-2 bg-white rounded-full animate-pulse" />
                                            Transmission Active
                                        </div>
                                    )}

                                    {!isRecording && !showVideoPreview && (
                                        <div className="absolute inset-0 flex flex-col items-center justify-center text-white p-10 text-center">
                                            <div className="w-20 h-20 bg-white/5 rounded-3xl flex items-center justify-center border border-white/10 mb-6">
                                                <Video size={40} className="text-accent-500" />
                                            </div>
                                            <h4 className="text-xl font-bold mb-2">Initialize Evidence Link</h4>
                                            <p className="text-sm text-slate-400 max-w-xs">Visual documentation is mandatory for merit-based payouts.</p>
                                        </div>
                                    )}
                                </div>

                                <div className="flex items-center justify-center gap-4">
                                    {!isRecording && !showVideoPreview && (
                                        <button
                                            type="button"
                                            onClick={startRecording}
                                            className="px-10 py-5 bg-white text-[#003366] rounded-2xl font-black uppercase tracking-[0.2em] text-[10px] shadow-xl hover:bg-slate-50 transition-all border-2 border-[#003366]/10 active:scale-95"
                                        >
                                            Start Feed
                                        </button>
                                    )}

                                    {isRecording && (
                                        <button
                                            type="button"
                                            onClick={stopRecording}
                                            className="px-10 py-5 bg-red-600 text-white rounded-2xl font-black uppercase tracking-[0.2em] text-[10px] shadow-xl hover:bg-red-700 transition-all animate-pulse"
                                        >
                                            Terminate Feed
                                        </button>
                                    )}

                                    {showVideoPreview && recordedVideoUrl && (
                                        <div className="flex items-center gap-6">
                                            <button
                                                type="button"
                                                onClick={resetRecording}
                                                className="text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-[#003366] transition-all"
                                            >
                                                Recapture Evidence
                                            </button>
                                            <div className="flex items-center gap-3 px-6 py-3 bg-emerald-50 text-emerald-600 rounded-2xl border border-emerald-100">
                                                <CheckCircle size={18} />
                                                <span className="text-[10px] font-black uppercase tracking-widest">Evidence Locked</span>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                <div>
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4 block">Repair Execution Log</label>
                                    <textarea
                                        required
                                        value={evidenceDesc}
                                        onChange={(e) => setEvidenceDesc(e.target.value)}
                                        className="w-full p-6 bg-slate-50 border-2 border-slate-100 rounded-2xl focus:border-[#003366] focus:bg-white outline-none transition-all text-sm font-medium min-h-[100px] resize-none"
                                        placeholder="Document infrastructure restoration actions taken..."
                                    />
                                </div>

                                <div className="flex gap-4 pt-6">
                                    <button
                                        type="button"
                                        onClick={() => { setSelectedTask(null); resetRecording(); }}
                                        className="flex-1 py-5 border-2 border-slate-100 text-slate-400 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:border-slate-300 hover:text-slate-600 transition-all active:scale-95"
                                    >
                                        Abort Request
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={!recordedVideoUrl}
                                        className={cn(
                                            "flex-1 py-5 rounded-2xl font-black uppercase tracking-[0.2em] text-[10px] transition-all flex items-center justify-center gap-3 shadow-navy active:scale-95",
                                            !recordedVideoUrl
                                                ? "bg-slate-100 text-slate-300 shadow-none cursor-not-allowed"
                                                : "bg-[#003366] text-white hover:bg-[#001a33]"
                                        )}
                                    >
                                        <Play size={16} className="text-accent-500" />
                                        Initialize Protocol
                                    </button>
                                </div>
                            </form>
                        </div>
                    </motion.div>
                </div>
            )}

            {/* UPI Withdraw Modal - Redesigned */}
            {showWithdrawModal && (
                <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xl flex items-center justify-center z-[1000] p-4">
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        className="bg-white rounded-[3rem] shadow-navy max-w-md w-full overflow-hidden animate-reveal border-t-8 border-emerald-600"
                    >
                        <div className="bg-emerald-600 p-10 text-white relative overflow-hidden">
                            <div className="absolute top-0 right-0 p-10 opacity-10 rotate-12">
                                <Banknote size={150} />
                            </div>
                            <div className="relative z-10">
                                <div className="flex items-center justify-between mb-8">
                                    <div className="w-14 h-14 bg-white/20 rounded-2xl backdrop-blur-md flex items-center justify-center border border-white/20">
                                        <Wallet size={28} />
                                    </div>
                                    <button onClick={() => setShowWithdrawModal(false)} className="p-2 hover:bg-white/10 rounded-xl transition-all">
                                        <X size={24} />
                                    </button>
                                </div>
                                <h3 className="text-3xl font-black tracking-tighter">Withdraw <br /> <span className="text-emerald-200">Institutional Funds</span></h3>
                                <p className="text-emerald-100 text-[10px] font-black uppercase tracking-widest mt-4">Protocol: Secure UPI Gateway</p>
                            </div>
                        </div>

                        <div className="p-10">
                            <div className="bg-emerald-50 border border-emerald-100 rounded-[2rem] p-8 mb-10 text-center shadow-inner">
                                <p className="text-[10px] text-emerald-600 font-black uppercase tracking-widest mb-2">Current Disbursement Amount</p>
                                <p className="text-5xl font-black text-emerald-700 tracking-tighter">₹{withdrawAmount.toLocaleString()}</p>
                            </div>

                            <div className="space-y-6">
                                <div>
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4 block">Unified Payments Interface (UPI) ID</label>
                                    <div className="relative group">
                                        <CreditCard className="absolute left-6 top-6 text-emerald-600 group-focus-within:scale-110 transition-transform" size={20} />
                                        <input
                                            type="text"
                                            value={upiId}
                                            onChange={(e) => setUpiId(e.target.value)}
                                            className="w-full pl-16 pr-6 py-6 bg-slate-50 border-2 border-slate-100 rounded-2xl focus:border-emerald-600 focus:bg-white outline-none transition-all text-sm font-bold placeholder:font-normal"
                                            placeholder="personnel@upi"
                                        />
                                    </div>
                                    <p className="text-[9px] text-slate-400 mt-4 px-2 italic">Credentials: person@bank, cell_number@upi, or upi_handle@provider</p>
                                </div>

                                <button
                                    onClick={async () => {
                                        if (!upiId) {
                                            alert('Please enter your UPI ID');
                                            return;
                                        }
                                        setIsProcessingWithdraw(true);
                                        try {
                                            const result = await processWorkerPayout({
                                                workerId: user?.id || '',
                                                workerName: user?.name || '',
                                                amount: withdrawAmount,
                                                upiId: upiId,
                                                reportId: ''
                                            });

                                            if (result.success) {
                                                alert(`✅ Disbursement Successful!\n\n${result.message}\n\nProtocol ID: ${result.transactionId}`);
                                                setShowWithdrawModal(false);
                                            } else {
                                                alert(`❌ Transmission Failed: ${result.message}`);
                                            }
                                        } catch (err) {
                                            console.error(err);
                                        } finally {
                                            setIsProcessingWithdraw(false);
                                        }
                                    }}
                                    disabled={isProcessingWithdraw || !upiId}
                                    className="w-full bg-emerald-600 text-white py-6 rounded-2xl font-black uppercase tracking-[0.2em] text-xs shadow-xl shadow-emerald-900/10 hover:bg-emerald-700 transition-all flex items-center justify-center gap-3 active:scale-95 disabled:opacity-50"
                                >
                                    {isProcessingWithdraw ? (
                                        <>
                                            <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                            Authorizing...
                                        </>
                                    ) : (
                                        <>
                                            <Banknote size={20} />
                                            Disburse Funds
                                        </>
                                    )}
                                </button>

                                <div className="flex items-center justify-center gap-4 text-[9px] font-black text-slate-300 uppercase tracking-widest pt-4">
                                    <div className="flex items-center gap-1.5"><Shield size={12} /> Encrypted</div>
                                    <div className="w-1 h-1 bg-slate-200 rounded-full" />
                                    <div>Instant Settlement</div>
                                </div>
                            </div>
                        </div>
                    </motion.div>
                </div>
            )}
        </div>
    );
}
