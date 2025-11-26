// import React, { useState } from 'react';
// import { View, KeyboardAvoidingView, Platform, ActivityIndicator, StyleSheet } from 'react-native';
// import { WebView } from 'react-native-webview';

// const Live_Chat = () => {
//   const [isLoading, setIsLoading] = useState(true);
//   const KEYBOARD_VERTICAL_OFFSET = 90;
//   const injectedJavaScript = `
//     window.Tawk_API = window.Tawk_API || {};
//     window.Tawk_API.onLoad = function() {
//       window.Tawk_API.setAttributes({
//         'name': 'jane',
//         'email': 'doe@gmail.com'
//       }, function(error) {
//         // You can handle errors here if needed
//         if (error) {
//           console.error('Error setting tawk.to attributes:', error);
//         }
//       });
//     };
//   `;
//   return (
//     <KeyboardAvoidingView
//       behavior={Platform.OS === "ios" ? "padding" : "height"}
//       keyboardVerticalOffset={KEYBOARD_VERTICAL_OFFSET}
//       style={{ flex: 1 }}
//     >
//       <View style={styles.container}>
//         <WebView
//           source={{ uri: 'https://tawk.to/chat/68861868670c54192a8b395a/1j15sum3h' }}
//           automaticallyAdjustContentInsets={false}
//           onLoadStart={() => setIsLoading(true)}
//           onLoadEnd={() => setIsLoading(false)}
//           injectedJavaScript={injectedJavaScript}
//           javaScriptEnabled={true} 
//         />
//         {isLoading && (
//           <ActivityIndicator
//             style={styles.loading}
//             size="large"
//             color="#0000ff"
//           />
//         )}
//       </View>
//     </KeyboardAvoidingView>
//   );
// }

// const styles = StyleSheet.create({
//   container: {
//     flex: 1,
//   },
//   loading: {
//     position: 'absolute',
//     left: 0,
//     right: 0,
//     top: 0,
//     bottom: 0,
//     alignItems: 'center',
//     justifyContent: 'center',
//   },
// });

// export default Live_Chat;

