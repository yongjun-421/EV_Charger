import { TurboModuleRegistry, type TurboModule } from 'react-native';

interface NativeClipboard extends TurboModule {
  setString(content: string): void;
}

export function copyReferralCode(value: unknown): void {
  if (typeof value !== 'string' || !value.trim() || value.length > 255 || /[\x00-\x1f\x7f]/.test(value)) {
    throw new Error('Your referral code is unavailable. Refresh and try again.');
  }
  // React Native 0.79.5 already ships this native module on Android and iOS.
  // Keep the adapter isolated so a future RN upgrade can replace it without changing the screen.
  const clipboard = TurboModuleRegistry.get<NativeClipboard>('Clipboard');
  if (!clipboard || typeof clipboard.setString !== 'function') {
    throw new Error('Copy is unavailable on this device. Press and hold your code to copy it.');
  }
  clipboard.setString(value.trim());
}
