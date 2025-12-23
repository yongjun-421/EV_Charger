import React, { useCallback, useRef, useState, useMemo } from 'react';
import { View, Text, TouchableOpacity, Keyboard } from 'react-native';
import { useRouter, router } from 'expo-router';
import Camera from '~/components/Camera';
import {
  BottomSheetModal,
  BottomSheetView,
  BottomSheetModalProvider,
  BottomSheetTextInput,
  BottomSheetBackdrop
} from '@gorhom/bottom-sheet';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

const Qr = () => {
  const router = useRouter();

  const onCodeScanned = (data) => {
    console.log("Scanned:", data);

    // Extract ID if it's a URL, or use raw data
    let chargerId = data;
    if (data.includes('/')) {
      const parts = data.split('/');
      chargerId = parts[parts.length - 1];
    }

    // Navigate to Activate Screen
    navigateToActivate(chargerId);
  };

  const bottomSheetModalRef = useRef(null);
  const [manualCode, setManualCode] = useState('');
  const snapPoints = useMemo(() => ['50%'], []);
  const handlePresentModalPress = useCallback(() => {
    bottomSheetModalRef.current?.present();
  }, []);
  const handleSheetChanges = useCallback((index) => {
    if (index === -1) {
      Keyboard.dismiss();
      setManualCode('');
    }
  }, []);

  const navigateToActivate = (id) => {
    bottomSheetModalRef.current?.dismiss();
    router.push({
      pathname: '/activate',
      params: { chargerId: id }
    });
  };
  const handleInput = (text) => {
    setManualCode(text);
    if (text === 'CHARGER') {
      navigateToActivate('12');
      return;
    }

    // Handle this by code, currently is passing the charger id
    if (text.length === 7) {
      Keyboard.dismiss();
      navigateToActivate(text);
    }
  };
  const renderBackdrop = useCallback(
    (props) => (
      <BottomSheetBackdrop
        {...props}
        disappearsOnIndex={-1}
        appearsOnIndex={0}
        opacity={0.5}
      />
    ),
    []
  );


  return (
    <GestureHandlerRootView>
      <BottomSheetModalProvider>
        <View className="flex-1 items-center">
          <Camera onReadCode={onCodeScanned} />
          <TouchableOpacity
            onPress={handlePresentModalPress}
          >
            <Text>Can't Scan QR?</Text>
          </TouchableOpacity>

          <BottomSheetModal
            ref={bottomSheetModalRef}
            index={0}
            snapPoints={snapPoints}
            onChange={handleSheetChanges}
            backdropComponent={renderBackdrop}
            keyboardBlurBehavior="restore"
            android_keyboardInputMode="adjustResize"
            enableDynamicSizing={false}
          >
            <BottomSheetView className="flex-1 p-6"  >
              <Text className="text-2xl font-bold">Can't Scan QR?</Text>
              <Text className="text-gray-500 mb-2">
                Enter the code found on the charger.
              </Text>

              <BottomSheetTextInput
                value={manualCode}
                onChangeText={handleInput}
                placeholderTextColor="#9CA3AF"
                placeholder="e.g. ABC1234"
                className="w-full border border-gray-300 rounded-lg p-4 mb-4 text-lg"
                autoCapitalize="characters"
              />

              {/* <TouchableOpacity
                onPress={handleManualSubmit}
                style={{ backgroundColor: '#2563EB' }}
                className="w-full p-4 rounded-lg items-center"
              >
                <Text className="text-white font-bold text-lg">Activate</Text>
              </TouchableOpacity> */}

            </BottomSheetView>
          </BottomSheetModal>
        </View>
      </BottomSheetModalProvider>
    </GestureHandlerRootView>
  );
}

export default Qr;