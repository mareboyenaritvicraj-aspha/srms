# 🛣️ SRMS — Smart Road Management System

A comprehensive web application for reporting, tracking, and managing road repair and maintenance. Built with React, TypeScript, and Firebase, SRMS connects citizens, field workers, and administrators on a single platform to streamline road infrastructure management.

---

## ✨ Features

### 👤 Citizen Portal
- **Report Road Issues** — Submit complaints with photos, location (auto-detected via GPS or manual map selection), and AI-powered severity analysis
- **Track Complaints** — Real-time status updates on submitted reports
- **Interactive Map** — View reported issues and repair progress on a Leaflet-powered map
- **Live Chat Support** — In-app chat for assistance and queries
- **Multilingual Support** — Full i18n with language selector

### 🔧 Worker Dashboard
- **Task Management** — View assigned repair tasks with priority levels
- **Status Updates** — Update task progress with before/after photos
- **Payment Tracking** — View payment history and earnings
- **Route Optimization** — Map-based navigation to repair sites

### 🏛️ Admin Dashboard
- **Complaint Management** — Review, assign, prioritize, and resolve citizen reports
- **Worker Management** — Assign tasks, track worker performance, manage payments
- **Analytics & Reports** — Visual dashboards with statistics and trends  
- **AI-Powered Analysis** — Gemini AI integration for automated severity assessment and damage classification
- **Notification Center** — Push notifications to citizens and workers
- **Transaction History** — Complete financial audit trail

### 🔐 Authentication
- **Role-Based Access** — Separate login flows for citizens, workers, and admins
- **Firebase Auth** — Secure email/password and phone authentication
- **Password Recovery** — Self-service forgot password flow

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 19, TypeScript, Vite |
| **Styling** | Tailwind CSS 4, Framer Motion |
| **State** | Zustand |
| **Routing** | React Router v7 |
| **Backend** | Firebase (Firestore, Auth, Storage, Hosting) |
| **Maps** | Leaflet + React-Leaflet |
| **AI** | Google Gemini API |
| **Icons** | Lucide React |

---

## 📁 Project Structure

```
src/
├── components/          # Reusable UI components
│   ├── Layout.tsx          # App shell with sidebar and navigation
│   ├── MapComponent.tsx    # Leaflet map integration
│   ├── ReportForm.tsx      # Issue reporting form with image upload
│   ├── LiveChat.tsx        # Real-time chat component
│   ├── NotificationCenter.tsx  # Push notification management
│   └── LanguageSelector.tsx    # i18n language switcher
├── pages/               # Route-level page components
│   ├── Landing.tsx         # Public landing page
│   ├── Login.tsx           # Main login page
│   ├── CitizenLogin.tsx    # Citizen-specific authentication
│   ├── WorkerLogin.tsx     # Worker-specific authentication
│   ├── AdminLogin.tsx      # Admin authentication
│   ├── Signup.tsx          # User registration
│   ├── ForgotPassword.tsx  # Password recovery
│   ├── CitizenHome.tsx     # Citizen dashboard
│   ├── AdminDashboard.tsx  # Admin control panel
│   ├── WorkerDashboard.tsx # Worker task management
│   ├── WorkerPayments.tsx  # Worker payment tracking
│   ├── Profile.tsx         # User profile management
│   ├── Settings.tsx        # App settings
│   ├── Support.tsx         # Help & support
│   ├── Safety.tsx          # Safety guidelines
│   ├── Guidelines.tsx      # Usage guidelines
│   └── TransactionHistory.tsx  # Payment history
├── lib/                 # Services and utilities
│   ├── firebase.ts         # Firebase initialization
│   ├── firebaseConfig.ts   # Firebase project configuration
│   ├── firestoreService.ts # Firestore CRUD operations
│   ├── geminiService.ts    # Gemini AI integration
│   ├── paymentService.ts   # Payment processing
│   ├── locationUtils.ts    # Geolocation helpers
│   ├── translations.ts     # i18n translation strings
│   ├── LanguageContext.tsx  # Language context provider
│   ├── adminConfig.ts      # Admin configuration
│   └── utils.ts            # General utilities
├── stores/              # State management
│   └── useStore.ts         # Zustand store
├── hooks/               # Custom React hooks
│   └── useTheme.ts         # Theme management hook
├── assets/              # Static assets
├── App.tsx              # Root component with routing
├── App.css              # Global app styles
├── main.tsx             # Application entry point
└── index.css            # Base styles and Tailwind imports
```

---

## 🚀 Getting Started

### Prerequisites
- **Node.js** >= 18.x
- **npm** >= 9.x
- A Firebase project with Firestore, Auth, and Storage enabled

### Installation

```bash
# Clone the repository
git clone https://github.com/<your-username>/srms.git
cd srms

# Install dependencies
npm install

# Create environment file
cp .env.example .env.local
# Edit .env.local with your Firebase and Gemini API credentials

# Start development server
npm run dev
```

### Environment Variables

Create a `.env.local` file with:

```env
VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id
VITE_GEMINI_API_KEY=your_gemini_api_key
```

### Build for Production

```bash
npm run build
npm run preview
```

---

## 📄 License

This project is proprietary. All rights reserved.
