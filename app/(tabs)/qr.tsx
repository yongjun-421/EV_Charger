import { View, Text, TouchableOpacity } from 'react-native';
import {Link, router} from 'expo-router';
import Camera from '~/components/Camera';
const Qr = () => {

  return (
    <>
      <View className="flex-1 items-center">
        <Camera />
        <TouchableOpacity className='mt-4 mb-14'>
          <Text>Flash</Text>
        </TouchableOpacity>
        <Text className="">Can't Scan QR?</Text>
      </View>
    </>
  );
}

export default Qr;