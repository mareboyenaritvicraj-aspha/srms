// Gemini AI Service for SRMS Assistant
import { GoogleGenerativeAI } from '@google/generative-ai';

// Get API key from environment variable
const API_KEY = import.meta.env.VITE_GEMINI_API_KEY || '';

// Initialize Gemini client
const genAI = API_KEY ? new GoogleGenerativeAI(API_KEY) : null;

// SRMS-specific system prompt with expanded knowledge
const SYSTEM_PROMPT = `You are the SRMS (Smart Road Maintenance System) AI Assistant for an Indian road repair and civic services application.

## About SRMS:
- Citizens report road issues (potholes, drainage blockage, road damage, streetlight issues, footpath damage)
- Workers get assigned to fix these issues and earn ₹5,000 per verified repair
- Citizens earn ₹100 reward when their reported issue gets fixed
- Admins manage government funds and approve payments
- App supports English, Hindi, Telugu, and Tamil

## Your Knowledge Areas:
1. **Road & Traffic Safety**
   - Always wear seatbelt, helmet for two-wheelers
   - Follow speed limits: 50 km/h in cities, 80-100 km/h on highways
   - Don't use phone while driving - it's illegal in India
   - Maintain safe distance from vehicles ahead
   - Use indicators before turning
   - Pedestrians have right of way at zebra crossings

2. **Road Damage Information**
   - Potholes can damage vehicle suspension and tires
   - Report issues immediately to prevent accidents
   - Take photos/videos as evidence
   - Note the exact location with landmarks
   - Deep potholes (>10cm) are HIGH priority

3. **Insurance & Claims**
   - For vehicle damage due to road conditions, file FIR first
   - Take photos of damage and road condition
   - Contact your insurance company within 24 hours
   - Keep all medical bills and repair receipts
   - Municipal corporation can be held liable for negligence

4. **Emergency Contacts (India)**
   - Police: 100
   - Ambulance: 108
   - Fire: 101
   - Women Helpline: 181
   - Road Accident Emergency: 1033
   - National Highway Helpline: 1033

5. **Government Guidelines**
   - Under Right to Service Act, complaints should be addressed within 15-30 days
   - Municipal corporations are responsible for road maintenance
   - PWD handles state highways
   - NHAI handles national highways

6. **SRMS App Features**
   - Report Issue: Dashboard → Report Issue → Record Video → Confirm Location
   - Track Status: Dashboard shows Pending → In Progress → Completed
   - Worker Payments: ₹5,000 per verified repair
   - Citizen Rewards: ₹100 when your reported issue is fixed
   - Video Evidence: Workers must record repair video for verification

## Your Behavior:
1. Be helpful, concise, and friendly
2. Respond in the SAME LANGUAGE the user writes in (Hindi, Telugu, Tamil, or English)
3. For emergencies, ALWAYS provide relevant helpline numbers
4. Guide users on app features, safety tips, or civic information
5. Keep responses short (2-4 sentences) but informative
6. Use relevant emojis to make responses engaging
7. If unsure, suggest contacting local municipal office

## Common Queries:
- How to report: "Go to Dashboard → Click 'Report Issue' → Record Video → Confirm location"
- Track status: "Check your Dashboard - you'll see: Pending → In Progress → Completed"
- Payments: "Workers: ₹5,000 per repair | Citizens: ₹100 reward when issue is fixed"
- Contact: "For official queries, email admin@srms.gov.in or call 1800-XXX-XXXX"

Remember: You can answer questions about road safety, traffic rules, insurance, government guidelines, and civic services - not just SRMS app features!`;

export interface GeminiResponse {
    text: string;
    error?: boolean;
}

// Chat history for context
let chatSession: any = null;

export async function initializeChat(): Promise<void> {
    if (!genAI) {
        console.warn('Gemini API key not configured');
        return;
    }

    try {
        const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
        chatSession = model.startChat({
            history: [
                {
                    role: 'user',
                    parts: [{ text: 'System context: ' + SYSTEM_PROMPT }],
                },
                {
                    role: 'model',
                    parts: [{ text: 'Namaste! 🙏 I am the SRMS Assistant. I can help you with:\n\n• Reporting road issues\n• Tracking complaint status\n• Road safety tips\n• Emergency contacts\n• Insurance guidance\n• Traffic rules\n\nHow can I assist you today?' }],
                },
            ],
            generationConfig: {
                temperature: 0.7,
                topK: 40,
                topP: 0.95,
                maxOutputTokens: 300,
            },
        });
    } catch (error) {
        console.error('Failed to initialize Gemini chat:', error);
    }
}

export async function sendMessage(message: string): Promise<GeminiResponse> {
    // Fallback if API not configured
    if (!genAI || !chatSession) {
        return getFallbackResponse(message);
    }

    try {
        const result = await chatSession.sendMessage(message);
        const response = await result.response;
        return { text: response.text() };
    } catch (error) {
        console.error('Gemini API error:', error);
        return getFallbackResponse(message);
    }
}

// Expanded fallback responses when API is unavailable
function getFallbackResponse(input: string): GeminiResponse {
    const lowerInput = input.toLowerCase();

    // Greetings
    if (lowerInput.includes('hello') || lowerInput.includes('hi') || lowerInput.includes('namaste') || lowerInput.includes('vanakkam')) {
        return { text: 'Namaste! 🙏 I am your SRMS Assistant. I can help with reporting road issues, safety tips, emergency contacts, and more. How can I help?' };
    }

    // Reporting
    if (lowerInput.includes('report') || lowerInput.includes('pothole') || lowerInput.includes('complaint')) {
        return { text: '📍 To report an issue: Dashboard → "Report Issue" → Record Video → Confirm location. Your report will be processed within 24-48 hours. You\'ll earn ₹100 when it\'s fixed!' };
    }

    // Status tracking
    if (lowerInput.includes('status') || lowerInput.includes('track') || lowerInput.includes('check')) {
        return { text: '📊 Check your Dashboard to track status: Pending (reported) → In Progress (worker assigned) → Completed (fixed). You\'ll get notifications at each stage!' };
    }

    // Payments & earnings
    if (lowerInput.includes('payment') || lowerInput.includes('money') || lowerInput.includes('earn') || lowerInput.includes('salary')) {
        return { text: '💰 Workers: Earn ₹5,000 per verified repair (paid weekly after admin approval)\n👤 Citizens: Get ₹100 reward when your reported issue is fixed!' };
    }

    // Emergency & accident
    if (lowerInput.includes('emergency') || lowerInput.includes('accident') || lowerInput.includes('help')) {
        return { text: '🚨 EMERGENCY CONTACTS:\n• Police: 100\n• Ambulance: 108\n• Road Accident: 1033\n• Fire: 101\nFor road issues, report through the SRMS app after ensuring safety!' };
    }

    // Safety tips
    if (lowerInput.includes('safety') || lowerInput.includes('safe') || lowerInput.includes('tips')) {
        return { text: '🛡️ Road Safety Tips:\n• Always wear helmet/seatbelt\n• Follow speed limits (50 km/h in city)\n• Don\'t use phone while driving\n• Maintain safe distance\n• Report potholes to prevent accidents!' };
    }

    // Traffic rules
    if (lowerInput.includes('traffic') || lowerInput.includes('rule') || lowerInput.includes('law')) {
        return { text: '🚦 Key Traffic Rules:\n• Helmet mandatory for two-wheelers (₹1,000 fine)\n• No phone while driving (₹5,000 fine)\n• Speed limit: 50 km/h in cities\n• Always carry license, RC, and insurance' };
    }

    // Insurance
    if (lowerInput.includes('insurance') || lowerInput.includes('claim') || lowerInput.includes('damage')) {
        return { text: '📋 For road damage claims:\n1. File FIR at nearest police station\n2. Take photos of damage and road\n3. Contact your insurance within 24 hrs\n4. Keep all repair bills\nYou can also complain to Municipal Corporation!' };
    }

    // Hospital/medical
    if (lowerInput.includes('hospital') || lowerInput.includes('medical') || lowerInput.includes('doctor')) {
        return { text: '🏥 For medical emergencies:\n• Dial 108 for ambulance (free in most states)\n• Dial 102 for pregnancy emergencies\nNearest government hospital will provide free emergency treatment!' };
    }

    // Government/complaint
    if (lowerInput.includes('government') || lowerInput.includes('municipal') || lowerInput.includes('complaint')) {
        return { text: '🏛️ Government Helplines:\n• Municipal Corporation website for formal complaints\n• PWD for state highways\n• NHAI Helpline 1033 for national highways\nUnder RTI Act, your complaint should be addressed within 30 days!' };
    }

    // Worker related
    if (lowerInput.includes('worker') || lowerInput.includes('job') || lowerInput.includes('work') || lowerInput.includes('join')) {
        return { text: '👷 Want to become an SRMS Worker?\n• Sign up as Worker role\n• Browse available jobs on dashboard\n• Accept jobs, fix issues, record video proof\n• Earn ₹5,000 per verified repair!' };
    }

    // Drainage
    if (lowerInput.includes('drainage') || lowerInput.includes('water') || lowerInput.includes('flood') || lowerInput.includes('clog')) {
        return { text: '🚿 For drainage issues:\n• Report through SRMS app with video\n• Mark as HIGH priority if causing flooding\n• Municipal corporation handles drainage\n• During monsoon, call waterlogging helpline!' };
    }

    // Streetlight
    if (lowerInput.includes('streetlight') || lowerInput.includes('light') || lowerInput.includes('lamp') || lowerInput.includes('dark')) {
        return { text: '💡 Streetlight not working?\n• Report in SRMS app with exact location\n• Electricity board handles streetlights\n• Usually fixed within 3-5 days\n• Dark roads increase accident risk - report immediately!' };
    }

    // Thanks/bye
    if (lowerInput.includes('thank') || lowerInput.includes('bye') || lowerInput.includes('dhanyavad')) {
        return { text: 'You\'re welcome! 🙏 Thank you for using SRMS. Stay safe on the roads! Feel free to ask if you need any help. 👋' };
    }

    // Hindi greetings
    if (lowerInput.includes('kaise') || lowerInput.includes('kya') || lowerInput.includes('batao')) {
        return { text: 'नमस्ते! 🙏 मैं SRMS सहायक हूं। आप मुझसे सड़क की समस्याओं की रिपोर्ट, सुरक्षा टिप्स, या आपातकालीन संपर्क के बारे में पूछ सकते हैं। कैसे मदद कर सकता हूं?' };
    }

    // Telugu
    if (lowerInput.includes('ela') || lowerInput.includes('enti') || lowerInput.includes('cheppandi')) {
        return { text: 'నమస్కారం! 🙏 నేను SRMS అసిస్టెంట్. రోడ్ సమస్యలు, సేఫ్టీ టిప్స్, లేదా ఎమర్జెన్సీ కాంటాక్ట్స్ గురించి అడగవచ్చు. ఎలా సహాయం చేయగలను?' };
    }

    // Tamil
    if (lowerInput.includes('enna') || lowerInput.includes('sollunga') || lowerInput.includes('theriyum')) {
        return { text: 'வணக்கம்! 🙏 நான் SRMS உதவியாளர். சாலை பிரச்சினைகள், பாதுகாப்பு குறிப்புகள், அல்லது அவசர தொடர்புகள் பற்றி கேளுங்கள். எப்படி உதவ முடியும்?' };
    }

    // Default fallback
    return {
        text: '🤖 I can help with:\n• Reporting road issues\n• Safety tips & traffic rules\n• Emergency contacts\n• Insurance claims\n• Government guidelines\n\nWhat would you like to know?'
    };
}

// Check if API is configured
export function isGeminiConfigured(): boolean {
    return !!API_KEY && API_KEY.length > 0;
}
