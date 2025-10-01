import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, Send, Bot, User, Minimize2, Mic, Volume2, RotateCcw } from 'lucide-react';
import { useLanguage } from '../lib/LanguageContext';
import { sendMessage, initializeChat } from '../lib/geminiService';

interface Message {
    id: string;
    text: string;
    sender: 'user' | 'bot';
    timestamp: Date;
    actionButtons?: { label: string; action: string }[];
}

export function LiveChat() {
    const { t, language } = useLanguage();
    const navigate = useNavigate();
    const [isOpen, setIsOpen] = useState(false);
    const [isMinimized, setIsMinimized] = useState(false);
    const [messages, setMessages] = useState<Message[]>([]);

    // Initialize chat with welcome message when opened
    useEffect(() => {
        if (isOpen && messages.length === 0) {
            // Initialize Gemini chat session
            initializeChat();
            setMessages([
                {
                    id: '1',
                    text: t('chat.welcome'),
                    sender: 'bot',
                    timestamp: new Date()
                }
            ]);
        }
    }, [isOpen, t, messages.length]);

    // Update welcome message when language changes
    useEffect(() => {
        setMessages(prev => {
            if (prev.length === 1 && prev[0].id === '1') {
                return [{
                    ...prev[0],
                    text: t('chat.welcome')
                }];
            }
            return prev;
        });
    }, [language, t]);

    const [inputValue, setInputValue] = useState('');
    const [isTyping, setIsTyping] = useState(false);
    const [isListening, setIsListening] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages, isTyping]);


    const handleSend = async (text: string = inputValue) => {
        if (!text.trim()) return;

        const userMessage: Message = {
            id: crypto.randomUUID(),
            text: text,
            sender: 'user',
            timestamp: new Date()
        };

        setMessages(prev => [...prev, userMessage]);
        setInputValue('');
        setIsTyping(true);

        try {
            // Use Gemini AI for response
            const response = await sendMessage(text);

            // Add action buttons for common queries
            let actionButtons = undefined;
            const lowerText = text.toLowerCase();
            if (lowerText.includes('report') || lowerText.includes('pothole') || lowerText.includes('issue')) {
                actionButtons = [{ label: t('chat.role.citizen'), action: '/citizen' }];
            }

            const botMessage: Message = {
                id: crypto.randomUUID(),
                text: response.text,
                sender: 'bot',
                timestamp: new Date(),
                actionButtons
            };
            setMessages(prev => [...prev, botMessage]);
        } catch (error) {
            // Fallback response on error
            const botMessage: Message = {
                id: crypto.randomUUID(),
                text: t('chat.fallback'),
                sender: 'bot',
                timestamp: new Date()
            };
            setMessages(prev => [...prev, botMessage]);
        } finally {
            setIsTyping(false);
        }
    };

    const handleVoiceInput = () => {
        if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
            alert('Voice input is not supported in this browser.');
            return;
        }

        const SpeechRecognition = (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition;
        const recognition = new SpeechRecognition();

        recognition.onstart = () => setIsListening(true);
        recognition.onend = () => setIsListening(false);
        recognition.onresult = (event: any) => {
            const transcript = event.results[0][0].transcript;
            setInputValue(transcript);
            handleSend(transcript);
        };

        recognition.start();
    };

    const handleKeyPress = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    if (!isOpen) {
        return (
            <button
                onClick={() => setIsOpen(true)}
                className="fixed bottom-6 right-6 bg-gradient-to-r from-teal-600 to-blue-600 text-white p-4 rounded-full shadow-xl hover:shadow-2xl hover:scale-110 transition-all z-50 group border border-white/20"
                title="AI Assistant"
            >
                <Bot size={28} className="animate-bounce" />
                <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full animate-pulse border-2 border-white"></span>
            </button>
        );
    }

    return (
        <div className={`fixed bottom-6 right-6 z-50 transition-all duration-300 ${isMinimized ? 'w-72' : 'w-[400px]'}`}>
            <div className={`bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden flex flex-col ${isMinimized ? 'h-16' : 'h-[600px]'}`}>
                {/* Header */}
                <div className="bg-gradient-to-r from-teal-600 to-blue-600 text-white p-4 flex items-center justify-between shadow-md">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center backdrop-blur-sm">
                            <Bot size={24} />
                        </div>
                        <div>
                            <p className="font-bold text-lg">SRMS Assistant</p>
                            <p className="text-xs text-blue-100 flex items-center gap-1">
                                <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></span>
                                {t('chat.online')}
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        <button onClick={() => setMessages([])} className="p-1.5 hover:bg-white/20 rounded-lg transition-colors" title="Clear Chat">
                            <RotateCcw size={16} />
                        </button>
                        <button onClick={() => setIsMinimized(!isMinimized)} className="p-1.5 hover:bg-white/20 rounded-lg transition-colors">
                            <Minimize2 size={18} />
                        </button>
                        <button onClick={() => setIsOpen(false)} className="p-1.5 hover:bg-white/20 rounded-lg transition-colors">
                            <X size={18} />
                        </button>
                    </div>
                </div>

                {!isMinimized && (
                    <>
                        {/* Messages Area */}
                        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50 scrollbar-thin scrollbar-thumb-gray-200">
                            {messages.map((message) => (
                                <div
                                    key={message.id}
                                    className={`flex items-end gap-2 ${message.sender === 'user' ? 'flex-row-reverse' : ''}`}
                                >
                                    <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 shadow-sm ${message.sender === 'user'
                                        ? 'bg-blue-100 text-blue-600'
                                        : 'bg-teal-100 text-teal-600'
                                        }`}>
                                        {message.sender === 'user' ? <User size={16} /> : <Bot size={16} />}
                                    </div>
                                    <div className="flex flex-col gap-1 max-w-[80%]">
                                        <div className={`p-3.5 rounded-2xl text-sm leading-relaxed shadow-sm ${message.sender === 'user'
                                            ? 'bg-blue-600 text-white rounded-br-sm'
                                            : 'bg-white text-gray-800 rounded-bl-sm border border-gray-100'
                                            }`}>
                                            {message.text.split('\n').map((line, i) => (
                                                <p key={i} className={i > 0 ? 'mt-1' : ''}>{line}</p>
                                            ))}

                                            {message.actionButtons && (
                                                <div className="mt-3 flex flex-wrap gap-2">
                                                    {message.actionButtons.map((btn, idx) => (
                                                        <button
                                                            key={idx}
                                                            className="text-xs bg-teal-50 text-teal-700 px-3 py-1.5 rounded-full border border-teal-100 hover:bg-teal-100 transition-colors font-medium inline-block cursor-pointer"
                                                            onClick={() => {
                                                                if (btn.action.startsWith('/')) {
                                                                    navigate(btn.action);
                                                                    setIsOpen(false);
                                                                } else {
                                                                    window.open(btn.action, '_blank');
                                                                }
                                                            }}
                                                        >
                                                            {btn.label}
                                                        </button>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                        <div className={`text-[10px] text-gray-400 px-1 ${message.sender === 'user' ? 'text-right' : 'text-left'}`}>
                                            {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                        </div>
                                    </div>
                                </div>
                            ))}

                            {isTyping && (
                                <div className="flex items-end gap-2">
                                    <div className="w-8 h-8 rounded-full bg-teal-100 text-teal-600 flex items-center justify-center">
                                        <Bot size={16} />
                                    </div>
                                    <div className="bg-white p-4 rounded-2xl rounded-bl-sm shadow-sm border border-gray-100">
                                        <div className="flex gap-1.5">
                                            <span className="w-2 h-2 bg-teal-400 rounded-full animate-bounce [animation-delay:0ms]"></span>
                                            <span className="w-2 h-2 bg-teal-400 rounded-full animate-bounce [animation-delay:150ms]"></span>
                                            <span className="w-2 h-2 bg-teal-400 rounded-full animate-bounce [animation-delay:300ms]"></span>
                                        </div>
                                    </div>
                                </div>
                            )}
                            <div ref={messagesEndRef} />
                        </div>

                        {/* Input Area */}
                        <div className="p-4 bg-white border-t border-gray-100">
                            <div className="flex items-center gap-2">
                                <button
                                    onClick={handleVoiceInput}
                                    className={`p-2.5 rounded-full transition-all ${isListening ? 'bg-red-100 text-red-600 animate-pulse' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}
                                    title="Voice Input"
                                >
                                    {isListening ? <Volume2 size={20} /> : <Mic size={20} />}
                                </button>
                                <input
                                    type="text"
                                    value={inputValue}
                                    onChange={(e) => setInputValue(e.target.value)}
                                    onKeyPress={handleKeyPress}
                                    placeholder={isListening ? t('chat.listening') : t('chat.inputPlaceholder')}
                                    className="flex-1 px-4 py-2.5 bg-gray-100 rounded-full text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all shadow-inner"
                                />
                                <button
                                    onClick={() => handleSend()}
                                    disabled={!inputValue.trim()}
                                    className="p-2.5 bg-blue-600 text-white rounded-full hover:bg-blue-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-md hover:shadow-lg disabled:shadow-none"
                                >
                                    <Send size={20} />
                                    <span className="sr-only">Send</span>
                                </button>
                            </div>
                            <div className="text-center mt-2">
                                <p className="text-[10px] text-gray-400">{t('chat.poweredBy')}</p>
                            </div>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
