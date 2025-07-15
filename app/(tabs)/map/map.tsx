import { View, TextInput, Text } from 'react-native';
import { Feather } from '@expo/vector-icons';

const Map = () => {
  return (
    <>
      <View className="flex-row items-center p-4">
        <TextInput
          placeholder="Search"
        />
        <Feather name="search" size={24} color="black" />
      </View>
    </>
  );
};

export default Map;
