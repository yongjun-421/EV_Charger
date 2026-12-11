import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Keyboard, Text, TouchableOpacity, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import Camera from '~/components/Camera';
import { useAuth } from '~/context/AuthContext';
import { useChargerScanner } from '~/viewModels/useChargerScanner';
import { BottomSheetModal, BottomSheetView, BottomSheetModalProvider, BottomSheetTextInput, BottomSheetBackdrop } from '@gorhom/bottom-sheet';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

export default function Qr() {
  const { token } = useAuth();
  const focused = useIsFocused();
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const listener = AppState.addEventListener('change', value => setForeground(value === 'active'));
    return () => listener.remove();
  }, []);
  const scanner = useChargerScanner(token, focused && foreground);
  const sheet = useRef<BottomSheetModal>(null);
  const [manualCode, setManualCode] = useState('');
  const [manualOpen, setManualOpen] = useState(false);
  const snapPoints = useMemo(() => ['55%'], []);
  const backdrop = useCallback(props => <BottomSheetBackdrop {...props} disappearsOnIndex={-1} appearsOnIndex={0} opacity={0.5} />, []);
  const submit = () => {
    Keyboard.dismiss();
    sheet.current?.dismiss();
    void scanner.open(manualCode);
  };
  return <GestureHandlerRootView style={{ flex: 1 }}>
    <BottomSheetModalProvider>
      <View className="flex-1 items-center bg-white px-5">
        <Camera enabled={focused && foreground && !manualOpen && !scanner.busy && !scanner.error} onReadCode={value => void scanner.open(value)} />
        <Text className="text-center text-gray-600 mb-3">Scan a local charger or an FYP simulated partner charger.</Text>
        {scanner.busy && <View accessibilityLiveRegion="polite" className="items-center mb-3"><ActivityIndicator color="#25632B" /><Text>Opening charger…</Text></View>}
        {!!scanner.error && <Text accessibilityLiveRegion="polite" className="text-amber-800 mb-3 text-center">{scanner.error}</Text>}
        {!!scanner.error && <TouchableOpacity accessibilityRole="button" onPress={scanner.reset} className="rounded-xl border border-gray-300 px-6 py-3 mb-3">
          <Text>Scan again</Text>
        </TouchableOpacity>}
        <TouchableOpacity accessibilityRole="button" disabled={scanner.busy}
          onPress={() => { setManualOpen(true); sheet.current?.present(); }} className="rounded-xl bg-green-100 px-6 py-3">
          <Text className="text-green-900 font-semibold">Enter charger code</Text>
        </TouchableOpacity>
        <BottomSheetModal ref={sheet} index={0} snapPoints={snapPoints} backdropComponent={backdrop}
          onChange={index => { if (index === -1) { Keyboard.dismiss(); setManualOpen(false); } }}
          keyboardBlurBehavior="restore" android_keyboardInputMode="adjustResize" enableDynamicSizing={false}>
          <BottomSheetView className="p-6">
            <Text className="text-2xl font-bold mb-2">Enter charger code</Text>
            <Text className="text-gray-600 mb-3">Use the local charger number or the full code printed below a simulated QR label.</Text>
            <BottomSheetTextInput value={manualCode} onChangeText={setManualCode} maxLength={512}
              autoCapitalize="none" autoCorrect={false} returnKeyType="go" onSubmitEditing={submit}
              accessibilityLabel="Charger code" placeholder="Charger number or FYP-OCPI:…"
              className="border border-gray-300 rounded-lg p-4 mb-4" />
            <TouchableOpacity accessibilityRole="button" disabled={scanner.busy || !manualCode.trim()}
              onPress={submit} className="rounded-xl bg-[#25632B] p-4 items-center">
              <Text className="text-white font-bold">Open charger</Text>
            </TouchableOpacity>
          </BottomSheetView>
        </BottomSheetModal>
      </View>
    </BottomSheetModalProvider>
  </GestureHandlerRootView>;
}
