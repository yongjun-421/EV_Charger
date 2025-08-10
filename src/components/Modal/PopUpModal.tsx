import { View, Text, Alert, Modal, Pressable } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import Button from '../Button';

const PopUpModal = ({ showModal, closeModal, header, text, action, color, buttonText, buttonColor , icon }) => {
    return (
        <Modal
            animationType="slide"
            transparent={true}
            visible={showModal}
            onRequestClose={() => {
                Alert.alert('Modal has been closed.');
                closeModal();
            }}>
            <View className='flex-1 justify-center items-center m-8'>
                <View className='w-full flex bg-[#F5F5F5] rounded-xl shadow-xl p-4 m-4 border border-gray-300'>
                    <View className='flex ml-auto '>
                        <Pressable onPress={() => closeModal()}>
                            <MaterialIcons name="close" size={24} color="rgba(0,0,0,0.5)" />
                        </Pressable>
                    </View>
                    <View className='flex justify-center items-center'>
                        <MaterialIcons name={icon || "help"} size={128} color={`${color || "#FFB300"}`} />
                        <Text className={`font-semibold mb-2 text-2xl text-[${color || "#FFB300"}]`}>{header}</Text>
                        <Text className=' mb-2 text-sm'>{text}</Text>
                        <Button title={buttonText || 'Close'} onPress={action} className={`w-[60%] mt-16 rounded-lg bg-[${buttonColor || "#F44336"}]`} />
                    </View>
                </View>
            </View>
        </Modal>
    );
}

export default PopUpModal;