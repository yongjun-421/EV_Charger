import { ScreenContent } from 'components/ScreenContent';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { View, Text, Pressable } from 'react-native';
import {Link, router} from 'expo-router';
import '../../global.css';

const App = ()=> {
  return (
    <>
      <View className="flex-1 items-center justify-center bg-gray-100">
        <Text className="text-3xl font-bold text-gray-800">Welcome to My App!</Text>
        <Link href="/map/map">Go to Map</Link>
        <Pressable onPress={() => router.push({pathname:"/map/map"})}>
          <Text>Go to Map with Param</Text>
        </Pressable>
      </View>
    </>
  );
}

export default App;


