import * as Location from 'expo-location';

// Resolve on Plan trip so the origin is not an old position from opening the form.
export async function currentTripOrigin() {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    const position = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High, mayShowUserSettingsDialog: false }),
      new Promise<never>((_, reject) => {
        timeout = setTimeout(() => reject(new Error('Could not get your current location. Check GPS and try again, or enter a starting address.')), 15000);
      }),
    ]);
    const { latitude, longitude, accuracy } = position.coords;
    if (!Number.isFinite(latitude) || Math.abs(latitude) > 90 || !Number.isFinite(longitude) || Math.abs(longitude) > 180
      || accuracy == null || !Number.isFinite(accuracy) || accuracy < 0 || accuracy > 50
      || !Number.isFinite(position.timestamp) || Date.now() - position.timestamp > 15000
      || position.timestamp > Date.now() + 5000) {
      throw new Error('Your GPS position is not accurate enough yet. Move to an open area and try again, or enter a starting address.');
    }
    return { latitude, longitude };
  } finally {
    clearTimeout(timeout);
  }
}
