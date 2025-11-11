import {ScrollView, View, Text, ActivityIndicator} from 'react-native';
import { useState, useEffect } from 'react';
import { MaterialIcons } from '@expo/vector-icons';
import TextField from '~/components/TextField';
import ChargingStation from '~/components/ChargingStation';
import apiClient from '~/api/client';
import { router } from 'expo-router';

const Search = () => {
  const [searchText, setSearchText] = useState('');
  const [recentSearches, setRecentSearches] = useState([]);
  const [searchResults, setSearchResults] = useState([]);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    const fetchSearchResults = async () => {
      try {
        const response = await apiClient.get(`/stations/search/${searchText}`);
        setSearchResults(response.data);
      } catch (error) {
        console.error('Error fetching search results:', error);
      }
    };

    if (searchText.length > 2) {
      setLoading(true);
      fetchSearchResults();
      setTimeout(() => { setLoading(false); }, 700); 
    } else {
      setSearchResults([]);
    }
  }, [searchText]);
  
  return (
    <ScrollView className="flex-1 bg-gray-100 p-4" showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, paddingBottom: 100 }}>
      <View className="flex-1 mt-8">
        <TextField
          onInput={setSearchText}
          placeholder="Search for charging stations"
          searchIcon={true}
          className="mb-4"
        />
        <Text className="text-lg font-semibold mb-4 text-[#777777]">Recent searches</Text>
        <View className='flex-row items-center'>
            <MaterialIcons name='history' size={22} color='#212121' className='mr-2' />
            <Text className="text-sm text-[#212121] mr-2">{searchText}</Text>
        </View>
        <View className='h-0.5 w-full bg-gray-300 my-2'></View>
        <Text className="text-lg font-semibold mb-4 text-[#777777]">Search result(s)</Text>
        <View className="flex-1">
        {loading ? (
          <View className="flex-1 justify-center items-center">
            <ActivityIndicator size="large" />
          </View>
        ) : searchResults.length > 0 ? (
          searchResults.map((station) => (
          <ChargingStation key={station.id} onPress={() => 
            router.push({ pathname: "/station" ,params:{stationId:station.id}})} station={station}/>
          ))
        )
        : searchResults.length === 0 && searchText.length > 2 ? (
        <View className="flex-1 justify-center items-center">
          <Text className="text-gray-500 text-center">No results found.</Text>
        </View>
        ): 
        <View className="flex-1 justify-center items-center px-4">
          <Text className="text-gray-600 text-center">
            Try searching for charging stations by name or address.
          </Text>
        </View>}
        </View>
      </View>
    </ScrollView>
  );
}

export default Search;