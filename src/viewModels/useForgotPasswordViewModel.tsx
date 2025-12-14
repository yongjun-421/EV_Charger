import { useState } from 'react';
import { router } from 'expo-router';
import { ResetAuthService } from '../services/ResetAuthService';

export const useForgotPasswordViewModel = () => {
    const [email, setEmail] = useState('');
    const [otp, setOTP] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [sentOTP, setSentOTP] = useState(false);
    
    // Modal State
    const [modalVisible, setModalVisible] = useState(false);
    const [errorModalVisible, setErrorModalVisible] = useState(false);
    const [modalMessage, setModalMessage] = useState('');
    const [returnToLogin, setReturnToLogin] = useState(false);

    const handleRequestOTP = async () => {
        if (!email) {
            setModalMessage("Please enter your email address");
            setErrorModalVisible(true);
            return;
        }

        try {
            setLoading(true);
            const response = await ResetAuthService.requestOTP(email);

            console.log("Success:", response.data);
            setModalMessage("Check your email, We have sent you a code.");
            setModalVisible(true);
            setSentOTP(true);
        } catch (e) {
            if (e.response && e.response.status === 422) {
                const serverErrors = e.response.data.errors;
                if (serverErrors && serverErrors.email) {
                    setModalMessage(serverErrors.email[0]);
                } else {
                    setModalMessage("Validation failed. Please check your inputs.");
                }
                setErrorModalVisible(true);
            } else {
                setModalMessage("Could not connect to server.");
                setErrorModalVisible(true);
            }
        } finally {
            setLoading(false);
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
            await ResetAuthService.resetPassword(email, otp, newPassword);
            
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

    const handleSuccessDismiss = () => {
        setModalVisible(false);
        if(returnToLogin){
            router.push('/login');
        }
    };

    const closeErrorModal = () => setErrorModalVisible(false);
    const closeModal = () => setModalVisible(false);

    return {
        state: {
            email,
            otp,
            newPassword,
            confirmPassword,
            loading,
            sentOTP,
            modalVisible,
            errorModalVisible,
            modalMessage
        },
        actions: {
            setEmail,
            setOTP,
            setNewPassword,
            setConfirmPassword,
            handleRequestOTP,
            handleResetPassword,
            handleSuccessDismiss,
            closeErrorModal,
            closeModal
        }
    };
};