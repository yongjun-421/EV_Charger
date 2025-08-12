import {ScrollView, View, Text} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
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
        <Text className="text-lg font-semibold mb-4 text-[#777777]">Recent searches</Text>
        <View className='flex-row items-center'>
            <MaterialIcons name='history' size={22} color='#212121' className='mr-2' />
            <Text className="text-sm text-[#212121] mr-2">Setapak</Text>
        </View>
      </View>
    </ScrollView>
  );
}

export default Search;