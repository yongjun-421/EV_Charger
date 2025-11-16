import { useState, useEffect, use } from 'react';
import { View, Pressable, Text, ScrollView, ActivityIndicator } from 'react-native';
import TextField from '~/components/TextField'; 
import apiClient from '~/api/client';
import { faqs } from '~/models/FaqModel'; // Adjust the import path as necessary
import { MaterialIcons } from '@expo/vector-icons';
import CircularProgress from 'react-native-circular-progress-indicator';

const FAQ = () => {
    const [faq, setFaq] = useState([]); 
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState(null);
    useEffect(() => {
        setIsLoading(true);
        apiClient.get('/faqs')
            .then(response => {
                setFaq(response.data); // the response contains the FAQs json
                setIsLoading(false);
            })
            .catch(error => {
                setError(error);
                setIsLoading(false);
            })
    }, []);

    const [selectedFAQ, setSelectedFAQ] = useState([]);
    const toggleFAQ = (id) => {
        setSelectedFAQ(prevOpenFAQs => {
            if (prevOpenFAQs.includes(id)) {
                return prevOpenFAQs.filter(faqId => faqId !== id);
            } else {
                return [...prevOpenFAQs, id];
            }
        });
    };

    const [searchQuery, setSearchQuery] = useState('');
    const [filteredItems, setFilteredItems] = useState([]);

    useEffect(() => {
        if (searchQuery) {
            const filtered = faqs.filter(item =>
                item.question.toLowerCase().includes(searchQuery.toLowerCase())
            );
            setFilteredItems(filtered);
        } else {
            setFilteredItems(faq); // If search is empty, show the full list
        }
    }, [searchQuery, faq]);

    if(isLoading){
        return (
            <View className="flex-1 justify-center items-center">
                <ActivityIndicator/>
            </View>
        );
    }

    if(error){
        return (
            <View className="flex-1 justify-center items-center">
                <Text className="text-red-500">Error loading FAQs. Please try again later.</Text>
            </View>
        );
    }

    return (
        <ScrollView className="flex-1 p-4" showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, paddingBottom: 50, }}>
           
            <TextField onInput={setSearchQuery} searchIcon={true} className={''}/>
            {filteredItems.length != 0 ? (
            <>
                {filteredItems.map((faq, i) => {
                    const isOpen = selectedFAQ.includes(faq.id);
                    return(
                        <View key={faq.id} className='flex bg-[#F5F5F5] w-full  rounded-xl shadow-xl mb-4'>
                            <View className="p-4 rounded-xl border border-gray-300 bg-[#F5F5F5]">
                                <Pressable className='flex-row items-center justify-between' onPress={() => (toggleFAQ(faq.id))}>
                                    <Text className='text-xl font-semibold w-[90%]'>
                                        {faq.question}
                                    </Text>
                                    <MaterialIcons name="keyboard-arrow-down" size={24} className="" style={{ transform: [{ rotate: selectedFAQ === faq.id ? '180deg' : '0deg' }] }}/>
                                </Pressable>
                            </View>
                            {isOpen && (
                                <View className='p-4 w-full bg-[#F5F5F5] rounded-b-xl'>
                                    <Text className='text-base text-gray-600'>
                                        {faq.answer}
                                    </Text>
                                </View>
                            )}
                        </View>
                    );
                })}
            </>
                ) : (
                    <Text className='text-center text-gray-500 mt-10'>No FAQs found matching your search.</Text>
                )
            }
        </ScrollView>
    );
}


export default FAQ;


