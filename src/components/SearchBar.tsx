import React, { useState } from 'react';
import { View, TextInput, Pressable } from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons'; // A popular icon library

// The SearchBar component receives an onSearch function as a prop
const SearchBar = ({ onSearch, placeholder="Search" }) => {
    const [query, setQuery] = useState('');

    const handleTextChange = (text) => {
        setQuery(text);
        if (onSearch) {
            onSearch(text); // Pass the current query to the parent component
        }
    };

    const handleClear = () => {
        setQuery('');
        if (onSearch) {
            onSearch(''); // Also notify the parent that the search is cleared
        }
    };

    return (
        <View className="flex-row items-center bg-[#f5f5f5] rounded-xl p-2 border border-gray-300 shadow-sm mb-4">
            {/* Search Icon */}
            <Icon name="search-outline" size={22} color="#6B7280" />
            {/* Text Input */}
            <TextInput
                className="flex-1 text-lg text-gray-800 ml-3"
                placeholder={placeholder}
                placeholderTextColor="#9CA3AF"
                value={query}
                onChangeText={handleTextChange}
                // Optional: style changes on focus
                // onFocus={() => ...}
                // onBlur={() => ...}
            />

            {/* Clear Button (only shows if there is text) */}
            {query.length > 0 && (
                <Pressable onPress={handleClear}>
                    <Icon name="close-circle" size={22} color="#9CA3AF" />
                </Pressable>
            )}
        </View>
    );
};

export default SearchBar;