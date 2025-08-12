import React, { useState } from 'react';
import { View, TextInput, Pressable } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

const TextField = ({ onInput, placeholder="Search", searchIcon = false, className }) => {
    const [query, setQuery] = useState('');

    const handleTextChange = (text) => {
        setQuery(text);
        if (onInput) {
            onInput(text); // Pass the current query to the parent component
        }
    };

    const handleClear = () => {
        setQuery('');
        if (onInput) {
            onInput(''); // Also notify the parent that the search is cleared
        }
    };

    return (
        <View className={`flex-row items-center bg-[#f5f5f5] rounded-xl  border border-gray-300 shadow-sm mb-4 ${className} `}>
            {/* Search Icon */}
            {searchIcon && (
                <MaterialIcons name="search" size={22} color="#6B7280" className='m-2' />
            )}
            {/* Text Input */}
            <TextInput
                className="flex-1 text-sm text-gray-800 ml-1"
                placeholder={placeholder}
                placeholderTextColor="#9CA3AF"
                value={query}
                onChangeText={handleTextChange}
                // Optional: style changes on focus
                // onFocus={() => ...}
                // onBlur={() => ...}
            />

            {query.length > 0 && (
                <Pressable onPress={handleClear}>
                    <MaterialIcons name="cancel" size={22} color="#9CA3AF" className='mr-1'/>
                </Pressable>
            )}
        </View>
    );
};

export default TextField;