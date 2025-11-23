import { Linking, Platform, Alert, ActionSheetIOS } from 'react-native';

const handleExternalNavigation = (app, destination, origin = null) => {
  if (!destination) return;

  const originLatLng = origin ? `${origin.latitude},${origin.longitude}` : null;
  const destLatLng = `${destination.latitude},${destination.longitude}`;

  let url = '';

  if (app === 'google') {
    url = Platform.select({
      ios: `comgooglemaps://?saddr=${originLatLng}&daddr=${destLatLng}&directionsmode=driving`,
      android: `google.navigation:q=${destLatLng}` // origin ignored on Android
    });
  }

  if (app === 'waze') {
    // Waze ignores origin, always uses real-time location
    url = `waze://?ll=${destLatLng}&navigate=yes`;
  }

  Linking.canOpenURL(url).then(supported => {
    if (supported) {
      Linking.openURL(url);
    } else {
      const fallback = `https://www.google.com/maps/dir/?api=1${
        originLatLng ? `&origin=${originLatLng}` : ''
      }&destination=${destLatLng}`;
      Linking.openURL(fallback);
    }
  });
};

const showNavigationOptions = (destination, origin = null) => {
    if (Platform.OS === 'ios') {
        ActionSheetIOS.showActionSheetWithOptions(
            {
                options: ['Cancel', 'Google Maps', 'Waze'],
                cancelButtonIndex: 0,
            },
            (buttonIndex) => {
                if (buttonIndex === 1) handleExternalNavigation('google', destination, origin);
                if (buttonIndex === 2) handleExternalNavigation('waze', destination, origin);
            }
        );
    } else {
        Alert.alert(
            'Start Navigation',
            'Choose your preferred app',
            [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Google Maps', onPress: () => handleExternalNavigation('google', destination,origin) },
                { text: 'Waze', onPress: () => handleExternalNavigation('waze', destination, origin ) },
            ],
            { cancelable: true }
        );
    }
};

export { showNavigationOptions };