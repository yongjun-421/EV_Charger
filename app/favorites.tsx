import { View, TextInput, Text, SafeAreaView, ScrollView, Pressable, Dimensions, Image} from 'react-native';
import { useState, useEffect } from 'react';
import { router } from 'expo-router';
import ChargingStation from '~/components/ChargingStation';
import apiClient from '~/api/client';
const screenHeight = Dimensions.get('window').height;

const Map = () => {
    const [bookmarks, setBookmarks] = useState([]);
    useEffect(() => {
        const fetchFavoriteStations = async () => {
            try {
                const response = await apiClient.get(`/bookmarks/${1}`);
                setBookmarks(response.data);
                console.log("Favorite stations fetched:", response.data);
            } catch (error) {
                console.error("Error fetching favorite stations:", error);
            } 
        };
        fetchFavoriteStations();
    }, []);
            
    return (
        <>
            <SafeAreaView className="flex-1">
                <ScrollView className="flex-1 p-4" showsVerticalScrollIndicator={false} contentContainerStyle={{ minHeight: screenHeight }} >
                    {bookmarks && bookmarks.length > 0 ? (
                        bookmarks.map((bookmark) => (
                            <ChargingStation key={bookmark.id} onPress={() => router.push({ pathname: "/station" ,params:{stationId:bookmark.station.id}})} station={bookmark.station} />
                        ))
                    ) : (
                        <Text className="text-center text-gray-500 mt-10">No favorite stations found.</Text>
                    )
                    }

                </ScrollView>
            </SafeAreaView>
        </>
    );
};

export default Map;
