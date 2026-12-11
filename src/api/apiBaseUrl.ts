const fallbackUrl = 'http://192.168.100.239:8000/api/mobile';

export function resolveApiBaseUrl(hostUri?: string | null, configuredUrl?: string): string {
  const configured = configuredUrl?.trim();
  if (configured) {
    if (!/^https?:\/\/[^\s/]+(?:\/[^\s]*)?$/.test(configured)) throw Error('EXPO_PUBLIC_API_URL must be an HTTP or HTTPS URL.');
    return configured.replace(/\/+$/, '');
  }
  const host = hostUri?.replace(/^https?:\/\//, '').split(/[/:]/)[0];
  const parts = host?.split('.').map(Number);
  if (host && /^\d+\.\d+\.\d+\.\d+$/.test(host) && parts?.every(part => Number.isInteger(part) && part >= 0 && part <= 255)) {
    const [a, b] = parts;
    // Follow Expo's LAN address when DHCP assigns the computer a different IP.
    // A public Expo tunnel only forwards Metro, so it must not become the API host.
    if (a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31)) {
      return `http://${host}:8000/api/mobile`;
    }
  }
  return fallbackUrl;
}
