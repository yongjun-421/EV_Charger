import { View, Text } from 'react-native';
import '../../global.css';
const TripPlanner = () => {
  return (
    <>
      <View className="flex-1 items-center justify-center bg-gray-100">
        <Text className="text-3xl font-bold text-gray-800">Trip Planner Screen</Text>
        <Text className="text-lg text-gray-600">This is where the map will be displayed.</Text>
      </View>
    </>
  );
}

export default TripPlanner;