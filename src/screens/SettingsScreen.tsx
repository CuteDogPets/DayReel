import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import Constants from 'expo-constants';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { openPrivacyOptions } from '../ads';
import type { IconName } from '../components/ui';
import { applyReminder, getReminder, type ReminderSettings } from '../notifications';
import { getStreakInfo, type StreakInfo } from '../streak';
import { colors, fonts, gradients, radius, TAB_BAR_SPACE, type } from '../theme';

const pad = (n: number) => String(n).padStart(2, '0');

function to12h(h: number, m: number) {
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hh = h % 12 === 0 ? 12 : h % 12;
  return `${hh}:${pad(m)} ${suffix}`;
}

function Row({
  icon,
  tint,
  title,
  subtitle,
  right,
  onPress,
  last,
}: {
  icon: IconName;
  tint: string;
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  onPress?: () => void;
  last?: boolean;
}) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surface2 }]}>
      <View style={[styles.rowIcon, { backgroundColor: tint + '24' }]}>
        <Ionicons name={icon} size={18} color={tint} />
      </View>
      <View style={[styles.rowBody, !last && styles.rowDivider]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.rowTitle}>{title}</Text>
          {subtitle ? <Text style={styles.rowSub}>{subtitle}</Text> : null}
        </View>
        {right ?? (onPress ? <Ionicons name="chevron-forward" size={18} color={colors.muted} /> : null)}
      </View>
    </Pressable>
  );
}

export function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const [reminder, setReminder] = useState<ReminderSettings | null>(null);
  const [stats, setStats] = useState<StreakInfo | null>(null);

  useEffect(() => {
    getReminder().then(setReminder);
  }, []);

  useFocusEffect(
    useCallback(() => {
      getStreakInfo().then(setStats);
    }, [])
  );

  const update = async (next: ReminderSettings) => {
    setReminder(next);
    const ok = await applyReminder(next);
    if (!ok) {
      setReminder({ ...next, enabled: false });
      Alert.alert('Notifications are off', 'Allow notifications for DayReel in your phone settings to get reminders.');
    }
  };

  const shiftTime = (minutes: number) => {
    if (!reminder) return;
    let total = (reminder.hour * 60 + reminder.minute + minutes) % 1440;
    if (total < 0) total += 1440;
    update({ ...reminder, hour: Math.floor(total / 60), minute: total % 60 });
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: TAB_BAR_SPACE + insets.bottom, paddingHorizontal: 20 }}
      showsVerticalScrollIndicator={false}
    >
      <Text style={type.overline}>Profile</Text>
      <Text style={[type.display, { marginTop: 4 }]}>You</Text>

      <LinearGradient colors={gradients.sunset} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
        <View style={styles.blob} />
        <Text style={styles.heroKicker}>Your DayReel so far</Text>
        <View style={styles.heroStats}>
          <View>
            <Text style={styles.heroNum}>{stats?.totalDays ?? 0}</Text>
            <Text style={styles.heroLabel}>days</Text>
          </View>
          <View style={styles.heroSep} />
          <View>
            <Text style={styles.heroNum}>{stats?.current ?? 0}</Text>
            <Text style={styles.heroLabel}>streak</Text>
          </View>
          <View style={styles.heroSep} />
          <View>
            <Text style={styles.heroNum}>{stats?.best ?? 0}</Text>
            <Text style={styles.heroLabel}>best</Text>
          </View>
        </View>
      </LinearGradient>

      <Text style={styles.group}>Reminders</Text>
      <View style={styles.card}>
        <Row
          icon="notifications"
          tint={colors.accent}
          title="Daily reminder"
          subtitle="A nudge so you never miss a day"
          last={!reminder?.enabled}
          right={
            <Switch
              value={!!reminder?.enabled}
              onValueChange={(v) => {
                if (reminder) update({ ...reminder, enabled: v });
              }}
              trackColor={{ true: colors.accent, false: colors.surface3 }}
              thumbColor="#fff"
              {...({ activeThumbColor: '#fff' } as object)}
            />
          }
        />
        {reminder?.enabled && (
          <View style={styles.timeRow}>
            <Pressable style={styles.timeBtn} onPress={() => shiftTime(-30)}>
              <Ionicons name="remove" size={20} color={colors.text} />
            </Pressable>
            <View style={{ alignItems: 'center' }}>
              <Text style={styles.time}>{to12h(reminder.hour, reminder.minute)}</Text>
              <Text style={type.caption}>every day</Text>
            </View>
            <Pressable style={styles.timeBtn} onPress={() => shiftTime(30)}>
              <Ionicons name="add" size={20} color={colors.text} />
            </Pressable>
          </View>
        )}
      </View>

      <Text style={styles.group}>Privacy</Text>
      <View style={styles.card}>
        <Row icon="lock-closed" tint={colors.success} title="Stored on this phone" subtitle="No account, no cloud uploads" />
        <Row icon="shield-checkmark" tint="#38BDF8" title="Ad privacy choices" onPress={openPrivacyOptions} last />
      </View>

      <Text style={styles.group}>About</Text>
      <View style={styles.card}>
        <Row icon="information-circle" tint={colors.violet} title="Version" right={<Text style={styles.rowValue}>{Constants.expoConfig?.version ?? '1.0.0'}</Text>} />
        <Row
          icon="warning"
          tint={colors.warning}
          title="Keep your memories"
          subtitle="Deleting the app deletes your diary. Save montages you love."
          last
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  hero: { marginTop: 20, borderRadius: radius.xl, padding: 22, overflow: 'hidden' },
  blob: { position: 'absolute', width: 200, height: 200, borderRadius: 100, backgroundColor: 'rgba(255,255,255,0.08)', top: -70, right: -50 },
  heroKicker: { fontFamily: fonts.semibold, color: 'rgba(255,255,255,0.85)', fontSize: 13 },
  heroStats: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 16 },
  heroNum: { fontFamily: fonts.black, color: '#fff', fontSize: 34, letterSpacing: -1 },
  heroLabel: { fontFamily: fonts.medium, color: 'rgba(255,255,255,0.8)', fontSize: 12.5 },
  heroSep: { width: 1, height: 36, backgroundColor: 'rgba(255,255,255,0.25)' },
  group: { ...type.overline, marginTop: 26, marginBottom: 10, marginLeft: 4 },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.stroke, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', paddingLeft: 14 },
  rowIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  rowBody: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingRight: 14, marginLeft: 12 },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: colors.stroke },
  rowTitle: { fontFamily: fonts.semibold, color: colors.text, fontSize: 15 },
  rowSub: { fontFamily: fonts.regular, color: colors.muted, fontSize: 12.5, marginTop: 2, lineHeight: 17 },
  rowValue: { fontFamily: fonts.medium, color: colors.muted, fontSize: 14 },
  timeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingVertical: 16 },
  timeBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  time: { fontFamily: fonts.black, color: colors.text, fontSize: 30, letterSpacing: -1 },
});
