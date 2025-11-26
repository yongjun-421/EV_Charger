import { Linking, Platform, Alert, ActionSheetIOS } from 'react-native';

const handleExternalNavigation = (app, destination, origin = null, waypoint = null) => {
  if (!destination) return;

  const toLatLngStr = (coord) => `${coord.latitude},${coord.longitude}`;

  const destStr = toLatLngStr(destination);
  const originStr = origin ? toLatLngStr(origin) : null;
  const waypointStr = waypoint ? toLatLngStr(waypoint) : null;

  let url = '';

  if (app === 'google') {
    const baseUrl = 'https://www.google.com/maps/dir/?api=1';
    
    url = `${baseUrl}&destination=${destStr}&travelmode=driving`;

    if (originStr) {
      url += `&origin=${originStr}`;
    }

    if (waypointStr) {
      url += `&waypoints=${waypointStr}`;
    }

  } else if (app === 'waze') {
    if(origin || waypoint){
      Alert.alert('Multiple waypoint not supported', 
        'Multiple waypoint not supported in the Waze navigation. For fully guided navigation, please follow Google Maps.');
        
        return;
    }
    url = `waze://?ll=${destStr}&navigate=yes`;
  }

  // Execute
  Linking.canOpenURL(url).then(supported => {
    if (supported) {
      Linking.openURL(url);
    } else {
      console.warn(`Cannot open ${app} URL scheme`);
      if (app === 'waze') {
         const browserFallback = `https://www.waze.com/ul?ll=${destStr}&navigate=yes`;
         Linking.openURL(browserFallback);
      }
    }
  }).catch(err => console.error('An error occurred', err));
};

const showNavigationOptions = (destination, origin = null, waypoint = null) => {
    if (Platform.OS === 'ios') {
        ActionSheetIOS.showActionSheetWithOptions(
            {
                options: ['Cancel', 'Google Maps', 'Waze'],
                cancelButtonIndex: 0,
            },
            (buttonIndex) => {
                if (buttonIndex === 1) handleExternalNavigation('google', destination, origin, waypoint);
                if (buttonIndex === 2) handleExternalNavigation('waze', destination, origin, waypoint);
            }
        );
    } else {
        Alert.alert(
            'Start Navigation',
            'Choose your preferred app',
            [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Google Maps', onPress: () => handleExternalNavigation('google', destination,origin, waypoint) },
                { text: 'Waze', onPress: () => handleExternalNavigation('waze', destination, origin, waypoint) },
            ],
            { cancelable: true }
        );
    }
};

export { showNavigationOptions };