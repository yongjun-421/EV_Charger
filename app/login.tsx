import React from 'react';
import { Text, SafeAreaView, View, Image, TextInput, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { router } from 'expo-router';
import apiClient from '~/api/client';
import { useAuth } from '~/context/AuthContext';


const GOOGLE_LOGO = '';

const Login = () => {

    const { login } = useAuth();
    const [email, setEmail] = React.useState('');
    const [password, setPassword] = React.useState('');
    const [loading, setLoading] = React.useState(false);

    const handleLogin = async () => {
        // Basic validation
        if (!email || !password) {
            Alert.alert('Error', 'Please enter email and password.');
            return;
        }

        setLoading(true);
        try {
            // 3. Call the API
            // Note: Added '/auth' prefix because your Laravel route is inside Route::prefix('auth')
            const response = await apiClient.post('/auth/login', {
                email,
                password
            });
            console.log("Login response:", response);
            // 4. Extract data based on your Controller structure
            // Controller returns: { message: "...", data: { token: "...", member: {...} } }
            const { token, member } = response.data.data;

            // 5. Save the session using your Context
            // This will store the Token and User ID (member.id) in SecureStore
            await login(member, token);



        } catch (error) {
            console.error(error);
            // // Handle Laravel 401/403 errors
            const message = error.response?.data?.message || 'Invalid email or password.';
            Alert.alert('Login Failed', message);
            console.log("Login error details:", message);
        } finally {
            setLoading(false);
        }
    };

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

                {/* Email Input */}
                <View className="mb-4">
                    <Text className="text-base text-gray-700 mb-2">Phone no./ Email</Text>
                    <TextInput
                        className="bg-white p-3 rounded-lg border border-gray-300 text-gray-800"
                        placeholder=""
                        keyboardType="email-address"
                        autoCapitalize="none"
                        value={email}
                        onChangeText={setEmail}
                    />
                </View>

                {/* Password Input */}
                <View className="mb-6">
                    <Text className="text-base text-gray-700 mb-2">Password</Text>
                    <TextInput
                        className="bg-white p-3 rounded-lg border border-gray-300 text-gray-800" 
                        placeholder=""
                        secureTextEntry={true}
                        value={password}
                        onChangeText={setPassword}
                    />
                </View>
                <TouchableOpacity
                    className="bg-[#81C784] p-4 rounded-lg"
                    disabled={loading}
                    onPress={handleLogin}
                >
                    {loading ? (
                        <ActivityIndicator size="small" color="#fff" />
                    ) : (
                        <Text className="text-white text-center font-bold text-lg">Login</Text>
                    )}

                </TouchableOpacity>
            </View>

            <View className="flex-row justify-center items-center mt-8">
                <TouchableOpacity onPress={() => router.push({ pathname: '/register' })}>
                    <Text className="text-gray-600">Register Account</Text>
                </TouchableOpacity>
                <Text className="text-gray-400 mx-2 text-3xl font-light
                ">|</Text>
                <TouchableOpacity onPress={() => router.push({ pathname: '/forgotPassword' })}>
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
};
export default Login;