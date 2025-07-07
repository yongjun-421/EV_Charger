import { View, Text } from 'react-native';
import { Link } from 'expo-router';
const Map = () => {
  return (
    <>
      <View className="flex-1 items-center justify-center bg-gray-100">
        <Text className="text-3xl font-bold text-gray-800">Map Screen</Text>
        <Text className="text-lg text-gray-600">This is where the map will be displayed.</Text>
      </View>
    </>
  );
}

export default Map;