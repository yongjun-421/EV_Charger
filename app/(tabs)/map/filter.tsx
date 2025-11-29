import { Pressable, View, Text, Switch } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import Slider from '@react-native-community/slider';
import { router } from 'expo-router';
import { useState } from 'react';
import Button from '~/components/Button';


const Filter = () => {
    const [availability, onAvailabilityChange] = useState(false);
    const [power_output, setPowerOutput] = useState(100);
    const connectorTypes = ['All', 'Type 1','Type 2', 'CCS2', 'CHAdeMO'];
    const [connectorFilter, setConnectorFilter] = useState('All');
    const starRatings = [0,1,2,3,4,5];
    const [starFilter, setStarFilter] = useState(0);

    const handleReset = () => {
        onAvailabilityChange(false);
        setPowerOutput(100);
        setConnectorFilter('All');
        setStarFilter(0);
    }
    const handleApply = () => {
        router.push({
            pathname: "/map/map",
            params: {
                availability: availability,
                power_output: power_output,
                connectorType: connectorFilter,
                starRating: starFilter
            }
        });
    }
    return (
        <View className='flex-1 bg-gray-100 p-4'>
            <Text className="text-2xl font-semibold text-gray-700 mb-4">Filtering Options</Text>
            <View className="mb-6">
                <View className='flex-row justify-between items-center'>
                <Text className='text-lg font-semibold text-[#212121]'>Show Available Charger</Text>
                            <Switch
                                value={availability}
                                onValueChange={onAvailabilityChange}
                                trackColor={{ false: '#767577', true: '#4CAF50' }}
                                thumbColor={availability ? '#f4f3f4' : '#f4f3f4'}
                                ios_backgroundColor="#3e3e3e"
                            />
                </View>
            </View>
            {/* <View className='h-[1px] w-full bg-gray-500 my-6'/> */}
            <View className="mb-6">
                <View className="flex-row justify-between items-center mb-1">
                    <Text className="text-lg font-semibold text-gray-700">Charger Output</Text>
                    <Text className="font-bold text-green-600">{power_output} kW</Text>
                </View>
                <Slider
                    style={{ width: '100%', height: 40 }}
                    minimumValue={7}
                    maximumValue={200}
                    step={1}
                    value={power_output}
                    onValueChange={setPowerOutput}
                    minimumTrackTintColor="#4CAF50" // A nice green
                    maximumTrackTintColor="#D9D9D9"
                    thumbTintColor="#4CAF50"
                />
            </View>
            <View className="mb-6">
                <Text className="text-lg font-semibold text-gray-700 mb-2">Connector Type</Text>
                <View className="flex-row flex-wrap gap-2 justify-center">
                    {connectorTypes.map((type) => (
                        <Pressable
                            key={type}
                            onPress={() => setConnectorFilter(type)}
                            className={`py-2 px-4 rounded-full flex-row items-center
                ${connectorFilter === type ? 'bg-[#4CAF50]' : 'bg-gray-200'}`
                            }
                        >
                            {connectorFilter === type && <MaterialIcons name="check" size={16} color="white" className="mr-1" />}
                            <Text className={`font-semibold ${connectorFilter === type ? 'text-white' : 'text-gray-600'}`}>
                                {type}
                            </Text>
                        </Pressable>
                    ))}
                </View>
            </View>
            <View className="mb-6">
                <Text className="text-lg font-semibold text-gray-700 mb-2">Star Rating</Text>
                <View className="flex-row flex-wrap gap-1 justify-center">
                    {starRatings.map((rating) => (
                        <Pressable
                            key={rating}
                            onPress={() => setStarFilter(rating)}
                            className={`py-2 px-4 rounded-full flex-row items-center
                ${starFilter === rating ? 'bg-[#4CAF50]' : 'bg-gray-200'}`
                            }
                        >
                            {/* {starFilter === rating && <MaterialIcons name="check" size={16} color="white" className="mr-1" />} */}
                            {rating !== 0 && <MaterialIcons name="star" size={16} color="#FFB300" className="mr-1" />}
                            <Text className={`font-semibold ${starFilter === rating ? 'text-white' : 'text-gray-600'}`}>
                                 {(rating === 0)? 'All' : `≥ ${rating}`} 
                            </Text>
                        </Pressable>
                    ))}
                </View>
            </View>
            <View className='flex-row justify-between mt-10'>
                <Button title={"Reset"} onPress={()=>handleReset()} className='rounded-lg bg-gray-300 w-[48%]'/>
                <Button title={"Apply"} onPress={()=>handleApply()} className='rounded-lg bg-[#4CAF50] w-[48%]'/>
            </View>
        </View>
    );
}

export default Filter;