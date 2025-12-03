import React, { useState } from 'react';
import { Text, SafeAreaView, Button, Pressable, View, Image, TextInput, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import apiClient from '~/api/client';
import PopUpModal from '~/components/Modal/PopUpModal';
import { router } from 'expo-router';
const GOOGLE_LOGO = 'https://www.gstatic.com/marketing-cms/assets/images/d5/dc/cfe9ce8b4425b410b49b7f2dd3f3/g.webp=s96-fcrop64=1,00000000ffffffff-rw'

const ForgotPassword = () => {
    const [email, setEmail] = useState('');
    const [otp, setOTP] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [sentOTP, setSentOTP] = useState(false);
    const [modalVisible, setModalVisible] = useState(false);
    const [errorModalVisible, setErrorModalVisible] = useState(false);
    const [modalMessage, setModalMessage] = useState('');
    const [returnToLogin, setReturnToLogin] = useState(false);
    const closeErrorModal = () => setErrorModalVisible(false);
    const closeModal = () => setModalVisible(false);
    const handleRequestOTP = async () => {
        if (!email) {
            setModalMessage("Please enter your email address");
            setErrorModalVisible(true);
            return;
        }

        try {
            setLoading(true);
            const response = await apiClient.post('/auth/forgot-password', { email: email });

            console.log("Success:", response.data);
            setModalMessage("Check your email, We have sent you a code.");
            setModalVisible(true);
            setSentOTP(true);
        } catch (e) {
            setLoading(false);

            if (e.response && e.response.status === 422) {
                const serverErrors = e.response.data.errors;
                if (serverErrors && serverErrors.email) {
                    setModalMessage(serverErrors.email[0]);
                    setErrorModalVisible(true);
                } else {
                    setModalMessage("Validation failed. Please check your inputs.");
                    setErrorModalVisible(true);
                }
            } else {
                setModalMessage("Could not connect to server.");
                setErrorModalVisible(true);
            }
        } finally {
            setLoading(false);
        }
    };

    const handleSuccessDismiss = () => {
        setModalVisible(false);
        if(returnToLogin){
            router.push('/login');
        }
    };

    const handleResetPassword = async () => {
        console.log("Resetting password with:", { email, otp, newPassword, confirmPassword });
        if (newPassword != confirmPassword) {
            setModalMessage("Passwords do not match.");
            setErrorModalVisible(true);
            return;
        }
        try {
            setLoading(true);
            const response = await apiClient.post('/auth/reset-password', {
                email,
                otp,
                password: newPassword,
            });
            setReturnToLogin(true);
            setModalVisible(true);
            setModalMessage("Your password has been successfully reset.");
        } catch (e) {
            const errorMessage = e.response?.data?.message || "Could not reset password.";
            setModalMessage(errorMessage);
            setErrorModalVisible(true);
        } finally {
            setLoading(false);
        }
    };

    return (
        <SafeAreaView className='flex-1 bg-gray-100 justify-center p-2'>
            <View className="px-8">
                {!sentOTP ? (
                    <>
                        <Text className='mb-16 text-center text-lg'>Please enter your email to continue</Text>
                        <View className="mb-12">
                            <Text className="text-base text-gray-700 mb-2 font-semibold">Email</Text>
                            <TextInput
                                className="bg-white p-4 rounded-lg border border-gray-300"
                                placeholder=""
                                keyboardType="email-address"
                                autoCapitalize="none"
                                value={email}
                                onChangeText={setEmail}
                            />
                        </View>

                        <TouchableOpacity
                            className="bg-[#81C784] p-4 rounded-lg"
                            onPress={() => handleRequestOTP()}
                            disabled={loading}
                        >
                            {loading ? (
                                <ActivityIndicator size="small" color="#FFFFFF" />
                            ) : (
                                <Text className="text-white text-center font-semibold text-lg">Get OTP</Text>
                            )
                            }

                        </TouchableOpacity>
                    </>
                ) : (
                    <>
                        <Text className='mb-16 text-center text-lg'>Please enter your new password</Text>
                        <View className="mb-12">
                            <Text className="text-base text-gray-700 mb-2 font-semibold">OTP</Text>
                            <TextInput
                                className="bg-white p-4 rounded-lg border border-gray-300"
                                placeholder=""
                                keyboardType="email-address"
                                autoCapitalize="none"
                                value={otp}
                                onChangeText={setOTP}
                            />
                            <Text className="text-base text-gray-700 mb-2 font-semibold">New Password</Text>
                            <TextInput
                                className="bg-white p-4 rounded-lg border border-gray-300"
                                placeholder=""
                                secureTextEntry={true}
                                autoCapitalize="none"
                                value={newPassword}
                                onChangeText={setNewPassword}
                            />
                            <Text className="text-base text-gray-700 mb-2 font-semibold">Confrim Password</Text>
                            <TextInput
                                className="bg-white p-4 rounded-lg border border-gray-300"
                                placeholder=""
                                secureTextEntry={true}
                                autoCapitalize="none"
                                value={confirmPassword}
                                onChangeText={setConfirmPassword}
                            />
                        </View>

                        <TouchableOpacity
                            className="bg-[#81C784] p-4 rounded-lg"
                            onPress={() => handleResetPassword()}
                            disabled={loading}
                        >
                            {loading ? (
                                <ActivityIndicator size="small" color="#FFFFFF" />
                            ) : (
                                <Text className="text-white text-center font-semibold text-lg">Reset Password</Text>
                            )}
                        </TouchableOpacity>
                    </>
                )}

            </View>
            
            <PopUpModal
                showModal={modalVisible}
                closeModal={closeModal}
                action={handleSuccessDismiss}
                header="Success"
                text={modalMessage}
                buttonText="Close"
                buttonColor="#4CAF50"
                icon="check-circle"
                color="#4CAF50"
            />

            <PopUpModal
                showModal={errorModalVisible}
                closeModal={closeErrorModal}
                action={closeErrorModal}
                header="Error"
                text={modalMessage}
                buttonText="OK"
                buttonColor="#F44336"
                icon="error-outline"
                color="#F44336"
            />


        </SafeAreaView>
    );

}

export default ForgotPassword;