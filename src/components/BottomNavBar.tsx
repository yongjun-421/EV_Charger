import React from 'react';
import { View, TouchableOpacity, Dimensions, StyleSheet } from 'react-native';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import Svg, { Path } from 'react-native-svg';
import { MaterialIcons } from '@expo/vector-icons';

const { width } = Dimensions.get('window');
const height = 70;
const fabRadius = 35;

const getPath = () => {
  const centerX = width / 2;
  const curveWidth = 100;
  const left = centerX - curveWidth / 2;
  const right = centerX + curveWidth / 2;
  //adjust here for bottom nav bar curve
  return `
    M0,0
    H${left}
    C${left + 9},-2 ${left - 1},42 ${centerX},43
    C${right - 0},42 ${right - 10},2 ${right},0
    H${width}
    V${height}
    H0
    Z
  `;
  //original value
    // M0,0
    // H${left}
    // C${left + 10},0 ${left + 15},40 ${centerX},40
    // C${right - 15},40 ${right - 10},0 ${right},0
    // H${width}
    // V${height}
    // H0
    // Z
};

export type MainTab = 'index' | 'map/map' | 'qr' | 'tripPlanner' | 'profile';
type BottomNavBarProperties = BottomTabBarProps | { activeTab: MainTab; onNavigate: (tab: MainTab) => void };

export default function BottomNavBar(props: BottomNavBarProperties) {
  if ('state' in props) {
    const route = props.state.routes[props.state.index];
    const tabStyle = StyleSheet.flatten(props.descriptors?.[route.key]?.options.tabBarStyle);
    if (tabStyle && typeof tabStyle === 'object' && 'display' in tabStyle && tabStyle.display === 'none') return null;
  }
  const activeIndex = 'state' in props ? props.state.index
    : (['index', 'map/map', 'qr', 'tripPlanner', 'profile'] as const).indexOf(props.activeTab);
  const navigate = (tab: MainTab) => {
    if ('navigation' in props) props.navigation.navigate(tab);
    else props.onNavigate(tab);
  };
  return (
    <View style={styles.container}>
      <Svg width={width} height={height} style={styles.svg}>
        <Path d={getPath()} fill="#81C784" />
      </Svg>

      <View style={styles.tabRow}>
        {/* Tab 1: Home */}
        <TouchableOpacity onPress={() => navigate('index')}>
          <MaterialIcons
            name="home"
            size={24}
            color={activeIndex === 0 ? '#212121' : 'gray'}
            className='mb-2'
          />
          <View className={`h-0.5 mb-1 ${activeIndex === 0 ? 'bg-[#212121]' : 'bg-transparent'}`}/>
        </TouchableOpacity>

        {/* Tab 2: Map */}
        <TouchableOpacity onPress={() => navigate('map/map')}>
          <MaterialIcons
            name="map"
            size={24}
            color={activeIndex === 1 || activeIndex === 5 ? '#212121' : 'gray'}
            className='mb-2'
          />
          
          <View className={`h-0.5 mb-1 ${activeIndex === 1 || activeIndex === 5 ? 'bg-[#212121]' : 'bg-transparent'}`}/>
        </TouchableOpacity>

        {/* Center FAB: QR */}
        <View style={styles.fabWrapper} className=''>
          <TouchableOpacity
            onPress={() => navigate('qr')}
            style={[
              styles.fab,
              { backgroundColor: activeIndex === 2 ? '#4CAF50' : '#4CAF50' },
            ]}
            className='align-items-center justify-center'
          >
            <MaterialIcons name="qr-code-scanner" size={46} color="#212121"/>
          </TouchableOpacity>
        </View>

        {/* Tab 4: Trip Planner */}
        <TouchableOpacity onPress={() => navigate('tripPlanner')}>
          <MaterialIcons
            name="calendar-month"
            size={24}
            color={activeIndex === 3 ? '#212121' : 'gray'}
            className='mb-2'
          />
          <View className={`h-0.5 mb-1 ${activeIndex === 3 ? 'bg-[#212121]' : 'bg-transparent'}`}/>
        </TouchableOpacity>

        {/* Tab 5: Profile */}
        <TouchableOpacity onPress={() => navigate('profile')}>
          <MaterialIcons
            name="account-circle"
            size={24}
            color={activeIndex === 4 ? '#212121' : 'gray'}
            className='mb-2'
          />
          <View className={`h-0.5 mb-1 ${activeIndex === 4 ? 'bg-[#212121]' : 'bg-transparent'}`}/>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 0,
    width,
    height,
  },
  svg: {
    position: 'absolute',
    bottom: 0,
  },
  tabRow: {
    flexDirection: 'row',
    height,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
  },
  fabWrapper: {
    position: 'relative',
    top: -25,
  },
  fab: {
    width: fabRadius * 2,
    height: fabRadius * 2,
    borderRadius: fabRadius,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    elevation: 3,
    marginBottom: 25,
  },
});
