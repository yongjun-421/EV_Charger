import { useState, useEffect, use } from 'react';
import { View, KeyboardAvoidingView, Platform, TextInput, Pressable, Text, ScrollView } from 'react-native';
import { WebView } from 'react-native-webview';
import Icon from 'react-native-vector-icons/FontAwesome';
import SearchBar from '~/components/SearchBar';
import apiClient from '~/api/client';
import { faqs } from '~/models/FaqModel'; // Adjust the import path as necessary


const FAQ = () => {
    // const [test, setTest] = useState(''); // Example state variable, can be removed if not needed
    // useEffect(() => {
    //     // Fetch FAQs from the API if needed
    //     apiClient.get('/test')
    //         .then(response => {
    //             setTest(response.data.message); // Assuming the response contains the FAQs
    //             // Handle the response data if needed  
    //         })
    //         .catch(error => {
    //             console.error('Error fetching FAQs:', error);
    //         });
    // }, []);
    const [selectedFAQ, setSelectedFAQ] = useState(null);
    const toggleFAQ = (id) => {
        if (selectedFAQ === id) {
            setSelectedFAQ(null); // Close the currently open FAQ
        } else {
            setSelectedFAQ(id); // Open the new FAQ
        }
    };


    const [searchQuery, setSearchQuery] = useState('');
    const [allItems, setAllItems] = useState(faqs);
    const [filteredItems, setFilteredItems] = useState([]);
    useEffect(() => {
        if (searchQuery) {
            const filtered = allItems.filter(item =>
                item.question.toLowerCase().includes(searchQuery.toLowerCase())
            );
            setFilteredItems(filtered);
        } else {
            setFilteredItems(allItems); // If search is empty, show all items
        }
    }, [searchQuery, allItems]);


    return (
        <ScrollView className="flex-1 p-4" showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, paddingBottom: 50, }}>
            {/* {test && (
                <View className='bg-[#F5F5F5] p-4 rounded-lg shadow-lg mb-4'>
                    <Text className='text-lg font-semibold'>Test Message:{test}</Text>
                </View>
            )} */}
           
            <SearchBar onSearch={setSearchQuery} />
            {filteredItems.map((faq, i) => (
                <View key={faq.id} className='flex bg-[#F5F5F5] w-full  rounded-xl shadow-xl mb-4'>
                    <View className="p-4 rounded-xl border border-gray-300 bg-[#F5F5F5]">
                        <Pressable className='flex-row items-center justify-between' onPress={() => (toggleFAQ(faq.id))}>
                            <Text className='text-xl font-semibold w-[90%]'>
                                {faq.question}
                            </Text>
                            <Icon name="chevron-down" size={24} className="" style={{ transform: [{ rotate: selectedFAQ === faq.id ? '180deg' : '0deg' }] }}/>
                        </Pressable>
                    </View>
                    {selectedFAQ === faq.id && (
                        <View className='p-4 w-full bg-[#F5F5F5] rounded-b-xl'>
                            <Text className='text-base text-gray-600'>
                                {faq.answer}
                            </Text>
                        </View>
                    )}
                </View>
            ))}
        </ScrollView>
    );
}


export default FAQ;

