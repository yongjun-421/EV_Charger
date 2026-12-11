import { View, Text, SafeAreaView, ScrollView, Dimensions, ActivityIndicator, RefreshControl, TouchableOpacity } from 'react-native';
import ChargingStation from '~/components/ChargingStation';
import PartnerBookmarkCard from '~/components/PartnerBookmarkCard';
import { useBookmarkViewModel } from '~/viewModels/useBookmarkViewModel';

const screenHeight = Dimensions.get('window').height;

const Bookmarks = () => {
    const { state, actions } = useBookmarkViewModel();
    const { bookmarks, isLoading, error } = state;

    if (isLoading && !bookmarks.length) {
        return (
            <View className='flex-1 justify-center items-center'>
                <ActivityIndicator size="large" color="#4CAF50"/>
            </View>
        )
    }
    return (
        <>
            <SafeAreaView className="flex-1">
                <ScrollView className="flex-1 p-4" showsVerticalScrollIndicator={false} contentContainerStyle={{ minHeight: screenHeight }}
                    refreshControl={<RefreshControl refreshing={isLoading} onRefresh={actions.refresh} />}>
                    {!!error && <View className="mb-4"><Text className="text-amber-800">{error}</Text>
                        <TouchableOpacity onPress={actions.refresh} accessibilityRole="button" className="py-3"><Text>Retry</Text></TouchableOpacity></View>}
                    {bookmarks && bookmarks.length > 0 ? (
                        bookmarks.map((bookmark) => (
                            bookmark.source === 'ocpi' ? <PartnerBookmarkCard key={bookmark.id} bookmark={bookmark}
                                onPress={() => actions.navigateToBookmark(bookmark)} onRemove={() => void actions.remove(bookmark.id)} /> : <ChargingStation
                                key={bookmark.id} 
                                onPress={() => actions.navigateToStation(bookmark.station.id)} 
                                station={bookmark.station} 
                            />
                        ))
                    ) : (
                        <Text className="text-center text-gray-500 mt-10">{error ? 'Bookmarks are currently unavailable.' : 'No bookmarked stations found.'}</Text>
                    )
                    }

                </ScrollView>
            </SafeAreaView>
        </>
    );
};

export default Bookmarks;
