import React from 'react';
import { View, Text, SafeAreaView, ScrollView } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

// --- Mock Data ---
// We create an array of trip objects. This simulates fetching data from an API.
const tripData = [
  {
    id: 1,
    vehicleName: 'Xiaomi SU7',
    licensePlate: 'SYA 9626',
    batteryInfo: '101 kWh (Type 2, CCS 2)',
    tripDuration: '2h 45m',
    waypoints: [
      { name: 'TARUMT', charge: '100%', position: 0, type: 'start' },
      { name: 'Charging', charge: '25mins', position: 50, type: 'charge' },
      { name: 'Ipoh', charge: '19%', position: 100, type: 'end' },
    ],
  },
  {
    id: 2,
    vehicleName: 'Tesla Model 3',
    licensePlate: 'EV 1234',
    batteryInfo: '75 kWh (Type 2, CCS 2)',
    tripDuration: '1h 15m',
    waypoints: [
      { name: 'KLCC', charge: '95%', position: 0, type: 'start' },
      { name: 'Genting', charge: '40%', position: 100, type: 'end' },
    ],
  },
  {
    id: 3,
    vehicleName: 'BYD Atto 3',
    licensePlate: 'BYD 888',
    batteryInfo: '60.5 kWh (Type 2, CCS 2)',
    tripDuration: '4h 5m',
    waypoints: [
        { name: 'Penang', charge: '98%', position: 0, type: 'start' },
        { name: 'Shell RR', charge: '15mins', position: 33, type: 'charge' },
        { name: 'Tapah', charge: '30mins', position: 66, type: 'charge' },
        { name: 'Seremban', charge: '15%', position: 100, type: 'end' },
    ],
  },
  // You can add more trip objects here to make the list longer
];

// Duplicate the data to fulfill the "loop 5 times" request
const repeatedTripData = Array.from({ length: 5 }, (_, i) => ({
    ...tripData[i % tripData.length], // Cycle through mock data
    id: `trip-${i}`,
}));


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
            {repeatedTripData.map((trip) => (
                <TripCard key={trip.id} trip={trip} />
            ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

export default PreviousTrip;