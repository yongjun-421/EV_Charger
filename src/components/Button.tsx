import { Pressable, Text } from 'react-native';

export default function Button({ title, onPress, className = '' }) {
  return (
    <Pressable
      className={`bg-blue-500 p-4 items-center ${className}`}
      onPress={onPress}
    >
      <Text className="text-white font-bold">{title}</Text>
    </Pressable>
  );
}
