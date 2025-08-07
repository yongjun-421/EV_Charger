import React from 'react';
import { Text, SafeAreaView, Button, Pressable, View, Image, TextInput, TouchableOpacity } from 'react-native';
import {Link, router} from 'expo-router';

const GOOGLE_LOGO = 'https://www.gstatic.com/marketing-cms/assets/images/d5/dc/cfe9ce8b4425b410b49b7f2dd3f3/g.webp=s96-fcrop64=1,00000000ffffffff-rw'

const Login = () => {
    return (
        <SafeAreaView className='flex-1 bg-gray-100 justify-center p-2'>
            <View className="items-center">
                <View className="bg-white rounded-full mb-16">
                    <Image
                        source={{ uri: "" }}
                        className="w-48 h-48"
                        resizeMode="contain"
                    />
                </View>
            </View>
            <View className="px-8">
           
                <View className="mb-4">
                    <Text className="text-base text-gray-700 mb-2">Phone no./ Email</Text>
                    <TextInput
                        className="bg-white p-3 rounded-lg border border-gray-300"
                        placeholder=""
                        keyboardType="email-address"
                        autoCapitalize="none"
                    />
                </View>

              
                <View className="mb-6">
                    <Text className="text-base text-gray-700 mb-2">Password</Text>
                    <TextInput
                        className="bg-white p-3 rounded-lg border border-gray-300"
                        placeholder=""
                        secureTextEntry={true}
                    />
                </View>
                <TouchableOpacity
                    className="bg-[#81C784] p-4 rounded-lg"
                    onPress={() => router.push({ pathname: '/(tabs)' })}
                >
                    <Text className="text-white text-center font-bold text-lg">Login</Text>
                </TouchableOpacity>
            </View>

            <View className="flex-row justify-center items-center mt-8">
                <TouchableOpacity  onPress={() => router.push({ pathname: '/register' })}>
                    <Text className="text-gray-600">Register Account</Text>
                </TouchableOpacity>
                <Text className="text-gray-400 mx-2 text-3xl font-light
                ">|</Text>
                <TouchableOpacity  onPress={() => router.push({ pathname: '/forgotPassword' })}>
                    <Text className="text-gray-600">Forgot Password?</Text>
                </TouchableOpacity>
            </View>

            <View className="flex-row items-center my-6 px-8">
                <View className="flex-1 h-px bg-gray-400" />
                <Text className="mx-4 text-gray-500">Or Sign Up with</Text>
                <View className="flex-1 h-px bg-gray-400" />
            </View>

            <View className="items-center">
                <TouchableOpacity className="p-2 bg-white rounded-full">
                    <Image
                        source={{ uri: GOOGLE_LOGO }}
                        className="w-10 h-10"
                    />
                </TouchableOpacity>

            </View>
        </SafeAreaView>
    );

}

export default Login;