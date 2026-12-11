import React from 'react';
import { View } from 'react-native';
import LocalMapDetails from './LocalMapDetails';

const ChargingStation = ({onPress, station}) => {
    return <View style={{ padding: 16, marginBottom: 12, borderWidth: 1, borderColor: '#DDD', borderRadius: 12, backgroundColor: 'white' }}>
        <LocalMapDetails station={station} onOpenDetails={onPress} />
    </View>;
}

export default ChargingStation;
