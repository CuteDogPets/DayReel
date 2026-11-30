import { Ionicons } from '@expo/vector-icons';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, gradients } from '../theme';
import type { IconName } from './ui';

const LABELS: Record<string, string> = { Settings: 'Profile' };

const ICONS: Record<string, [IconName, IconName]> = {
  Today: ['home', 'home-outline'],
  Calendar: ['calendar', 'calendar-outline'],
  Montage: ['film', 'film-outline'],
  Settings: ['person-circle', 'person-circle-outline'],
};

/** Floating, blurred tab bar with a raised record button in the middle. */
export function TabBar({ state, navigation, onRecord }: BottomTabBarProps & { onRecord: () => void }) {
  const insets = useSafeAreaInsets();
  const routes = state.routes;
  const half = Math.ceil(routes.length / 2);

  const renderTab = (index: number) => {
    const route = routes[index];
    const focused = state.index === index;
    const [on, off] = ICONS[route.name] ?? ['ellipse', 'ellipse-outline'];
    return (
      <Pressable
        key={route.key}
        accessibilityRole="button"
        accessibilityLabel={route.name}
        onPress={() => {
          const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!focused && !event.defaultPrevented) navigation.navigate(route.name);
        }}
        style={styles.tab}
      >
        <Ionicons name={focused ? on : off} size={23} color={focused ? colors.text : colors.muted} />
        <Text style={[styles.tabLabel, focused && { color: colors.text }]}>{LABELS[route.name] ?? route.name}</Text>
      </Pressable>
    );
  };

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: Math.max(insets.bottom, 12) }]}>
      <View style={styles.bar}>
        {Platform.OS === 'ios' ? (
          <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFill} />
        ) : null}
        {routes.slice(0, half).map((_, i) => renderTab(i))}
        <View style={styles.fabSlot}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Record today"
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
              onRecord();
            }}
            style={({ pressed }) => [{ transform: [{ scale: pressed ? 0.94 : 1 }] }]}
          >
            <LinearGradient colors={gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.fab}>
              <Ionicons name="videocam" size={24} color="#fff" />
            </LinearGradient>
          </Pressable>
        </View>
        {routes.slice(half).map((_, i) => renderTab(i + half))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 70,
    alignSelf: 'stretch',
    borderRadius: 28,
    overflow: 'hidden',
    backgroundColor: Platform.OS === 'ios' ? 'rgba(20,20,24,0.55)' : 'rgba(24,24,30,0.97)',
    borderWidth: 1,
    borderColor: colors.strokeStrong,
    paddingHorizontal: 6,
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', height: '100%' },
  tabLabel: { fontFamily: fonts.medium, fontSize: 10.5, color: colors.muted, marginTop: 3 },
  fabSlot: { width: 72, alignItems: 'center' },
  fab: { width: 54, height: 54, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
