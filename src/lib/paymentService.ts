// Razorpay Payment Service
// Test mode - simulates payments without real API calls

export interface PaymentConfig {
    keyId: string;
    keySecret: string;
    testMode: boolean;
}

// Default test mode configuration
export const RAZORPAY_CONFIG: PaymentConfig = {
    keyId: 'rzp_test_demo', // Replace with real key for production
    keySecret: '', // Replace with real secret for production
    testMode: true, // Set to false when using real keys
};

export interface PaymentOrder {
    id: string;
    amount: number; // in paise (100 paise = ₹1)
    currency: string;
    receipt: string;
    status: 'created' | 'paid' | 'failed';
}

export interface PayoutRequest {
    workerId: string;
    workerName: string;
    amount: number;
    upiId: string;
    reportId: string;
}

export interface PayoutResult {
    success: boolean;
    transactionId: string;
    message: string;
}

// Simulate creating a payment order
export const createPaymentOrder = async (amount: number): Promise<PaymentOrder> => {
    // In test mode, simulate order creation
    if (RAZORPAY_CONFIG.testMode) {
        await new Promise(resolve => setTimeout(resolve, 500)); // Simulate API delay
        return {
            id: `order_test_${Date.now()}`,
            amount: amount * 100, // Convert to paise
            currency: 'INR',
            receipt: `rcpt_${Date.now()}`,
            status: 'created'
        };
    }

    // TODO: Real Razorpay API call
    // const response = await fetch('/api/create-order', { ... });
    throw new Error('Real payment not configured. Please add Razorpay API keys.');
};

// Simulate opening Razorpay payment popup
export const openPaymentPopup = (
    order: PaymentOrder,
    onSuccess: (paymentId: string) => void,
    onFailure: (error: string) => void
): void => {
    if (RAZORPAY_CONFIG.testMode) {
        // Simulate payment popup with confirm dialog
        const confirmed = window.confirm(
            `💳 TEST PAYMENT\n\n` +
            `Amount: ₹${order.amount / 100}\n` +
            `Order ID: ${order.id}\n\n` +
            `Click OK to simulate successful payment\n` +
            `Click Cancel to simulate failed payment`
        );

        setTimeout(() => {
            if (confirmed) {
                onSuccess(`pay_test_${Date.now()}`);
            } else {
                onFailure('Payment cancelled by user');
            }
        }, 500);
        return;
    }

    // TODO: Real Razorpay checkout
    // const razorpay = new Razorpay({ key: RAZORPAY_CONFIG.keyId, ... });
    // razorpay.open();
};

// Simulate worker payout via UPI
export const processWorkerPayout = async (payout: PayoutRequest): Promise<PayoutResult> => {
    if (RAZORPAY_CONFIG.testMode) {
        await new Promise(resolve => setTimeout(resolve, 1000)); // Simulate API delay

        // Validate UPI ID format
        if (!payout.upiId.includes('@')) {
            return {
                success: false,
                transactionId: '',
                message: 'Invalid UPI ID format. Example: name@upi'
            };
        }

        return {
            success: true,
            transactionId: `pout_test_${Date.now()}`,
            message: `₹${payout.amount} transferred to ${payout.upiId}`
        };
    }

    // TODO: Real Razorpay Payouts API
    // const response = await fetch('/api/payout', { ... });
    throw new Error('Real payout not configured. Please enable Razorpay X.');
};

// Format currency for display
export const formatCurrency = (amount: number): string => {
    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
    }).format(amount);
};
