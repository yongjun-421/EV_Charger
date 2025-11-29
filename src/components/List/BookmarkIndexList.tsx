import { View, Text, Pressable} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

const BookmarkList = ({ bookmarks, navigateBookmarked }) => {
  if (!bookmarks || bookmarks.length === 0) {
    return (
      <View className="flex-1 items-center justify-center mt-14 mb-14">
        <Text className="text-gray-500">No favorites added.</Text>
      </View>
    );
  }

  return (
    <>
      {bookmarks.slice(0, 3).map((bookmark) => (
        <Pressable
          onPress={() => navigateBookmarked(bookmark.station.id)}
          key={bookmark.id}
        >
          <View className="shadow-lg rounded-lg mb-2">
            
            {/* Title Row */}
            <View className="border border-gray-300 rounded-t-lg p-2 bg-[#F5F5F5] flex-row justify-between items-center">
              <Text className="font-semibold">{bookmark.station.name}</Text>

              <View className="flex-row items-center">
                <MaterialIcons name="star" size={22} color="#FFB300" />
                <Text className="font-semibold text-xl text-[#FFB300]">
                  {Number(bookmark.station.average_rating || 0).toFixed(1)}
                </Text>
              </View>
            </View>

            {/* Availability Row */}
            <View className="border border-gray-300 rounded-b-lg p-2 bg-[#81C784] flex-row justify-between">
              <Text>{(bookmark.station.connector_types).join(', ')}</Text>
              <Text>
                {bookmark.station.available_chargers_count} / {bookmark.station.chargers.length}
              </Text>
            </View>
            
          </View>
        </Pressable>
      ))}
    </>
  );
};

export default BookmarkList;