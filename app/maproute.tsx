import React, { useRef, useState, useEffect, useMemo } from 'react';
import { View, Text, TouchableOpacity, Dimensions } from 'react-native';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import { MaterialIcons, FontAwesome5 } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

const { width, height } = Dimensions.get('window');

// 1. PASTE YOUR API STRING HERE FOR TESTING
const TEST_POLYLINE_STRING = "e`nR{}xkRGE_@f@_Az@i@d@sAlB_ArBMb@In@WlCQrAI\\s@hAkA`BvCtDlI`L~AvBdCzCnCzD`CfDZj@Z`@`@^j@XlEvAl@Nz@HlAHx@Ax@MfAUxAQj@CZ?hAL`@FvA^hDpAnDbArC|@jCx@zA`@bBd@n@B`CC~CHjCRfAPt@PVBXAVCLAJKXMFCPS^i@j@uA\\eANy@RwABKLo@HKHoBLeAn@kG`@iDf@mDl@aEVaARe@dA_Ch@_A|@}A`@k@b@i@`AmA`CsCtAeBbEkFtBgCdCcDdAkA^[FEd@]nAq@z@e@dB}@zAo@|BkAb@Wb@a@n@y@d@{@N]ZuA^kB\\iA`@}@PUPS~@y@n@]z@[l@WlCy@`AU|@Y|@WhBc@fIiBb@IfEcAhFaBn@UnAq@dDmArAe@h@Kr@KN?dAEbC@|@CbBAn@ELOB?PChBGtCEzACz@@^DFDf@JtAVQh@Or@C`@@RFb@b@dB|@~D`@|AJd@RxAC|@UjAkAbEgAjDOt@Uh@Ol@Cj@HtBJvCFb@CLB`@HzA?LKJADDr@";
// 2. HELPER FUNCTION: Decodes the string into [{latitude, longitude}]
const decodePolyline = (t, e = 5) => {
    let points = [];
    let index = 0, len = t.length;
    let lat = 0, lng = 0;

    while (index < len) {
        let b, shift = 0, result = 0;
        do {
            b = t.charCodeAt(index++) - 63;
            result |= (b & 0x1f) << shift;
            shift += 5;
        } while (b >= 0x20);
        let dlat = ((result & 1) ? ~(result >> 1) : (result >> 1));
        lat += dlat;

        shift = 0;
        result = 0;
        do {
            b = t.charCodeAt(index++) - 63;
            result |= (b & 0x1f) << shift;
            shift += 5;
        } while (b >= 0x20);
        let dlng = ((result & 1) ? ~(result >> 1) : (result >> 1));
        lng += dlng;

        points.push({
            latitude: (lat / Math.pow(10, e)),
            longitude: (lng / Math.pow(10, e))
        });
    }
    return points;
};

export default function RouteScreen() {
  const router = useRouter();
  const mapRef = useRef(null);
  const [isSaved, setIsSaved] = useState(false);

  // 3. PREPARE DATA: Decode string and extract Start/End
  const routeData = useMemo(() => {
    const decodedPoints = decodePolyline(TEST_POLYLINE_STRING);
    
    if (!decodedPoints.length) return null;

    return {
      path: decodedPoints,
      // The Start is the first point in the array
      origin: decodedPoints[0], 
      // The End is the last point in the array
      destination: decodedPoints[decodedPoints.length - 1] 
    };
  }, []);

  // Function to fit map to route
  const fitToCoordinates = () => {
    if (routeData?.path && mapRef.current) {
      mapRef.current.fitToCoordinates(routeData.path, {
        edgePadding: { top: 100, right: 50, bottom: 300, left: 50 },
        animated: true,
      });
    }
  };

  const handleSaveTrip = () => {
    setIsSaved(!isSaved);
  };

  if (!routeData) return <View className="flex-1 center justify-center items-center"><Text>Invalid Polyline Data</Text></View>;

  return (
    <View className="flex-1 bg-white">
      
      {/* 1. THE MAP BACKGROUND */}
      <MapView
        ref={mapRef}
        provider={PROVIDER_GOOGLE}
        style={{ width: width, height: height }}
        initialRegion={{
          ...routeData.origin, // Start map at the origin
          latitudeDelta: 0.02,
          longitudeDelta: 0.02,
        }}
        onMapReady={fitToCoordinates}
      >
        {/* AUTOMATIC START MARKER */}
        <Marker coordinate={routeData.origin} title="Start Location">
          <View className="bg-white p-2 rounded-full border border-gray-300 shadow-sm">
             <FontAwesome5 name="map-marker-alt" size={14} color="#2196F3" />
          </View>
        </Marker>
        
        {/* AUTOMATIC END MARKER */}
        <Marker coordinate={routeData.destination} title="Pavilion KL (DC Fast)">
           <View className="bg-white p-2 rounded-full border border-gray-300 shadow-sm">
             <FontAwesome5 name="flag-checkered" size={14} color="#F44336" />
          </View>
        </Marker>

        {/* THE DECODED ROUTE */}
        <Polyline
          coordinates={routeData.path}
          strokeColor="#4285F4" // Google Maps Blue
          strokeWidth={5}
        />
      </MapView>

      <SafeAreaView className="absolute top-6 left-0 right-0 z-10 px-4">
        <View className="flex-row items-center justify-between">
          <TouchableOpacity 
            onPress={() => router.back()} 
            className="w-10 h-10 bg-white rounded-full items-center justify-center shadow-lg"
          >
            <MaterialIcons name="arrow-back" size={24} color="#374151" />
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      <View className="absolute bottom-0 left-0 right-0 bg-white rounded-t-3xl shadow-2xl pb-8">
        
        {/* Drag Handle Indicator */}
        <View className="items-center pt-3">
          <View className="w-12 h-1.5 bg-gray-300 rounded-full" />
        </View>

        <View className="px-6 pt-4">
          
          {/* Route Summary Header */}
          <View className="flex-row justify-between items-end border-b border-gray-100 pb-4 mb-4">
            <View>
              <Text className="text-gray-500 text-sm font-medium">Est. Drive Time</Text>
              <View className="flex-row items-baseline mt-1">
                {/* Hardcoded from your JSON for demo, you can pass this as props later */}
                <Text className="text-3xl font-bold text-gray-800">13</Text>
                <Text className="text-lg font-semibold text-gray-600 ml-1">min</Text>
              </View>
            </View>
            <View>
              <Text className="text-gray-500 text-sm font-medium">Charging Time</Text>
              <View className="flex-row items-baseline mt-1">
                <Text className="text-3xl font-bold text-gray-800">16</Text>
                 <Text className="text-lg font-semibold text-gray-600 ml-1">min</Text>
              </View>
            </View>
            <View>
              <Text className="text-gray-500 text-sm font-medium">Charger Power</Text>
              <View className="flex-row items-baseline mt-1">
                <Text className="text-3xl font-bold text-gray-800">150</Text>
                <Text className="text-lg font-semibold text-gray-600 ml-1">kW</Text>
              </View>
            </View>
          </View>

          {/* Action Buttons */}
          <View className="flex-row gap-4">
            {/* Save Trip Button */}
            <TouchableOpacity 
              onPress={handleSaveTrip}
              className={`flex-1 flex-row items-center justify-center py-4 rounded-xl border-2 ${isSaved ? 'bg-gray-100 border-gray-100' : 'bg-white border-[#81C784]'}`}
            >
              <MaterialIcons 
                name={isSaved ? "bookmark" : "bookmark-border"} 
                size={22} 
                color={isSaved ? "#9CA3AF" : "#81C784"} 
              />
              <Text className={`font-bold ml-2 ${isSaved ? 'text-gray-500' : 'text-[#81C784]'}`}>
                {isSaved ? "Saved" : "Save Trip"}
              </Text>
            </TouchableOpacity>

            {/* Start Navigation Button */}
            <TouchableOpacity className="flex-1 flex-row items-center justify-center bg-[#81C784] py-4 rounded-xl shadow-md border-2 border-[#81C784]">
              <FontAwesome5 name="location-arrow" size={18} color="white" />
              <Text className="text-white font-bold ml-2 text-lg">Start</Text>
            </TouchableOpacity>
          </View>

        </View>
      </View>
    </View>
  );
}