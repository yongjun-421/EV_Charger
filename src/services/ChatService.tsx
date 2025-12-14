import io from 'socket.io-client';

// NOTE: in production, move this to an environment variable
const YOUR_IP = '192.168.1.35'; 
const SOCKET_URL = `http://${YOUR_IP}:3001`;

class ChatService {
    socket = null;

    connect() {
        this.socket = io(SOCKET_URL, {
            transports: ['websocket'],
            autoConnect: false
        });
        return this.socket;
    }

    disconnect() {
        if (this.socket) {
            this.socket.disconnect();
            this.socket = null;
        }
    }

    connectSocket() {
        if (this.socket && !this.socket.connected) {
            this.socket.connect();
        }
    }

    // --- Emitters ---

    initiateChat(memberId, memberName, sessionId) {
        this.socket.emit('member:initiate-chat', {
            memberId: parseInt(memberId),
            memberName: memberName,
            sessionId: sessionId ? parseInt(sessionId) : undefined
        });
    }

    sendMessage(sessionId, message, senderId, senderName) {
        this.socket.emit('message:send', {
            sessionId: parseInt(sessionId),
            message: message,
            senderType: 'member',
            senderId: parseInt(senderId),
            senderName: senderName
        });
    }

    sendTypingStart(sessionId, userName) {
        this.socket.emit('typing:start', {
            sessionId: parseInt(sessionId),
            userType: 'member',
            userName: userName
        });
    }

    sendTypingStop(sessionId) {
        this.socket.emit('typing:stop', { sessionId: parseInt(sessionId) });
    }

    // --- Listeners Wrapper ---
    on(event, callback) {
        if (this.socket) {
            this.socket.on(event, callback);
        }
    }

    off(event) {
        if (this.socket) {
            this.socket.off(event);
        }
    }
}

export default new ChatService();