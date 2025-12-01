import React from 'react';
import { View, Text } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

const ChargerList = ({ chargers }) => {
  const getStatusColor = (status) => {
    switch (status) {
      case 'available': 
        return 'text-[#4CAF50]';

      case 'occupied': 
      case 'reserved': 
        return 'text-[#FFB300]';

      case 'unavailable':
      case 'faulted':
      case 'maintenance':
      case 'offline':
      case 'unknown':
      default: 
        return 'text-[#F44336]';
    }
  };

  if (!chargers || chargers.length === 0) {
    return (
      <View className="w-full bg-gray-100 rounded-xl p-6 border border-dashed border-gray-300 flex justify-center items-center mb-4">
        <MaterialIcons name="electrical-services" size={40} color="#9CA3AF" />
        <Text className="text-gray-500 font-semibold mt-2">No chargers listed for this station.</Text>
      </View>
    );
  }

  // 2. Data List
  return (
    <View>
      {chargers.map((bay, i) => (
        <View key={`charger-${i}`} className='w-full flex bg-[#F5F5F5] rounded-xl shadow-xl p-4 mb-4 border border-gray-300'>
          <View className='flex flex-row'>
            <View className='w-[13%] flex justify-center'>
              <MaterialIcons name="cable" size={30} color="#000" />
            </View>
            <View className='w-[87%] flex flex-col'>
              <View className='flex flex-row justify-between'>
                <Text className='font-semibold'>{bay.connector_type}</Text>
                <Text className={`ml-auto font-semibold ${getStatusColor(bay.status)} capitalize`}>
                  {bay.status}
                </Text>
              </View>
              <View className='flex flex-row justify-between mt-1'>
                <Text className="text-gray-600">Bay {i + 1}</Text>
                <Text className="text-gray-800 font-medium">{bay.power_output}W | RM {bay.fee}/kWh</Text>
              </View>
            </View>
          </View>
        </View>
      ))}
    </View>
  );
};

export default ChargerList;