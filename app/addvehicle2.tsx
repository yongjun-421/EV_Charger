// import React, { useState } from 'react';
// import {
//     SafeAreaView,
//     View,
//     Text,
//     TouchableOpacity,
//     TextInput,
//     Image,
//     Alert
// } from 'react-native';
// import Icon from 'react-native-vector-icons/FontAwesome6';

// const DetailRow = ({ label, value }) => (
//     <View className="flex-row justify-between items-center mb-2">
//         <Text className="text-gray-500 text-base">{label}</Text>
//         <Text className="text-gray-800 font-bold text-base">{value}</Text>
//     </View>
// );
// const Checkbox = ({ label, isChecked, onToggle }) => {
//     return (
//         <TouchableOpacity onPress={onToggle} className="flex-row items-center">
//             {/* The box itself */}
//             <View className={`w-6 h-6 rounded border-2 justify-center items-center 
//                 ${isChecked ? 'bg-green-500 border-green-600' : 'bg-white border-gray-300'}`}
//             >
//                 {/* The checkmark, only visible when checked */}
//                 {isChecked && <Icon name='check' size={16} color="white" />}
//             </View>

//             {/* The label text */}
//             <Text className="ml-3 text-base text-gray-700">{label}</Text>
//         </TouchableOpacity>
//     );
// };

// const selectedVehicleData = {
//     brand: 'BYD',
//     model: 'Atto 3',
//     capacity: '60.48kWh',
//     connector: 'Type 2 (AC)\nCCS 2 (DC)' // Use newline for multi-line text
// };


// const AddVehicle2 = () => {
//    // State for the form inputs
//     const [registrationNumber, setRegistrationNumber] = useState('');
//     const [isDefault, setIsDefault] = useState(false);

//     const handleAddVehicle = () => {
//         if (!registrationNumber) {
//             Alert.alert('Missing Information', 'Please enter a vehicle registration number.');
//             return;
//         }
//         // Add logic to save the vehicle to your database/state management here
//     };
//     return (
//         <SafeAreaView className='flex-1 bg-gray-100 justify-center p-2'>
//             <View className="flex-1 p-4">
//                 {/* Car Detail Card */}
//                 <View className="bg-white rounded-2xl shadow-md p-5">
//                     <Text className="text-lg font-semibold mb-4 text-gray-800">Car Detail</Text>
//                     <DetailRow label="Brand" value={selectedVehicleData.brand} />
//                     <DetailRow label="Model" value={selectedVehicleData.model} />
//                     <DetailRow label="Capacity" value={selectedVehicleData.capacity} />
//                     <DetailRow label="Connector" value={selectedVehicleData.connector} />

//                 </View>

//                 {/* Registration Number Section */}
//                 <View className="mt-8">
//                     <Text className="text-lg font-semibold mb-3 text-gray-800">Vehicle Registration Number</Text>
//                     <TextInput
//                         value={registrationNumber}
//                         onChangeText={setRegistrationNumber}
//                         placeholder="Enter Vehicle Registration Number"
//                         placeholderTextColor="#9CA3AF"
//                         className="bg-white rounded-xl p-4 text-base border border-gray-200"
//                     />
//                 </View>

//                 {/* Set as Default Checkbox */}
//                 <View className="mt-6">
//                     <Checkbox
//                         label="Set vehicle as default"
//                         isChecked={isDefault}
//                         onToggle={() => setIsDefault(!isDefault)}
//                     />
//                 </View>

//                 {/* Spacer to push button to the bottom */}
//                 <View className="flex-1" />

//                 {/* Add Vehicle Button */}
//                 <TouchableOpacity
//                     onPress={handleAddVehicle}
//                     activeOpacity={0.8}
//                     className="bg-green-500 rounded-xl p-4 shadow-lg"
//                 >
//                     <Text className="text-white text-center font-bold text-lg">Add Vehicle</Text>
//                 </TouchableOpacity>
//             </View>
//         </SafeAreaView>
//     );

// }

// export default AddVehicle2;