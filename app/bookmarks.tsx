import { View, Text, SafeAreaView, ScrollView, Dimensions, ActivityIndicator } from 'react-native';
import ChargingStation from '~/components/ChargingStation';
import { useBookmarkViewModel } from '~/viewModels/useBookmarkViewModel';

const screenHeight = Dimensions.get('window').height;

const Bookmarks = () => {
    const { state, actions } = useBookmarkViewModel();
    const { bookmarks, isLoading, error } = state;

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
                            <ChargingStation 
                                key={bookmark.id} 
                                onPress={() => actions.navigateToStation(bookmark.station.id)} 
                                station={bookmark.station} 
                            />
                        ))
                    ) : (
                        <Text className="text-center text-gray-500 mt-10">No bookmarked stations found.</Text>
                    )
                    }

                </ScrollView>
            </SafeAreaView>
        </>
    );
};

export default Bookmarks;