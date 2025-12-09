import { View, Text, TouchableOpacity } from 'react-native';
import { useState } from 'react';
import { useRouter, router } from 'expo-router';
import Camera from '~/components/Camera';
const Qr = () => {
  const router = useRouter();

  const onCodeScanned = (data) => {
    console.log("Scanned:", data);

    // Extract ID if it's a URL, or use raw data
    let chargerId = data;
    if (data.includes('/')) {
      const parts = data.split('/');
      chargerId = parts[parts.length - 1];
    }

    // Navigate to Activate Screen
    router.push({
      pathname: '/activate',
      params: { chargerId: chargerId }
    });
  };


  return (
    <>
      <View className="flex-1 items-center">
        <Camera onReadCode={onCodeScanned} />
        <TouchableOpacity onPress={() => router.push({ pathname: '/activate' , params: { chargerId: "12" }})}>
          <Text className="">Can't Scan QR?</Text>
        </TouchableOpacity>
      </View>
    </>
  );
}

export default Qr;