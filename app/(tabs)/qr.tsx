import { View, Text, TouchableOpacity } from 'react-native';
import { useState } from 'react';
import {Link, router} from 'expo-router';
import Camera from '~/components/Camera';
const Qr = () => {
  const [torchOn, setTorchOn] = useState(false);
  return (
    <>
      <View className="flex-1 items-center">
        <Camera />
        <TouchableOpacity onPress={() => router.push({ pathname: '/activate' })}>
          <Text className="">Can't Scan QR?</Text>
        </TouchableOpacity>
      </View>
    </>
  );
}

export default Qr;