import { TouchableOpacity, Text } from 'react-native';

export default function Button({ title, onPress, className = '' }) {
  return (
    <TouchableOpacity
      className={`p-4 items-center ${className}`}
      onPress={onPress}
    >
      <Text className="text-white font-bold">{title}</Text>
    </TouchableOpacity>
  );
}
