import { CameraView, useCameraPermissions } from 'expo-camera';
import { useEffect, useRef, useState } from 'react';
import { Button, StyleSheet, Text, TouchableOpacity, View, Vibration } from 'react-native';

export default function Camera({ onReadCode, enabled = true }: { onReadCode: (code: string) => void; enabled?: boolean }) {
  const [permission, requestPermission] = useCameraPermissions();
  const [torchOn, setTorchOn] = useState(false);
  const lock = useRef(false);
  const active = useRef(enabled);
  active.current = enabled;
  const unlock = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    lock.current = false;
    return () => { if (unlock.current !== null) clearTimeout(unlock.current); };
  }, [enabled]);
  const scan = ({ data }: { data: string }) => {
    if (!active.current || !data || lock.current) return;
    lock.current = true;
    Vibration.vibrate(80);
    unlock.current = setTimeout(() => { lock.current = false; }, 2000);
    onReadCode(data);
  };
  return <View style={styles.container}>
    {!enabled || !permission ? <View style={styles.camera} /> : !permission.granted ? <View style={styles.camera}>
      <Text style={styles.message}>Allow camera access to scan a charger QR code. You can also enter its code below.</Text>
      <Button onPress={requestPermission} title="Allow camera access" />
    </View> : <>
      <CameraView style={styles.camera} facing="back" enableTorch={torchOn}
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={scan} />
      <TouchableOpacity accessibilityRole="button" onPress={() => setTorchOn(value => !value)} style={styles.flash}>
        <Text>{torchOn ? 'Flash off' : 'Flash on'}</Text>
      </TouchableOpacity>
    </>}
  </View>;
}

const styles = StyleSheet.create({
  container: { marginTop: 36, marginBottom: 16, alignItems: 'center' },
  camera: { width: 300, height: 300, borderColor: '#4CAF50', borderWidth: 1, justifyContent: 'center' },
  message: { textAlign: 'center', padding: 16 },
  flash: { padding: 14 },
});
