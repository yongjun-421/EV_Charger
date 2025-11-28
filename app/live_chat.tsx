// import React, { useState } from 'react';
// import { View, KeyboardAvoidingView, Platform, ActivityIndicator, StyleSheet } from 'react-native';
// import { WebView } from 'react-native-webview';

// const Live_Chat = () => {
//   const [isLoading, setIsLoading] = useState(true);
//   const KEYBOARD_VERTICAL_OFFSET = 90;
//   const injectedJavaScript = `
//     window.Tawk_API = window.Tawk_API || {};
//     window.Tawk_API.onLoad = function() {
//       window.Tawk_API.setAttributes({
//         'name': 'jane',
//         'email': 'doe@gmail.com'
//       }, function(error) {
//         // You can handle errors here if needed
//         if (error) {
//           console.error('Error setting tawk.to attributes:', error);
//         }
//       });
//     };
//   `;
//   return (
//     <KeyboardAvoidingView
//       behavior={Platform.OS === "ios" ? "padding" : "height"}
//       keyboardVerticalOffset={KEYBOARD_VERTICAL_OFFSET}
//       style={{ flex: 1 }}
//     >
//       <View style={styles.container}>
//         <WebView
//           source={{ uri: 'https://tawk.to/chat/68861868670c54192a8b395a/1j15sum3h' }}
//           automaticallyAdjustContentInsets={false}
//           onLoadStart={() => setIsLoading(true)}
//           onLoadEnd={() => setIsLoading(false)}
//           injectedJavaScript={injectedJavaScript}
//           javaScriptEnabled={true} 
//         />
//         {isLoading && (
//           <ActivityIndicator
//             style={styles.loading}
//             size="large"
//             color="#0000ff"
//           />
//         )}
//       </View>
//     </KeyboardAvoidingView>
//   );
// }

// const styles = StyleSheet.create({
//   container: {
//     flex: 1,
//   },
//   loading: {
//     position: 'absolute',
//     left: 0,
//     right: 0,
//     top: 0,
//     bottom: 0,
//     alignItems: 'center',
//     justifyContent: 'center',
//   },
// });

// export default Live_Chat;

import React, { useState, useEffect, useRef } from 'react';
import { 
  View, Text, TextInput, TouchableOpacity, FlatList, 
  KeyboardAvoidingView, Platform, SafeAreaView, ActivityIndicator, Alert 
} from 'react-native';
import io from 'socket.io-client';
import { StatusBar } from 'expo-status-bar';

// ⚠️ CHANGE THIS TO YOUR COMPUTER'S LOCAL NETWORK IP
const YOUR_IP = '192.168.1.35'; 
const SOCKET_URL = `http://${YOUR_IP}:3001`; 

export default function Live_Chat() {
  const [step, setStep] = useState('setup'); // 'setup' | 'chat'
  const [socket, setSocket] = useState(null);
  const [loading, setLoading] = useState(false);
  const [creatingSession, setCreatingSession] = useState(false);
  const [status, setStatus] = useState('Disconnected');
  
  // Data
  const [formData, setFormData] = useState({ name: 'Test Member', memberId: '1', sessionId: '' });
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [isAdminTyping, setIsAdminTyping] = useState(false);
  
  const typingTimeoutRef = useRef(null);

  // --- SOCKET INITIALIZATION ---
  useEffect(() => {
    const newSocket = io(SOCKET_URL, {
      transports: ['websocket'],
      autoConnect: false
    });

    // Connection Events
    newSocket.on('connect', () => {
      console.log('Connected to socket server');
      setStatus('Connected 🟢');
    });

    newSocket.on('disconnect', () => {
      console.log('Disconnected');
      setStatus('Disconnected 🔴');
    });
    
    newSocket.on('connect_error', (err) => {
      console.log('Connection Error:', err);
      setStatus('Error ⚠️');
    });

    // Chat Events
    newSocket.on('member:chat-initiated', (data) => {
      setLoading(false);
      if (data.success) {
        if (data.sessionId) {
          setFormData(prev => ({ ...prev, sessionId: data.sessionId.toString() }));
        }
        addSystemMessage(`Chat started! Session ID: ${data.sessionId}.`);
        setStep('chat');
      } else {
        Alert.alert('Error', 'Failed to start chat: ' + (data.error || 'Unknown error'));
      }
    });

    newSocket.on('message:receive', (data) => {
      addMessage(data.message, data.senderType);
    });

    newSocket.on('session:status-changed', (data) => {
      addSystemMessage(`Chat status changed to: ${data.status}`);
    });

    newSocket.on('typing:user-typing', (d) => {
      if (d.userType === 'admin') setIsAdminTyping(true);
    });

    newSocket.on('typing:user-stopped', () => setIsAdminTyping(false));

    setSocket(newSocket);

    // Cleanup
    return () => newSocket.disconnect();
  }, []);

  // --- HELPER FUNCTIONS ---
  const addMessage = (text, sender, type = 'text') => {
    setMessages(prev => [...prev, {
      id: Date.now().toString() + Math.random().toString(),
      text,
      sender, // 'member', 'admin', or 'system'
      type,
      time: new Date()
    }]);
  };

  const addSystemMessage = (text) => {
    addMessage(text, 'system', 'system');
  };

  // --- ACTIONS ---

  // 1. Create New Session (Logic from HTML)
  const createNewSession = () => {
    if (!formData.name || !formData.memberId) return Alert.alert('Required', 'Name and ID needed');
    
    setCreatingSession(true);

    // Ensure connection
    if (!socket.connected) socket.connect();

    // Set up one-time listeners similar to the HTML promise logic
    const handleSuccess = (data) => {
      setCreatingSession(false);
      socket.off('member:session-created', handleSuccess);
      socket.off('member:session-error', handleError);
      
      if (data.session_id) {
        setFormData(prev => ({ ...prev, sessionId: data.session_id.toString() }));
        Alert.alert('Success', `New Session Created: ${data.session_id}`);
      } else {
        Alert.alert('Info', 'Session created but no ID returned.');
      }
    };

    const handleError = (error) => {
      setCreatingSession(false);
      socket.off('member:session-created', handleSuccess);
      socket.off('member:session-error', handleError);
      Alert.alert('Error', error.error || error.message || 'Failed to create session');
    };

    // Listen once
    socket.once('member:session-created', handleSuccess);
    socket.once('member:session-error', handleError);

    // Emit request
    socket.emit('member:create-session', {
      memberId: parseInt(formData.memberId),
      memberName: formData.name
    });

    // Timeout safety
    setTimeout(() => {
      if (creatingSession) {
        setCreatingSession(false);
        socket.off('member:session-created', handleSuccess);
        socket.off('member:session-error', handleError);
        Alert.alert('Timeout', 'Server did not respond. Try starting chat directly.');
      }
    }, 10000);
  };

  // 2. Start Chat (Logic from HTML)
  const startChat = () => {
    // if (!formData.name || !formData.memberId) return Alert.alert('Required', 'Name and ID needed');
    
    setLoading(true);
    if (!socket.connected) socket.connect();
    
    // Allow socket a moment to connect if it wasn't already
    setTimeout(() => {
      socket.emit('member:initiate-chat', {
        //rememebr to change to implement with auth
        memberId: parseInt(1),
        memberName: formData.name,
        // Send undefined if string is empty so backend auto-creates session
        sessionId: formData.sessionId ? parseInt(formData.sessionId) : undefined 
      });
    }, 500);
  };

  // 3. Send Message
  const sendMessage = () => {
    if (!inputText.trim()) return;
    const msg = inputText.trim();

    socket.emit('message:send', {
      sessionId: parseInt(formData.sessionId),
      message: msg,
      senderType: 'member',
      senderId: parseInt(formData.memberId),
      senderName: formData.name
    });

    socket.emit('typing:stop', { sessionId: parseInt(formData.sessionId) });
    setInputText('');
  };

  // 4. Typing Handler
  const handleTyping = (text) => {
    setInputText(text);
    
    if (formData.sessionId) {
      socket.emit('typing:start', { 
        sessionId: parseInt(formData.sessionId), 
        userType: 'member', 
        userName: formData.name 
      });
      
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        socket.emit('typing:stop', { sessionId: parseInt(formData.sessionId) });
      }, 2000);
    }
  };

  // --- RENDER ---
  return (
    <SafeAreaView className="flex-1 bg-white">
      <StatusBar style="dark" />
      
      {/* HEADER */}
      <View className="p-4 border-b border-gray-200 flex-row justify-between items-center bg-white">
        <Text className="text-lg font-bold">Customer Support</Text>
        <Text className={`text-xs ${status.includes('Connected') ? 'text-green-600' : 'text-red-500'}`}>
          {status}
        </Text>
      </View>

      {/* SETUP SCREEN */}
      {step === 'setup' && (
        <View className="flex-1 p-6 justify-center bg-gray-50">

          
          <Text className="font-medium text-gray-700 text-center mb-4">Start chatting with our customer support to get assistance!</Text>

          <View className="flex-row">
            <TouchableOpacity 
              className="flex-1 bg-[#00c950] py-4 rounded-lg items-center"
              onPress={startChat}
              disabled={creatingSession || loading}
            >
              {loading ? <ActivityIndicator color="#fff"/> : <Text className="text-white font-bold">Start Chat</Text>}
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* CHAT SCREEN */}
      {step === 'chat' && (
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1">
          <FlatList
            data={messages}
            keyExtractor={item => item.id}
            contentContainerStyle={{ padding: 15 }}
            renderItem={({ item }) => {
              // System Message
              if (item.sender === 'system') {
                return (
                  <View className="items-center py-2 mb-2">
                    <Text className="text-xs text-gray-500 italic text-center px-4">
                      {item.text}
                    </Text>
                  </View>
                );
              }

              // Chat Message
              const isMe = item.sender === 'member';
              return (
                <View className={`mb-3 flex-row ${isMe ? 'justify-end' : 'justify-start'}`}>
                  <View 
                    className={`px-4 py-3 rounded-2xl max-w-[80%] shadow-sm
                    ${isMe ? 'bg-[#00c950] rounded-br-none' : 'bg-gray-200 rounded-bl-none'}`}
                  >
                    <Text className={`${isMe ? 'text-white' : 'text-gray-800'}`}>
                      {item.text}
                    </Text>
                    <Text className={`text-[10px] mt-1 ${isMe ? 'text-blue-200' : 'text-gray-500'}`}>
                      {item.time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </Text>
                  </View>
                </View>
              );
            }}
          />
          
          <View className="bg-white border-t border-gray-100">
            {isAdminTyping && (
               <Text className="px-4 py-2 text-xs text-gray-500 italic animate-pulse">
                 Admin is typing...
               </Text>
            )}

            <View className="p-3 flex-row items-center gap-2">
              <TextInput 
                className="flex-1 bg-gray-100 rounded-full px-5 py-3 border border-gray-200 text-sm"
                placeholder="Type your message..."
                value={inputText}
                onChangeText={handleTyping}
                onSubmitEditing={sendMessage}
              />
              <TouchableOpacity 
                onPress={sendMessage} 
                className={`p-3 rounded-full ${!inputText.trim() ? 'bg-gray-300' : 'bg-[#00c950]'}`}
                disabled={!inputText.trim()}
              >
                <Text className="text-white font-bold text-xs px-2">SEND</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}