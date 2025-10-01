import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { getAuth, signOut } from 'firebase/auth';
import {
  firestoreAddUser,
  firestoreGetUserByEmail,
  firestoreUpdateUser,
  firestoreDeleteUser,
  firestoreGetAllUsers,
  firestoreAddReport,
  firestoreUpdateReport,
  firestoreDeleteReport,
  firestoreGetAllReports,
  firestoreGetFunds,
  firestoreUpdateFunds,
  firestoreAddNotification,
  firestoreGetNotifications,
  firestoreMarkNotificationRead,
  initializeDefaultUsers,
  initializeDefaultFunds,
  subscribeToReports,
  subscribeToNotifications,
  subscribeToUsers,
  removeSession
} from '../lib/firestoreService';

export type UserRole = 'citizen' | 'worker' | 'admin';

export type IssueType = 'pothole' | 'drainage' | 'road_damage' | 'streetlight' | 'footpath' | 'other';

export const ISSUE_TYPES: { id: IssueType; label: string; icon: string; color: string }[] = [
  { id: 'pothole', label: 'Pothole', icon: '🕳️', color: 'bg-orange-100 text-orange-700 border-orange-200' },
  { id: 'drainage', label: 'Drainage Blockage', icon: '🚿', color: 'bg-blue-100 text-blue-700 border-blue-200' },
  { id: 'road_damage', label: 'Road Damage', icon: '🛣️', color: 'bg-red-100 text-red-700 border-red-200' },
  { id: 'streetlight', label: 'Streetlight Issue', icon: '💡', color: 'bg-yellow-100 text-yellow-700 border-yellow-200' },
  { id: 'footpath', label: 'Footpath Damage', icon: '🚶', color: 'bg-purple-100 text-purple-700 border-purple-200' },
  { id: 'other', label: 'Other Issue', icon: '📋', color: 'bg-gray-100 text-gray-700 border-gray-200' },
];

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  earnings?: number;
  phone?: string;
  address?: string;
  profilePhoto?: string;
  skills?: string;
  experience?: string;
  availability?: string;
  department?: string;
  employeeId?: string;
  coordinates?: [number, number];  // Worker's registered location [lat, lng]
  serviceRadius?: number;          // Service radius in km (default 10)
  upiId?: string;                  // Worker's UPI ID for payments
  currentSessionId?: string;       // ID of the current active session
  sessionLastActive?: string;      // ISO timestamp of last activity
  sessionDeviceInfo?: string;      // Information about the device
  workerType?: 'plumber' | 'electrician';  // Worker specialization
  workerSubCategory?: string;              // Sub-category within workerType
  workerExperience?: string;               // Experience level (1yr, 2yrs, etc.)
  rating?: number;                 // Average citizen rating (1-5)
  recentComments?: { text: string; citizenName: string; timestamp: number; rating: number }[];  // Citizen comments with individual ratings
}

export interface Report {
  id: string;
  location: string;
  coordinates: [number, number];
  imageUrl: string;
  issueType: IssueType;
  description?: string;
  status: 'pending' | 'assigned' | 'completed';
  timestamp: number;
  reportedBy?: string;
  assignedTo?: string;
  repairEvidence?: {
    videoUrl: string;
    thumbnailUrl?: string;
    description: string;
    timestamp: number;
  };
  paymentStatus: 'unpaid' | 'pending_approval' | 'paid';
  videoUrl?: string;
  citizenRating?: number;    // 1-5 star rating from citizen
  citizenComment?: string;   // Citizen feedback comment
}

export interface Notification {
  id: string;
  message: string;
  type: 'info' | 'success' | 'warning';
  timestamp: number;
  read: boolean;
  reportId?: string;
  forRole?: 'citizen' | 'worker' | 'admin' | 'all';
  forUserId?: string;
  category?: 'report_status' | 'payment' | 'assignment' | 'system';
}

export interface Transaction {
  id: string;
  type: 'fund_addition' | 'worker_payment' | 'fund_allocation';
  amount: number;
  timestamp: number;
  description: string;
  reference?: string;
  workerId?: string;
  workerName?: string;
  reportId?: string;
  status: 'completed' | 'pending' | 'failed';
  paymentMethod?: string;
}

export interface AppState {
  user: User | null;
  sessionId: string | null;
  reports: Report[];
  notifications: Notification[];
  transactions: Transaction[];
  funds: {
    total: number;
    allocated: number;
  };
  settings: {
    notifications: boolean;
    darkMode: boolean;
    publicProfile: boolean;
    autoLocation: boolean;
  };
  currentUserLocation: [number, number] | null;
  users: User[];
  firestoreInitialized: boolean;

  // Actions
  login: (email: string, password?: string) => Promise<boolean>;
  logout: () => void;
  registerUser: (user: User) => Promise<boolean>;
  addReport: (report: Omit<Report, 'id' | 'status' | 'timestamp' | 'paymentStatus'>) => Promise<void>;
  updateReportStatus: (id: string, status: Report['status'], workerId?: string) => Promise<void>;
  submitRepairEvidence: (id: string, evidence: { videoUrl: string; thumbnailUrl?: string; description: string }) => Promise<void>;
  submitCitizenRating: (reportId: string, rating: number, comment: string) => Promise<void>;
  approvePayment: (id: string) => Promise<void>;
  allocateFunds: (amount: number) => void;
  addFunds: (amount: number) => Promise<void>;
  setCurrentUserLocation: (location: [number, number] | null) => void;
  updateSettings: (settings: Partial<AppState['settings']>) => void;
  deleteReport: (id: string) => Promise<void>;
  updateUser: (updates: Partial<User>) => Promise<void>;
  updateUserById: (userId: string, updates: Partial<User>) => Promise<void>;
  deleteUserById: (userId: string) => Promise<void>;
  addNotification: (notification: Omit<Notification, 'id' | 'timestamp' | 'read'>) => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => void;

  // Firestore sync actions
  initializeFirestore: () => Promise<void>;
  setReports: (reports: Report[]) => void;
  setNotifications: (notifications: Notification[]) => void;
  setUsers: (users: User[]) => void;
  setFunds: (funds: { total: number; allocated: number }) => void;
}

// Store unsubscribe functions
let unsubscribeReports: (() => void) | null = null;
let unsubscribeNotifications: (() => void) | null = null;
let unsubscribeUsers: (() => void) | null = null;

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      user: null,
      sessionId: null,
      users: [],  // No default users - admin is handled separately, workers/citizens must register
      reports: [],
      notifications: [],
      transactions: [],
      funds: {
        total: 1000000,
        allocated: 0,
      },
      settings: {
        notifications: true,
        darkMode: false,
        publicProfile: true,
        autoLocation: true,
      },
      currentUserLocation: null,
      firestoreInitialized: false,

      // Initialize Firestore and subscribe to real-time updates
      initializeFirestore: async () => {
        if (get().firestoreInitialized) return;

        try {
          // Initialize default data in Firestore
          await initializeDefaultUsers();
          await initializeDefaultFunds();

          // Load initial data
          const [users, reports, funds, notifications] = await Promise.all([
            firestoreGetAllUsers(),
            firestoreGetAllReports(),
            firestoreGetFunds(),
            firestoreGetNotifications()
          ]);

          set({
            users: users.length > 0 ? users : get().users,
            reports,
            funds,
            notifications,
            firestoreInitialized: true
          });

          // Subscribe to real-time updates
          unsubscribeReports = subscribeToReports((reports) => {
            console.log('📥 Reports received from Firebase:', reports.length, 'reports');
            console.log('📋 Report statuses:', reports.map(r => ({ id: r.id.slice(0, 8), status: r.status, location: r.location?.slice(0, 20) })));
            set({ reports });
          });

          unsubscribeNotifications = subscribeToNotifications((notifications) => {
            set({ notifications });
          });

          unsubscribeUsers = subscribeToUsers((users) => {
            console.log('👥 Users sync from Firebase:', users.length, 'users');
            set({ users });

            // CRITICAL: If current user is no longer in the users list, they were deleted!
            // EXCEPTION: Admins are not in the 'users' collection by default
            const state = get();
            if (state.user && state.user.role !== 'admin' && !users.find(u => u.id === state.user?.id)) {
              console.warn('⚠️ Current user not found in sync - possible deletion. Logging out...');
              state.logout();
            }
          });

          console.log('Firestore initialized successfully');
        } catch (error) {
          console.error('Failed to initialize Firestore:', error);
          set({ firestoreInitialized: true }); // Mark as initialized to prevent retries
        }
      },

      // Setters for real-time updates
      setReports: (reports) => set({ reports }),
      setNotifications: (notifications) => set({ notifications }),
      setUsers: (users) => set({ users }),
      setFunds: (funds) => set({ funds }),

      login: async (email) => {
        // Authoritative check against Firestore ONLY for security & sync
        const user = await firestoreGetUserByEmail(email);

        if (user) {
          // Just authenticate - session creation is handled by the login page
          set({ user });
          return true;
        }
        return false;
      },

      logout: () => {
        // Remove session before clearing state
        const { sessionId, user } = get();
        if (sessionId) {
          removeSession(sessionId, user?.id).catch(err => console.error('Session removal failed:', err));
        }

        // Unsubscribe from Firestore listeners FIRST
        if (unsubscribeReports) {
          unsubscribeReports();
          unsubscribeReports = null;
        }
        if (unsubscribeNotifications) {
          unsubscribeNotifications();
          unsubscribeNotifications = null;
        }
        if (unsubscribeUsers) {
          unsubscribeUsers();
          unsubscribeUsers = null;
        }

        // Clear ALL in-memory state to prevent data leakage between users
        set({
          user: null,
          sessionId: null,
          reports: [],
          notifications: [],
          transactions: [],
          firestoreInitialized: false,
          currentUserLocation: null
        });

        // Clear localStorage to remove persisted state
        localStorage.removeItem('road-repair-storage'); // Fixed key: was srms-storage
        localStorage.removeItem('readNotificationIds');

        // Sign out of Firebase auth
        try {
          const auth = getAuth();
          signOut(auth);
        } catch (error) {
          console.error('Firebase signOut error:', error);
        }
      },

      registerUser: async (newUser) => {
        // Check Firestore - Authoritative source
        const existingUser = await firestoreGetUserByEmail(newUser.email);
        if (existingUser) {
          console.warn('⚠️ Email already registered in Firestore:', newUser.email);
          return false;
        }

        // Add to Firestore
        try {
          await firestoreAddUser(newUser);

          // Update local state immediately for faster UI feedback
          const state = get();
          set({
            users: [...state.users, newUser],
            user: newUser
          });

          console.log('✅ User registered and added to local state:', newUser.email);
          return true;
        } catch (error) {
          console.error('❌ Failed to register user:', error);
          return false;
        }
      },

      addReport: async (reportData) => {
        const state = get();
        const newReport: Report = {
          ...reportData,
          id: crypto.randomUUID(),
          status: 'pending',
          timestamp: Date.now(),
          paymentStatus: 'unpaid',
          reportedBy: state.user?.id || '',
          // Ensure description is never undefined (Firestore doesn't accept undefined)
          description: reportData.description || ''
        };

        console.log('📝 Creating new report:', { id: newReport.id, location: newReport.location, status: newReport.status });

        // Update local state immediately
        set({ reports: [...state.reports, newReport] });
        console.log('✅ Report added to local state. Total reports:', state.reports.length + 1);

        // Clean undefined values for Firestore (Firestore doesn't accept undefined)
        const cleanReport = Object.fromEntries(
          Object.entries(newReport).filter(([, v]) => v !== undefined)
        ) as Report;

        // Sync to Firestore
        try {
          await firestoreAddReport(cleanReport);
          console.log('🔥 Report synced to Firestore successfully:', newReport.id);
        } catch (error) {
          console.error('❌ Failed to sync report to Firestore:', error);
        }
      },

      updateReportStatus: async (id, status, workerId) => {
        const state = get();
        const report = state.reports.find((r) => r.id === id);
        if (!report) return;

        const newFunds = { ...state.funds };
        const updatedReports = state.reports.map((r) => {
          if (r.id !== id) return r;
          return { ...r, status, assignedTo: workerId || r.assignedTo };
        });

        if (status === 'assigned' && report.status === 'pending') {
          newFunds.allocated += 5000;
        }

        const statusMessages: Record<string, { message: string; type: 'info' | 'success' | 'warning' }> = {
          assigned: { message: `Your report at ${report.location} has been assigned to a worker`, type: 'info' },
          completed: { message: `Your report at ${report.location} has been fixed!`, type: 'success' },
        };

        const notificationInfo = statusMessages[status];
        let newNotifications = state.notifications;

        if (notificationInfo && state.settings.notifications) {
          const notification: Notification = {
            ...notificationInfo,
            id: crypto.randomUUID(),
            timestamp: Date.now(),
            read: false,
            reportId: id,
          };
          newNotifications = [notification, ...state.notifications].slice(0, 50);

          // Sync notification to Firestore
          firestoreAddNotification(notification).catch(console.error);
        }

        set({
          reports: updatedReports,
          funds: newFunds,
          notifications: newNotifications,
        });

        // Sync to Firestore
        try {
          await firestoreUpdateReport(id, { status, assignedTo: workerId || report.assignedTo });
          await firestoreUpdateFunds(newFunds);
        } catch (error) {
          console.error('Failed to sync to Firestore:', error);
        }
      },

      submitRepairEvidence: async (id, evidence) => {
        const state = get();
        const updatedReports = state.reports.map(r =>
          r.id === id ? {
            ...r,
            status: 'completed' as const,
            repairEvidence: { ...evidence, timestamp: Date.now() },
            paymentStatus: 'pending_approval' as const
          } : r
        );

        set({ reports: updatedReports });

        // Sync to Firestore
        try {
          await firestoreUpdateReport(id, {
            status: 'completed',
            repairEvidence: { ...evidence, timestamp: Date.now() },
            paymentStatus: 'pending_approval'
          });
        } catch (error) {
          console.error('Failed to sync evidence to Firestore:', error);
        }
      },

      submitCitizenRating: async (reportId, rating, comment) => {
        const state = get();
        const report = state.reports.find(r => r.id === reportId);
        if (!report || !report.assignedTo) return;

        // Update report with citizen feedback
        const updatedReports = state.reports.map(r =>
          r.id === reportId ? { ...r, citizenRating: rating, citizenComment: comment } : r
        );

        // Get citizen name for comment attribution
        const citizenName = state.user?.name || 'Anonymous';

        // Recalculate worker's average rating from all their rated reports
        const workerId = report.assignedTo;
        const allWorkerReports = updatedReports.filter(r => r.assignedTo === workerId && r.citizenRating);
        const avgRating = allWorkerReports.length > 0
          ? Math.round((allWorkerReports.reduce((sum, r) => sum + (r.citizenRating || 0), 0) / allWorkerReports.length) * 10) / 10
          : rating;

        // Build comments list (store all, UI shows latest 2)
        const worker = state.users.find(u => u.id === workerId);
        const existingComments = worker?.recentComments || [];
        const newComment = { text: comment, citizenName, timestamp: Date.now(), rating };
        const recentComments = [newComment, ...existingComments];

        // Update worker user
        const updatedUsers = state.users.map(u =>
          u.id === workerId ? { ...u, rating: avgRating, recentComments } : u
        );

        set({ reports: updatedReports, users: updatedUsers });

        // Sync to Firestore
        try {
          await firestoreUpdateReport(reportId, { citizenRating: rating, citizenComment: comment });
          await firestoreUpdateUser(workerId, { rating: avgRating, recentComments });
        } catch (error) {
          console.error('Failed to sync citizen rating to Firestore:', error);
        }
      },

      approvePayment: async (id) => {
        const state = get();
        const report = state.reports.find((r) => r.id === id);
        if (!report || report.paymentStatus === 'paid') return;

        if (state.funds.total < 5000) {
          alert('Insufficient funds! Please add more government funds.');
          return;
        }

        const newFunds = {
          total: state.funds.total - 5000,
          allocated: Math.max(0, state.funds.allocated - 5000)
        };

        const updatedUsers = state.users.map(u => {
          if (report.assignedTo && u.id === report.assignedTo) {
            return { ...u, earnings: (u.earnings || 0) + 5000 };
          }
          if (report.reportedBy && u.id === report.reportedBy) {
            return { ...u, earnings: (u.earnings || 0) + 100 };
          }
          return u;
        });

        let updatedUser = state.user;
        if (updatedUser) {
          if (report.assignedTo === updatedUser.id) {
            updatedUser = { ...updatedUser, earnings: (updatedUser.earnings || 0) + 5000 };
          } else if (report.reportedBy === updatedUser.id) {
            updatedUser = { ...updatedUser, earnings: (updatedUser.earnings || 0) + 100 };
          }
        }

        const updatedReports = state.reports.map(r =>
          r.id === id ? { ...r, paymentStatus: 'paid' as const } : r
        );

        // Create transaction record for worker payment
        const worker = state.users.find(u => u.id === report.assignedTo);
        const transaction = {
          id: `txn_${Date.now()}`,
          type: 'worker_payment' as const,
          amount: 5000,
          timestamp: Date.now(),
          description: `Payment for road repair at ${report.location}`,
          reference: `PAY_${id}`,
          workerId: report.assignedTo,
          workerName: worker?.name || 'Unknown Worker',
          reportId: id,
          status: 'completed' as const,
          paymentMethod: 'UPI Transfer'
        };

        set({
          funds: newFunds,
          users: updatedUsers,
          user: updatedUser,
          reports: updatedReports,
          transactions: [...state.transactions, transaction]
        });

        // Sync to Firestore
        try {
          await firestoreUpdateReport(id, { paymentStatus: 'paid' });
          await firestoreUpdateFunds(newFunds);

          // Update worker and citizen earnings in Firestore
          if (report.assignedTo) {
            const worker = updatedUsers.find(u => u.id === report.assignedTo);
            if (worker) await firestoreUpdateUser(worker.id, { earnings: worker.earnings });
          }
          if (report.reportedBy) {
            const citizen = updatedUsers.find(u => u.id === report.reportedBy);
            if (citizen) await firestoreUpdateUser(citizen.id, { earnings: citizen.earnings });
          }
        } catch (error) {
          console.error('Failed to sync payment to Firestore:', error);
        }
      },

      allocateFunds: (amount) => set((state) => ({
        funds: { ...state.funds, allocated: state.funds.allocated + amount }
      })),

      addFunds: async (amount) => {
        const state = get();
        const newFunds = { ...state.funds, total: state.funds.total + amount };

        // Create transaction record
        const transaction = {
          id: `txn_${Date.now()}`,
          type: 'fund_addition' as const,
          amount,
          timestamp: Date.now(),
          description: `Government fund addition of ₹${amount.toLocaleString()}`,
          reference: `GOV_${Date.now()}`,
          status: 'completed' as const,
          paymentMethod: 'Razorpay'
        };

        set({
          funds: newFunds,
          transactions: [...state.transactions, transaction]
        });

        try {
          await firestoreUpdateFunds(newFunds);
        } catch (error) {
          console.error('Failed to sync funds to Firestore:', error);
        }
      },

      setCurrentUserLocation: (location) => set({ currentUserLocation: location }),

      updateSettings: (newSettings) => set((state) => ({
        settings: { ...state.settings, ...newSettings }
      })),

      deleteReport: async (id) => {
        set((state) => ({
          reports: state.reports.filter((r) => r.id !== id)
        }));

        try {
          await firestoreDeleteReport(id);
        } catch (error) {
          console.error('Failed to delete report from Firestore:', error);
        }
      },

      updateUser: async (updates) => {
        const state = get();
        if (!state.user) return;

        const updatedUser = { ...state.user, ...updates };
        const updatedUsers = state.users.map(u =>
          u.id === state.user?.id ? updatedUser : u
        );

        set({ user: updatedUser, users: updatedUsers });

        try {
          await firestoreUpdateUser(state.user.id, updates);
        } catch (error) {
          console.error('Failed to update user in Firestore:', error);
        }
      },

      // Admin function: Update any user by ID (for role changes)
      updateUserById: async (userId: string, updates: Partial<User>) => {
        const state = get();
        const updatedUsers = state.users.map(u =>
          u.id === userId ? { ...u, ...updates } : u
        );
        set({ users: updatedUsers });

        try {
          await firestoreUpdateUser(userId, updates);
        } catch (error) {
          console.error('Failed to update user in Firestore:', error);
        }
      },

      // Admin function: Delete a user (worker/citizen)
      deleteUserById: async (userId: string) => {
        const state = get();
        const updatedUsers = state.users.filter(u => u.id !== userId);
        set({ users: updatedUsers });

        try {
          await firestoreDeleteUser(userId);
        } catch (error) {
          console.error('Failed to delete user from Firestore:', error);
        }
      },

      addNotification: async (notification) => {
        const newNotification: Notification = {
          ...notification,
          id: crypto.randomUUID(),
          timestamp: Date.now(),
          read: false,
        };

        set((state) => ({
          notifications: [newNotification, ...state.notifications].slice(0, 50),
        }));

        try {
          await firestoreAddNotification(newNotification);
        } catch (error) {
          console.error('Failed to add notification to Firestore:', error);
        }
      },

      markNotificationRead: async (id) => {
        set((state) => ({
          notifications: state.notifications.map(n =>
            n.id === id ? { ...n, read: true } : n
          ),
        }));

        try {
          await firestoreMarkNotificationRead(id);
        } catch (error) {
          console.error('Failed to mark notification read in Firestore:', error);
        }
      },

      markAllNotificationsRead: () => set((state) => ({
        notifications: state.notifications.map(n => ({ ...n, read: true })),
      })),
    }),
    {
      name: 'road-repair-storage',
      version: 2, // Increment to clear old cached data (v2: database cleanup Feb 2026)
      partialize: (state) => ({
        // Only persist user session and settings - NOT reports or firestoreInitialized
        user: state.user,
        users: state.users,
        settings: state.settings,
        currentUserLocation: state.currentUserLocation,
        // Don't persist: reports, notifications, funds, firestoreInitialized
        // These should always come from Firestore for cross-device sync
      }),
    }
  )
);

// Cleanup function for subscriptions
export const cleanupFirestoreSubscriptions = () => {
  if (unsubscribeReports) {
    unsubscribeReports();
    unsubscribeReports = null;
  }
  if (unsubscribeNotifications) {
    unsubscribeNotifications();
    unsubscribeNotifications = null;
  }
  if (unsubscribeUsers) {
    unsubscribeUsers();
    unsubscribeUsers = null;
  }
};
