import React from 'react';
import { View, Text, SafeAreaView, ScrollView } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { tripData } from '../../models/TripModel'; 

const TripCard = ({ trip }) => {
    // Function to determine icon color based on waypoint type
    const getIconColor = (type) => {
        if (type === 'start') return '#81C784'; // Green
        if (type === 'end') return '#F44336';   // Red
        return '#60A5FA';                      // Blue for charging/other
    };

    return (
        <View className="border bg-[#F5F5F5] border-gray-300 rounded-lg p-4 mb-4 shadow-md">
            {/* Top Section: Vehicle Info and Trip Duration */}
            <View className='flex-row justify-between mb-4'>
                <View>
                    <Text className="text-xl font-bold">{trip.vehicleName}</Text>
                    <Text className="text-sm">{trip.licensePlate}</Text>
                    <Text className="text-xs text-gray-600">{trip.batteryInfo}</Text>
                </View>
                <View className='flex-col items-end'>
                    <Text className="text-lg text-[#777777]">Trip Duration</Text>
                    <Text className="text-3xl font-bold text-[#4CAF50]">{trip.tripDuration}</Text>
                </View>
            </View>

            {/* Bottom Section: Dynamic Progress Bar */}
            <View className="relative h-20 mt-4 w-[90%] items-center justify-center mx-auto">
                {/* Markers Container */}
                <View className="absolute top-0 left-0 right-0 flex-row items-center">
                    {trip.waypoints.map((waypoint, index) => (
                        <View
                            key={`marker-${index}`}
                            style={{
                                position: 'absolute',
                                left: `${waypoint.position}%`,
                                // Offset the icon by half its width to center it
                                transform: [{ translateX: -14 }],
                            }}
                        >
                            <MaterialIcons name='location-on' size={28} color={getIconColor(waypoint.type)} />
                        </View>
                    ))}
                </View>

                {/* Progress Bar Line */}
                <View className='absolute top-[12px] h-1 w-full bg-[#81C784]'/>
                
                {/* Text Labels Container */}
                <View className="absolute top-8 left-0 right-0 flex-row">
                    {trip.waypoints.map((waypoint, index) => (
                         <View
                            key={`label-${index}`}
                            className='flex-col items-center'
                            style={{
                                position: 'absolute',
                                left: `${waypoint.position}%`,
                                // Center the entire text block under the marker
                                transform: [{ translateX: -40 }],
                                width: 80, // Give a fixed width to prevent text wrapping issues
                            }}
                        >
                            <Text className="text-xs text-center font-semibold text-[#777777]">{waypoint.name}</Text>
                            <Text className="text-xs text-center text-[#777777]">{waypoint.charge}</Text>
                        </View>
                    ))}
                </View>
            </View>
        </View>
    );
};

const PreviousTrip = () => {
  return (
    <SafeAreaView className="flex-1">
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, paddingBottom: 100, }} >
        <View className="p-4">
            {tripData.map((trip) => (
                <TripCard key={trip.id} trip={trip} />
            ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

export default PreviousTrip;