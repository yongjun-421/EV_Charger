import { View, Text, FlatList } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

// Data can be kept here or imported from another file
const NOTIFICATIONS = [
    {
        id: '1',
        type: 'charging',
        title: 'Charging Completed',
        message: 'Your charging session at Station X has ended.',
        time: '10:30 AM',
    },
    {
        id: '2',
        type: 'reservation',
        title: 'Reservation Confirmed',
        message: 'Your spot at Station Y is confirmed for 3:00 PM.',
        time: '11:00 AM',
    },
    {
        id: '3',
        type: 'account',
        title: 'Profile Updated',
        message: 'Your password was changed successfully.',
        time: '11:30 AM',
    },
    {
        id: '4',
        type: 'charging',
        title: 'Charging Started',
        message: 'A new charging session has begun.',
        time: '12:00 PM',
    },
    {
        id: '5',
        type: 'reservation',
        title: 'Reservation Reminder',
        message: 'Your reservation is in 15 minutes.',
        time: '12:45 PM',
    },
    {
        id: '6',
        type: 'charging',
        title: 'Charging Interrupted',
        message: 'Session was interrupted. Please check the connection.',
        time: '1:00 PM',
    },
];

// Configuration for icons and colors based on notification type
const NOTIFICATION_CONFIG = {
    charging: {
        icon: 'bolt',
        color: '#4CAF50', // green
    },
    reservation: {
        icon: 'date-range',
        color: '#FFB300', // yellow
    },
    account: {
        icon: 'account-circle',
        color: '#1E90FF', // blue
    },
};

const NotificationItem = ({ item }) => {
    const config = NOTIFICATION_CONFIG[item.type];
    const iconBgColor = config.color + '20';

    return (
        <View className="flex-row items-center bg-white p-4 rounded-xl shadow-sm border border-gray-300">
            <View 
                style={{ backgroundColor: iconBgColor }}
                className="w-12 h-12 rounded-full items-center justify-center mr-4"
            >
                <MaterialIcons name={config.icon} size={26} color={config.color} />
            </View>

            <View className="flex-1">
                <Text className="text-base font-bold text-gray-900">{item.title}</Text>
                <Text className="text-sm text-gray-600 mt-1">{item.message}</Text>
            </View>
            <Text className="text-xs text-gray-500 self-start ml-2">{item.time}</Text>
        </View>
    );
};

const NotificationList = () => {
    return (
        <View className="flex-1 bg-gray-100 p-4">
            <Text className="text-lg font-semibold text-gray-600 mb-4 px-2">Today</Text>
            <FlatList
                data={NOTIFICATIONS}
                renderItem={({ item }) => <NotificationItem item={item} />}
                keyExtractor={(item) => item.id}
                // Adds vertical spacing between items
                ItemSeparatorComponent={() => <View className="h-3" />}
            />
        </View>
    );
};

export default NotificationList;