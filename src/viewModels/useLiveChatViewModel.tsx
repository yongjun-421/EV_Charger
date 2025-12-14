import { useState, useEffect, useRef, useCallback } from 'react';
import { Alert } from 'react-native';
import { useAuth } from '~/context/AuthContext';
import ChatService from '../services/ChatService';

export const useLiveChatViewModel = () => {
    const { user } = useAuth();
    
    // State
    const [step, setStep] = useState('setup');
    const [status, setStatus] = useState('Disconnected');
    const [loading, setLoading] = useState(false);
    const [messages, setMessages] = useState([]);
    const [inputText, setInputText] = useState('');
    const [isAdminTyping, setIsAdminTyping] = useState(false);
    
    // Chat Session Data
    const [sessionData, setSessionData] = useState({
        name: user?.name || 'Test Member', // Fallback if user.name is empty
        memberId: user?.id,
        sessionId: ''
    });

    const typingTimeoutRef = useRef(null);

    // Helper to add messages
    const addMessage = useCallback((text, sender, type = 'text') => {
        setMessages(prev => [...prev, {
            id: Date.now().toString() + Math.random().toString(),
            text,
            sender,
            type,
            time: new Date()
        }]);
    }, []);

    // Helper for system messages
    const addSystemMessage = useCallback((text) => {
        addMessage(text, 'system', 'system');
    }, [addMessage]);

    // --- Socket Setup ---
    useEffect(() => {
        const socket = ChatService.connect();

        ChatService.on('connect', () => {
            console.log('Connected to socket server');
            setStatus('Connected 🟢');
        });

        ChatService.on('disconnect', () => {
            console.log('Disconnected');
            setStatus('Disconnected 🔴');
        });

        ChatService.on('connect_error', (err) => {
            console.log('Connection Error:', err);
            setStatus('Error ⚠️');
        });

        ChatService.on('member:chat-initiated', (data) => {
            setLoading(false);
            if (data.success) {
                if (data.sessionId) {
                    setSessionData(prev => ({ ...prev, sessionId: data.sessionId.toString() }));
                }
                addSystemMessage(`Chat started! Session ID: ${data.sessionId}.`);
                setStep('chat');
            } else {
                Alert.alert('Error', 'Failed to start chat: ' + (data.error || 'Unknown error'));
            }
        });

        ChatService.on('message:receive', (data) => {
            addMessage(data.message, data.senderType);
        });

        ChatService.on('session:status-changed', (data) => {
            addSystemMessage(`Chat status changed to: ${data.status}`);
        });

        ChatService.on('typing:user-typing', (d) => {
            if (d.userType === 'admin') setIsAdminTyping(true);
        });

        ChatService.on('typing:user-stopped', () => setIsAdminTyping(false));

        // Cleanup
        return () => {
            ChatService.disconnect();
        };
    }, [addMessage, addSystemMessage]);

    // --- Actions ---

    const startChat = () => {
        setLoading(true);
        ChatService.connectSocket();

        // Small delay to ensure connection before emitting
        setTimeout(() => {
            ChatService.initiateChat(
                sessionData.memberId, 
                sessionData.name, 
                sessionData.sessionId
            );
        }, 500);
    };

    const sendMessage = () => {
        if (!inputText.trim()) return;
        const msg = inputText.trim();

        ChatService.sendMessage(
            sessionData.sessionId,
            msg,
            sessionData.memberId,
            sessionData.name
        );

        ChatService.sendTypingStop(sessionData.sessionId);
        setInputText('');
    };

    const handleTyping = (text) => {
        setInputText(text);

        if (sessionData.sessionId) {
            ChatService.sendTypingStart(sessionData.sessionId, sessionData.name);

            if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
            typingTimeoutRef.current = setTimeout(() => {
                ChatService.sendTypingStop(sessionData.sessionId);
            }, 2000);
        }
    };

    return {
        state: {
            step,
            status,
            loading,
            messages,
            inputText,
            isAdminTyping
        },
        actions: {
            startChat,
            sendMessage,
            handleTyping
        }
    };
};