import React from 'react';
import { View, KeyboardAvoidingView, Platform } from 'react-native';
import { WebView } from 'react-native-webview';

const Live_Chat = () => {
    const KEYBOARD_VERTICAL_OFFSET = 90;
  return (
    
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={KEYBOARD_VERTICAL_OFFSET}
      style={{ flex: 1 }}
    >
      <View className='flex-1'>
        <WebView
          source={{ uri: 'https://tawk.to/chat/68861868670c54192a8b395a/1j15sum3h' }}
          automaticallyAdjustContentInsets={false}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

export default Live_Chat;