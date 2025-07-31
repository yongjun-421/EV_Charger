import React from 'react';
import { Text, SafeAreaView, Button, Pressable, View, Image, TextInput, TouchableOpacity } from 'react-native';


const GOOGLE_LOGO = 'https://www.gstatic.com/marketing-cms/assets/images/d5/dc/cfe9ce8b4425b410b49b7f2dd3f3/g.webp=s96-fcrop64=1,00000000ffffffff-rw'

const ForgotPassword = () => {
    return (
        <SafeAreaView className='flex-1 bg-gray-100 justify-center p-2'>
            
            <View className="px-8">
             <Text className='mb-16 text-center text-lg'>Please enter your email to continue</Text>
                <View className="mb-12">
                    <Text className="text-base text-gray-700 mb-2 font-semibold">Email</Text>
                    <TextInput
                        className="bg-white p-4 rounded-lg border border-gray-300"
                        placeholder=""
                        keyboardType="email-address"
                        autoCapitalize="none"
                    />
                </View>
            
                <TouchableOpacity
                    className="bg-[#81C784] p-4 rounded-lg"
                    onPress={() => alert('Login Pressed')}
                >
                    <Text className="text-white text-center font-semibold text-lg">Reset Password</Text>
                </TouchableOpacity>
            </View>



        </SafeAreaView>
    );

}

export default ForgotPassword;