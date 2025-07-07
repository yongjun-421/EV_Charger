import { ScreenContent } from 'components/ScreenContent';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { View, Text } from 'react-native';
import './global.css';

export default function App() {
  return (
    <>
      <View className="flex-1 items-center justify-center bg-gray-100">
        <Text className="text-3xl font-bold text-gray-800">Welcome to My App!</Text>
      </View>
    </>
  );
}
