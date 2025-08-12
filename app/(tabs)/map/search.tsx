import {ScrollView, View, Text} from 'react-native';
import TextField from '~/components/TextField';

const Search = () => {
  return (
    <ScrollView className="flex-1 bg-gray-100 p-4" showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, paddingBottom: 100 }}>
      <View className="flex-1 mt-8">
        <TextField
          onInput={(text) => console.log('Search query:', text)}
          placeholder="Search for charging stations"
          searchIcon={true}
          className="mb-4"
        />
        <Text className="text-lg font-semibold mb-4">Recent searches</Text>
        
      </View>
    </ScrollView>
  );
}

export default Search;