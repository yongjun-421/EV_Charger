import { useState, useEffect, use } from 'react';
import { View, KeyboardAvoidingView, Platform, TextInput, Pressable, Text, ScrollView } from 'react-native';
import { WebView } from 'react-native-webview';
import Icon from 'react-native-vector-icons/FontAwesome';
import SearchBar from '~/components/SearchBar';
import apiClient from '~/api/client';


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
    const faqs = [
        { id: 1, question: "How to initiate a charging session?", answer: "Scan the QR code on the charger with our app and follow the on-screen instructions to begin." },
        { id: 2, question: "What payment methods are accepted?", answer: "We accept major credit cards (Visa, MasterCard, Amex) and digital wallets like Apple Pay and Google Pay through the app." },
        { id: 3, question: "What should I do if the charger isn't working?", answer: "First, ensure the cable is securely plugged into both the charger and your vehicle. If the issue persists, please contact support through the app with the specific charger ID." },
        { id: 4, question: "How can I stop the charging session?", answer: "You can stop the session at any time from within the app. Alternatively, you can unlock your vehicle, which will also terminate the charging process." },
        { id: 5, question: "How is charging cost calculated?", answer: "Pricing is based on the amount of energy consumed (per kWh) and the time the vehicle is plugged in. You can see the specific rates in the app before starting a session." },
        { id: 6, question: "Can I reserve a charger in advance?", answer: "Currently, all our chargers are available on a first-come, first-served basis to ensure fairness. You can check for available chargers in real-time using the app's map." },
        { id: 7, question: "Where can I view my charging history and receipts?", answer: "All your past charging sessions and detailed receipts are available in the 'History' section of your account profile in the app." },
        { id: 8, question: "What do the different colors on the charger's LED light mean?", answer: "Blue indicates the charger is available. Green means a charging session is in progress. Red signifies a fault or error with the station." },
        { id: 9, question: "Is it safe to charge my vehicle in the rain?", answer: "Yes, our chargers are industry-certified and designed to be weatherproof, making them completely safe to use in all weather conditions, including rain and snow." },
        { id: 10, question: "How do I update my payment information?", answer: "You can add, remove, or update your payment methods at any time in the 'Wallet' or 'Payment' section of your app's settings." }
    ];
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

