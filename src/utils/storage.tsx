import AsyncStorage from '@react-native-async-storage/async-storage';

export const storeData = async (key, value) => {
  try {
    const jsonValue = JSON.stringify(value);
    await AsyncStorage.setItem(key, jsonValue);
  } catch (e) {
    // saving error
    console.error('Error storing data in AsyncStorage', e);
  }
};

export const getData = async (key) => {
  try {
    const jsonValue = await AsyncStorage.getItem(key);
    return jsonValue != null ? JSON.parse(jsonValue) : null;
  } catch (e) {
    // error reading value
    console.error('Error retrieving data from AsyncStorage', e);
  }
};

export const removeData = async (key) => {
  try {
    await AsyncStorage.removeItem(key);
  } catch (e) {
    // remove error
    console.error('Error removing data from AsyncStorage', e);
  }
};

const NOTIFICATION_KEY = 'user_notifications';

export const saveNotification = async (remoteMessage) => {
  try {
    const existingNotifications = await getNotifications();

    const newId = remoteMessage.messageId;

    const isDuplicate = existingNotifications.some(item => item.id === newId);
    if (isDuplicate) {
      console.log("Notification already saved, skipping.");
      return;
    }

    const rawType = remoteMessage.data?.type;

    const validTypes = ['charging', 'reservation', 'account'];
    const type = validTypes.includes(rawType) ? rawType : 'account';

    const sentTime = remoteMessage.sentTime || Date.now();
    const formattedTime = new Date(sentTime).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit'
    });

    const formattedItem = {
      id: newId,
      type: type,
      title: remoteMessage.notification?.title || 'New Notification',
      message: remoteMessage.notification?.body || '',
      time: formattedTime,
    };

    console.log("Saving Item:", formattedItem);

    const updatedList = [formattedItem, ...existingNotifications];

    if (updatedList.length > 20) {
      updatedList.length = 20;
    }

    await AsyncStorage.setItem(NOTIFICATION_KEY, JSON.stringify(updatedList));
    return updatedList;

  } catch (e) {
    console.error("Error saving notification", e);
  }
};

export const getNotifications = async () => {
  try {
    const jsonValue = await AsyncStorage.getItem(NOTIFICATION_KEY);
    return jsonValue != null ? JSON.parse(jsonValue) : [];
  } catch (e) {
    return [];
  }
};