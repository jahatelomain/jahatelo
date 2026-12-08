import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { enableScreens } from 'react-native-screens';
import SplashScreen from '../screens/SplashScreen';
import AgeGateScreen from '../screens/AgeGateScreen';
import BottomTabs from './BottomTabs';
import MotelDetailScreen from '../screens/MotelDetailScreen';
import RegisterMotelScreen from '../screens/RegisterMotelScreen';
import LegalScreen from '../screens/LegalScreen';
import ContactScreen from '../screens/ContactScreen';
import CitySelectorScreen from '../screens/CitySelectorScreen';
import CityMotelsScreen from '../screens/CityMotelsScreen';
import SearchScreen from '../screens/SearchScreen';
import MotelListScreen from '../screens/MotelListScreen';
import MapScreen from '../screens/MapScreen';
import NearbyMotelsScreen from '../screens/NearbyMotelsScreen';
import LoginScreen from '../screens/LoginScreen';
import RegisterScreen from '../screens/RegisterScreen';
import NotificationPreferencesScreen from '../screens/NotificationPreferencesScreen';
import NotificationsScreen from '../screens/NotificationsScreen';
import PromoHistoryScreen from '../screens/PromoHistoryScreen';
import RecommendMotelScreen from '../screens/RecommendMotelScreen';
import ReportMotelScreen from '../screens/ReportMotelScreen';
import WhatsappOtpScreen from '../screens/WhatsappOtpScreen';
import ClubSubscriptionScreen from '../screens/ClubSubscriptionScreen';
import ClubGenerateCodeScreen from '../screens/ClubGenerateCodeScreen';

// iOS 26 + Fabric puede abortar al reciclar una pantalla nativa después del
// React Native Screens habilitado con Nueva Arquitectura activa.
// El workaround anterior (enableScreens(false)) ya no es necesario tras
// las correcciones de compatibilidad en react-native-screens 4.x + Fabric.
enableScreens(true);

const Stack = createNativeStackNavigator();

export default function RootNavigation() {
  return (
    <Stack.Navigator
      initialRouteName="Splash"
      screenOptions={{ headerShown: false }}
    >
      <Stack.Screen name="Splash" component={SplashScreen} />
      <Stack.Screen name="AgeGate" component={AgeGateScreen} />
      <Stack.Screen name="Main" component={BottomTabs} />
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="Register" component={RegisterScreen} />
      <Stack.Screen name="NotificationPreferences" component={NotificationPreferencesScreen} />
      <Stack.Screen name="Notifications" component={NotificationsScreen} />
      <Stack.Screen name="PromoHistory" component={PromoHistoryScreen} />
      <Stack.Screen name="Search" component={SearchScreen} />
      <Stack.Screen name="MotelList" component={MotelListScreen} />
      <Stack.Screen name="MotelDetail" component={MotelDetailScreen} />
      <Stack.Screen name="Map" component={MapScreen} />
      <Stack.Screen name="NearbyMotels" component={NearbyMotelsScreen} />
      <Stack.Screen name="RegisterMotel" component={RegisterMotelScreen} />
      <Stack.Screen name="RecommendMotel" component={RecommendMotelScreen} />
      <Stack.Screen name="ReportMotel" component={ReportMotelScreen} />
      <Stack.Screen name="Legal" component={LegalScreen} />
      <Stack.Screen name="Contact" component={ContactScreen} />
      <Stack.Screen name="CitySelector" component={CitySelectorScreen} />
      <Stack.Screen name="CityMotels" component={CityMotelsScreen} />
      <Stack.Screen name="WhatsappOtp" component={WhatsappOtpScreen} />
      <Stack.Screen name="ClubSubscription" component={ClubSubscriptionScreen} />
      <Stack.Screen name="ClubGenerateCode" component={ClubGenerateCodeScreen} />
    </Stack.Navigator>
  );
}
