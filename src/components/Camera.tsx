import App from 'App';
import { CameraView, CameraType, useCameraPermissions } from 'expo-camera';
import * as Linking from 'expo-linking';
import { useState, useRef, useEffect } from 'react';
import { Button, StyleSheet, Text, TouchableOpacity, View, Dimensions, AppState } from 'react-native';
const { width } = Dimensions.get('window');

export default function Camera() {
  const [facing, setFacing] = useState<CameraType>('back');
  const [permission, requestPermission] = useCameraPermissions();
  
  const qrLock = useRef(false);
  const appState = useRef(AppState.currentState);

  const [torchOn, setTorchOn] = useState(false);

  useEffect(() => {
    const subscription = AppState.addEventListener("change",(nextAppState) =>{
        if(
            appState.current.match(/inactive|background/) &&
            nextAppState === "active"
        ){
            qrLock.current = false
        }
        appState.current = nextAppState
    });
    return () => {
        subscription.remove();
    }
  },[]);

  if (!permission) {
    // Camera permissions are still loading.
    return <View />;
  }

  if (!permission.granted) {
    // Camera permissions are not granted yet.
    return (
      <View style={styles.container}>
        <Text style={styles.message}>We need your permission to show the camera</Text>
        <Button onPress={requestPermission} title="grant permission" />
      </View>
    );
  }

  function toggleCameraFacing() {
    setFacing(current => (current === 'back' ? 'front' : 'back'));
  }

  return (
    <View className="mt-14">
      <CameraView 
      style={styles.camera} 
      facing={facing} 
      className='w-80 h-80'
      onBarcodeScanned={({data}) =>{
        if(data && !qrLock.current){
            qrLock.current = true;
            setTimeout(async () =>{
                await Linking.openURL(data);
            }, 500);
        }
      }}
      enableTorch={torchOn}
      >
        {/* <View style={styles.buttonContainer}>
          <TouchableOpacity style={styles.button} onPress={toggleCameraFacing}>
            <Text style={styles.text}>Flip Camera</Text>
          </TouchableOpacity>
        </View> */}
      </CameraView>

      <TouchableOpacity className='mt-4 mb-14 items-center' onPress = {()=>setTorchOn(!torchOn)}>
        <Text>Flash</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {

  },
  message: {
    textAlign: 'center',
    paddingBottom: 10,
  },
  camera: {
    width: 300,
    height: 300,
    borderColor: '#4CAF50',
    borderWidth: 1
  },
  buttonContainer: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: 'transparent',
    margin: 64,
  },
  button: {
    flex: 1,
    alignSelf: 'flex-end',
    alignItems: 'center',
  },
  text: {
    fontSize: 24,
    fontWeight: 'bold',
    color: 'white',
  },
});
