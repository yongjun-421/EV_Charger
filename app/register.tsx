import React, { useState } from 'react';
import { Text, SafeAreaView, View, Image, TextInput, TouchableOpacity, Alert, ActivityIndicator, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import apiClient from '~/api/client';

const GOOGLE_LOGO = 'https://www.gstatic.com/marketing-cms/assets/images/d5/dc/cfe9ce8b4425b410b49b7f2dd3f3/g.webp=s96-fcrop64=1,00000000ffffffff-rw'

const Register = () => {
    const router = useRouter();
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [referralCode, setReferralCode] = useState('');
    const [loading, setLoading] = useState(false);

    const handleRegister = async () => {
        if (!name || !email || !password || !confirmPassword) {
            Alert.alert("Missing Fields", "Please fill in all required fields.");
            return;
        }

        if (password !== confirmPassword) {
            Alert.alert('Error', 'Passwords do not match');
            return;
        }
        if (password.length < 6) {
            Alert.alert("Password weak", "Password must be at least 6 characters.");
            return;
        }

        setLoading(true);
        try {
            // 2. Prepare Payload
            // Note: 'password_confirmation' key is REQUIRED by Laravel's 'confirmed' validation rule
            const payload = {
                name: name,
                email: email,
                password: password,
                password_confirmation: confirmPassword,
                referral_code: referralCode || null // Send null if empty
            };

            // 3. Call API
            await apiClient.post('/auth/register', payload);

            // 4. Success Handling
            Alert.alert(
                "Registration Successful",
                "Your account has been created. Please log in.",
                [{ text: "OK", onPress: () => router.replace('/login') }]
            );

        } catch (error) {
            console.error(error);

            // 5. Error Handling
            const responseData = error.response?.data;

            if (error.response?.status === 422 && responseData?.errors) {
                // Handle Validation Errors (e.g., Email taken, Invalid Referral Code)
                // Extract the first error message available
                const firstErrorKey = Object.keys(responseData.errors)[0];
                const errorMessage = responseData.errors[firstErrorKey][0];
                Alert.alert("Registration Failed", errorMessage);
            } else {
                // General Server Error
                const msg = responseData?.message || "Something went wrong. Please try again.";
                Alert.alert("Error", msg);
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <SafeAreaView className='flex-1 bg-gray-100 justify-center p-2'>
            <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 16 }}>
                <View className="items-center">
                    <View className="bg-white rounded-full mb-8 p-4 shadow-sm">
                        <Image
                            source={{ uri: "" }}
                            className="w-32 h-32"
                            resizeMode="contain"
                        />
                    </View>
                </View>
                <View className="px-4">
                    <View className="mb-4">
                        <Text className="text-base text-gray-700 mb-2">Name</Text>
                        <TextInput
                            className="bg-white p-4 rounded-xl border border-gray-300 text-gray-800"
                            placeholder="Enter your full name"
                            placeholderTextColor="#4b5563"
                            keyboardType="default"
                            autoCapitalize="none"
                            value={name}
                            onChangeText={setName}
                        />
                    </View>
                    <View className="mb-4">
                        <Text className="text-base text-gray-700 mb-2">Email</Text>
                        <TextInput
                            className="bg-white p-4 rounded-xl border border-gray-300 text-gray-800"
                            placeholder="Enter your email address"
                            placeholderTextColor="#4b5563"
                            keyboardType="email-address"
                            autoCapitalize="none"
                            value={email}
                            onChangeText={setEmail}
                        />
                    </View>


                    <View className="mb-4">
                        <Text className="text-base text-gray-700 mb-2">Password</Text>
                        <TextInput
                            className="bg-white p-4 rounded-xl border border-gray-300 text-gray-800"
                            placeholder="Minimum 6 characters"
                            placeholderTextColor="#4b5563"
                            secureTextEntry={true}
                            value={password}
                            onChangeText={setPassword}
                            
                        />
                    </View>
                    <View className="mb-4">
                        <Text className="text-base text-gray-700 mb-2">Re-enter Password</Text>
                        <TextInput
                            className="bg-white p-4 rounded-xl border border-gray-300 text-gray-800"
                            placeholder="Re-enter your password"
                            placeholderTextColor="#4b5563"
                            secureTextEntry={true}
                            value={confirmPassword}
                            onChangeText={setConfirmPassword}
                        />
                    </View>
                    <View className="mb-6">
                        <Text className="text-base text-gray-700 mb-2">Referral Code (Optional)</Text>
                        <TextInput
                            className="bg-white p-4 rounded-xl border border-gray-300 text-gray-800"
                            placeholder="Enter your referral code"
                            placeholderTextColor="#4b5563"
                            keyboardType="default"
                            autoCapitalize="none"
                            value={referralCode}
                            onChangeText={setReferralCode}
                        />
                    </View>
                    <TouchableOpacity
                        className={`p-4 rounded-xl shadow-sm items-center ${loading ? 'bg-green-400' : 'bg-[#81C784]'}`}
                        onPress={handleRegister}
                        disabled={loading}
                    >
                        {loading ? (
                            <ActivityIndicator color="white" />
                        ) : (
                            <Text className="text-white text-center font-bold text-lg">Register</Text>
                        )}
                    </TouchableOpacity>
                </View>


                <View className="flex-row items-center my-6 px-8">
                    <View className="flex-1 h-px bg-black" />
                    <Text className="mx-4 text-gray-500">Or Sign Up with</Text>
                    <View className="flex-1 h-px bg-black" />
                </View>

                <View className="items-center">
                    <TouchableOpacity className="p-2 bg-white rounded-full">
                        <Image
                            source={{ uri: GOOGLE_LOGO }}
                            className="w-10 h-10"
                        />
                    </TouchableOpacity>

                </View>
            </ScrollView>
        </SafeAreaView>
    );

}

export default Register;