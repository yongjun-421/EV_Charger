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

const YOUR_IP = '192.168.1.35';
const SOCKET_URL = `http://${YOUR_IP}:3001`; 

export default function Live_Chat() {
  const [step, setStep] = useState('setup'); 
  const [socket, setSocket] = useState(null);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState('Disconnected');
  
  // Data
  const [formData, setFormData] = useState({ name: 'Test Member', memberId: '1', sessionId: '' });
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [isAdminTyping, setIsAdminTyping] = useState(false);
  
  const typingTimeoutRef = useRef(null);

  // --- SOCKET SETUP ---
  useEffect(() => {
    const newSocket = io(SOCKET_URL, {
      transports: ['websocket'],
      autoConnect: false
    });

    newSocket.on('connect', () => setStatus('Online 🟢'));
    newSocket.on('disconnect', () => setStatus('Offline 🔴'));
    
    newSocket.on('member:chat-initiated', (data) => {
      setLoading(false);
      console.log("Server Response:", data);
      if (data.success) {
        if (data.sessionId) setFormData(p => ({ ...p, sessionId: data.sessionId.toString() }));
        setStep('chat');
      } else {
        Alert.alert('Error', 'Could not start chat');
      }
    });

    newSocket.on('message:receive', (data) => {
      setMessages(prev => [...prev, {
        id: Date.now().toString(),
        text: data.message,
        sender: data.senderType,
        time: new Date()
      }]);
    });

    newSocket.on('typing:user-typing', (d) => d.userType === 'admin' && setIsAdminTyping(true));
    newSocket.on('typing:user-stopped', () => setIsAdminTyping(false));

    setSocket(newSocket);
    return () => newSocket.disconnect();
  }, []);

  // --- ACTIONS ---
  const startChat = () => {
    if (!formData.name || !formData.memberId) return Alert.alert('Required', 'Name and ID needed');
    setLoading(true);
    if (!socket.connected) socket.connect();
    
    setTimeout(() => {
      socket.emit('member:initiate-chat', {
        memberId: parseInt(formData.memberId),
        memberName: formData.name,
        sessionId: formData.sessionId ? formData.sessionId : undefined
      });
    }, 500);
  };

  const sendMessage = () => {
    if (!inputText.trim()) return;
    const msg = inputText.trim();
    
    socket.emit('message:send', {
      sessionId: formData.sessionId,
      message: msg,
      senderType: 'member',
      senderId: formData.memberId,
      senderName: formData.name
    });

    socket.emit('typing:stop', { sessionId: parseInt(formData.sessionId) });
    setInputText('');
  };

  const handleTyping = (text) => {
    setInputText(text);
    socket.emit('typing:start', { sessionId: parseInt(formData.sessionId), userType: 'member', userName: formData.name });
    
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      socket.emit('typing:stop', { sessionId: parseInt(formData.sessionId) });
    }, 2000);
  };

  // --- UI ---
  return (
    <SafeAreaView className="flex-1 bg-white">
      <StatusBar style="dark" />
      
      {/* HEADER */}
      <View className="p-4 border-b border-gray-200 flex-row justify-between items-center">
        <Text className="text-lg font-bold">Support Chat</Text>
        <Text className="text-xs text-gray-500">{status}</Text>
      </View>

      {/* SETUP SCREEN */}
      {step === 'setup' && (
        <View className="flex-1 p-6 justify-center">
          <Text className="mb-1 font-medium text-gray-700">Name</Text>
          <TextInput 
            className="border border-gray-300 rounded-lg p-3 mb-4 bg-gray-50"
            value={formData.name} onChangeText={t => setFormData({...formData, name: t})}
          />
          
          <Text className="mb-1 font-medium text-gray-700">Member ID</Text>
          <TextInput 
            className="border border-gray-300 rounded-lg p-3 mb-4 bg-gray-50"
            value={formData.memberId} onChangeText={t => setFormData({...formData, memberId: t})}
            keyboardType="numeric"
          />

          <Text className="mb-1 font-medium text-gray-700">Session ID (Optional)</Text>
          <TextInput 
            className="border border-gray-300 rounded-lg p-3 mb-6 bg-gray-50"
            value={formData.sessionId} onChangeText={t => setFormData({...formData, sessionId: t})}
            keyboardType="numeric"
            placeholder="Leave empty for new session"
          />

          <TouchableOpacity 
            className="bg-black py-4 rounded-lg items-center"
            onPress={startChat}
          >
            {loading ? <ActivityIndicator color="#fff"/> : <Text className="text-white font-bold">Start Chat</Text>}
          </TouchableOpacity>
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
              const isMe = item.sender === 'member';
              return (
                <View className={`mb-3 flex-row ${isMe ? 'justify-end' : 'justify-start'}`}>
                  <View className={`px-4 py-2 rounded-2xl max-w-[80%] ${isMe ? 'bg-blue-600' : 'bg-gray-200'}`}>
                    <Text className={`${isMe ? 'text-white' : 'text-black'}`}>{item.text}</Text>
                  </View>
                </View>
              );
            }}
          />
          
          {isAdminTyping && <Text className="px-4 text-xs text-gray-500 mb-2">Admin is typing...</Text>}

          <View className="p-3 border-t border-gray-200 flex-row items-center gap-2">
            <TextInput 
              className="flex-1 bg-gray-100 rounded-full px-4 py-2 border border-gray-300"
              placeholder="Type message..."
              value={inputText}
              onChangeText={handleTyping}
            />
            <TouchableOpacity onPress={sendMessage} className="bg-blue-600 p-3 rounded-full">
              <Text className="text-white font-bold text-xs">SEND</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}