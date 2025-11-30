import { View, TextInput, Text, SafeAreaView, ScrollView, Pressable, Dimensions, ActivityIndicator } from 'react-native';
import { useState, useEffect } from 'react';
import { router } from 'expo-router';
import ChargingStation from '~/components/ChargingStation';
import apiClient from '~/api/client';
import { useAuth } from '~/context/AuthContext';

const screenHeight = Dimensions.get('window').height;

const Map = () => {
    const { user, token } = useAuth();
    const [bookmarks, setBookmarks] = useState([]);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState(null);
    useEffect(() => {
        const fetchFavoriteStations = async () => {
            if(!user || !token) {
                return;
            }
            try {
                setIsLoading(true);
                setError(null);
                const response = await apiClient.get(`/bookmarks`);
                setBookmarks(response.data);
            } catch (error) {
                console.error("Error fetching favorite stations:", error);
                setError("Error fetching Station");
            } finally {
                setIsLoading(false);
            }
        };
        fetchFavoriteStations();
    }, [user, token]);

    if (isLoading) {
        return (
            <View className='flex-1 justify-center items-center'>
                <ActivityIndicator size="large" color="#4CAF50"/>
            </View>
        )
    }
    if (error) {
        return (
            <View className='flex-1 justify-center items-center'>
                <Text>{error}</Text>
            </View>
        );
    }
    return (
        <>
            <SafeAreaView className="flex-1">
                <ScrollView className="flex-1 p-4" showsVerticalScrollIndicator={false} contentContainerStyle={{ minHeight: screenHeight }} >
                    {bookmarks && bookmarks.length > 0 ? (
                        bookmarks.map((bookmark) => (
                            <ChargingStation key={bookmark.id} onPress={() => router.push({ pathname: "/station", params: { stationId: bookmark.station.id } })} station={bookmark.station} />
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
