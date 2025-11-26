import Echo from 'laravel-echo';
import io from 'socket.io-client';

// 1. CHANGE THIS to your PC's IP found in Step 1
const YOUR_IP = '192.168.1.35'; 

// 2. Point to your Socket Server Port (Usually 6001)
const SOCKET_SERVER = `http://${YOUR_IP}:3001`;

const echo = new Echo({
    broadcaster: 'socket.io',
    client: io,
    host: SOCKET_SERVER,
    
    // CRITICAL: Force Websockets. HTTP polling fails often on Android/iOS
    transports: ['websocket'], 
    
    // Optional: Only needed if using Private Channels (auth)
    // authEndpoint: `http://${YOUR_IP}:8000/api/broadcasting/auth`,
});

export default echo;