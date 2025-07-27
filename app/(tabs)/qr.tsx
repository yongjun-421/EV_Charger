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
        <Text className="">Can't Scan QR?</Text>
      </View>
    </>
  );
}

export default Qr;