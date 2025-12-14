import React from 'react';
import { Text, SafeAreaView, View, TextInput, TouchableOpacity, ActivityIndicator } from 'react-native';
import PopUpModal from '~/components/Modal/PopUpModal';
import { useForgotPasswordViewModel } from '~/viewModels/useForgotPasswordViewModel';

const ForgotPassword = () => {
    const { state, actions } = useForgotPasswordViewModel();
    const { 
        email, otp, newPassword, confirmPassword, 
        loading, sentOTP, modalVisible, errorModalVisible, modalMessage 
    } = state;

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
                                onChangeText={actions.setEmail}
                            />
                        </View>

                        <TouchableOpacity
                            className="bg-[#81C784] p-4 rounded-lg"
                            onPress={actions.handleRequestOTP}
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
                                onChangeText={actions.setOTP}
                            />
                            <Text className="text-base text-gray-700 mb-2 font-semibold">New Password</Text>
                            <TextInput
                                className="bg-white p-4 rounded-lg border border-gray-300"
                                placeholder=""
                                secureTextEntry={true}
                                autoCapitalize="none"
                                value={newPassword}
                                onChangeText={actions.setNewPassword}
                            />
                            <Text className="text-base text-gray-700 mb-2 font-semibold">Confrim Password</Text>
                            <TextInput
                                className="bg-white p-4 rounded-lg border border-gray-300"
                                placeholder=""
                                secureTextEntry={true}
                                autoCapitalize="none"
                                value={confirmPassword}
                                onChangeText={actions.setConfirmPassword}
                            />
                        </View>

                        <TouchableOpacity
                            className="bg-[#81C784] p-4 rounded-lg"
                            onPress={actions.handleResetPassword}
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
                closeModal={actions.closeModal}
                action={actions.handleSuccessDismiss}
                header="Success"
                text={modalMessage}
                buttonText="Close"
                buttonColor="#4CAF50"
                icon="check-circle"
                color="#4CAF50"
            />

            <PopUpModal
                showModal={errorModalVisible}
                closeModal={actions.closeErrorModal}
                action={actions.closeErrorModal}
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