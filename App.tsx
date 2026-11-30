import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { Inter_800ExtraBold } from '@expo-google-fonts/inter/800ExtraBold';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { DarkTheme, NavigationContainer, type LinkingOptions } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { initAds } from './src/ads';
import { TabBar } from './src/components/TabBar';
import { todayKey } from './src/dates';
import { initDb } from './src/db';
import type { RootStackParamList, TabParamList } from './src/navigation';
import { CalendarScreen } from './src/screens/CalendarScreen';
import { CaptureScreen } from './src/screens/CaptureScreen';
import { DayScreen } from './src/screens/DayScreen';
import { MontageScreen } from './src/screens/MontageScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { TodayScreen } from './src/screens/TodayScreen';
import { TrimScreen } from './src/screens/TrimScreen';
import { ensureDirs } from './src/storage';
import { colors } from './src/theme';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<TabParamList>();

/** URLs for the browser preview only (lets each screen be opened directly). */
const webLinking: LinkingOptions<RootStackParamList> | undefined =
  Platform.OS === 'web'
    ? {
        prefixes: [],
        config: {
          screens: {
            Tabs: { screens: { Today: '', Calendar: 'calendar', Montage: 'montage', Settings: 'settings' } },
            Capture: 'capture',
            Trim: 'trim',
            Day: 'day/:date',
          },
        },
      }
    : undefined;

const navTheme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: colors.bg, card: colors.surface, primary: colors.accent, text: colors.text, border: colors.stroke },
};

function Tabs() {
  return (
    <Tab.Navigator
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}
      tabBar={(props) => <TabBar {...props} onRecord={() => props.navigation.navigate('Capture', { date: todayKey() })} />}
    >
      <Tab.Screen name="Today" component={TodayScreen} />
      <Tab.Screen name="Calendar" component={CalendarScreen} />
      <Tab.Screen name="Montage" component={MontageScreen} />
      <Tab.Screen name="Settings" component={SettingsScreen} />
    </Tab.Navigator>
  );
}

export default function App() {
  const [ready, setReady] = useState(false);
  const [fontsLoaded] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold });

  useEffect(() => {
    (async () => {
      await initDb();
      await ensureDirs();
      setReady(true);
      // Consent + ads start after the UI is up so the app never waits on the network.
      initAds();
    })();
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      {!ready || !fontsLoaded ? (
        <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color={colors.accent} />
        </View>
      ) : (
        <NavigationContainer theme={navTheme} linking={webLinking}>
          <Stack.Navigator
            screenOptions={{
              headerStyle: { backgroundColor: colors.bg },
              headerTintColor: colors.text,
              contentStyle: { backgroundColor: colors.bg },
            }}
          >
            <Stack.Screen name="Tabs" component={Tabs} options={{ headerShown: false }} />
            <Stack.Screen name="Capture" component={CaptureScreen} options={{ headerShown: false, animation: 'fade' }} />
            <Stack.Screen name="Trim" component={TrimScreen} options={{ headerShown: false }} />
            <Stack.Screen name="Day" component={DayScreen} options={{ headerShown: false }} />
          </Stack.Navigator>
        </NavigationContainer>
      )}
    </SafeAreaProvider>
  );
}
