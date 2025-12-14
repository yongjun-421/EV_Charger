import React from 'react';
import {
  View, Text, TextInput, TouchableOpacity, FlatList,
  KeyboardAvoidingView, Platform, SafeAreaView, ActivityIndicator
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useLiveChatViewModel } from '~/viewModels/useLiveChatViewModel';

export default function Live_Chat() {
  const { state, actions } = useLiveChatViewModel();
  const { step, status, loading, messages, inputText, isAdminTyping } = state;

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
          <Text className="font-medium text-gray-700 text-center mb-4">
            Start chatting with our customer support to get assistance!
          </Text>

          <View className="flex-row">
            <TouchableOpacity
              className="flex-1 bg-[#00c950] py-4 rounded-lg items-center"
              onPress={actions.startChat}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text className="text-white font-bold">Start Chat</Text>
              )}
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
                onChangeText={actions.handleTyping}
                onSubmitEditing={actions.sendMessage}
              />
              <TouchableOpacity
                onPress={actions.sendMessage}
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