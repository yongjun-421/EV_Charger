import * as Location from 'expo-location';
import { AppState } from 'react-native';
import { chargingFixError, type ChargingFix } from '../models/ChargingProximity';

export async function readChargingFix(askPermission = true): Promise<ChargingFix> {
  if (AppState.currentState !== 'active') throw Error('Return to the app to check your location.');
  let permission = await Location.getForegroundPermissionsAsync();
  if (!permission.granted && askPermission && permission.canAskAgain) permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) throw Error('Allow location access in your phone settings to start charging.');
  if (!(await Location.hasServicesEnabledAsync())) throw Error('Turn on your phone location services to start charging.');
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const position = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High, mayShowUserSettingsDialog: false }),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error('Could not get your current location. Check GPS and try again.')), 15000); }),
    ]);
    const fix = { latitude: position.coords.latitude, longitude: position.coords.longitude,
      accuracy: position.coords.accuracy as number, timestamp: position.timestamp };
    if (AppState.currentState !== 'active') throw Error('Return to the app to check your location.');
    const error = chargingFixError(fix);
    if (error) throw Error(error);
    return fix;
  } finally { clearTimeout(timer); }
}
