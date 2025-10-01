// Admin Configuration
// Fixed admin credentials for the SRMS system
// Only this single admin account can access the admin dashboard

export const ADMIN_CONFIG = {
    email: 'admin@srms.gov.in',
    password: 'diwakarritvic_2026',  // Fixed admin password
    id: 'admin-main-001',
    name: 'SRMS Administrator',
    role: 'admin' as const
};

// Function to validate admin login
export const validateAdminLogin = (email: string, password: string): boolean => {
    return email.toLowerCase() === ADMIN_CONFIG.email.toLowerCase()
        && password === ADMIN_CONFIG.password;
};

// Check if email is the admin email
export const isAdminEmail = (email: string): boolean => {
    return email.toLowerCase() === ADMIN_CONFIG.email.toLowerCase();
};
