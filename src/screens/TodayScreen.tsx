import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { showRewarded } from '../ads';
import { ClipPlayer } from '../components/ClipPlayer';
import { Button, SectionHeader } from '../components/ui';
import { addDays, fromKey, todayKey, type DayKey } from '../dates';
import { addFreeze, getEntriesBetween, getFreezeDates, type Entry } from '../db';
import { pickVideoFromGallery } from '../gallery';
import type { RootStackParamList } from '../navigation';
import { promptFor } from '../prompts';
import { getStreakInfo, type StreakInfo } from '../streak';
import { colors, fonts, gradients, moodFor, radius, TAB_BAR_SPACE, type } from '../theme';

const DAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return 'Up late';
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export function TodayScreen() {
  const nav = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const [week, setWeek] = useState<Record<DayKey, Entry>>({});
  const [freezes, setFreezes] = useState<Set<DayKey>>(new Set());
  const [streak, setStreak] = useState<StreakInfo | null>(null);
  const [saving, setSaving] = useState(false);
  const today = todayKey();
  const weekStart = addDays(today, -6);
  const entry = week[today] ?? null;

  const load = useCallback(async () => {
    const [list, s, fz] = await Promise.all([getEntriesBetween(weekStart, today), getStreakInfo(), getFreezeDates()]);
    setWeek(Object.fromEntries(list.map((e) => [e.date, e])));
    setStreak(s);
    setFreezes(new Set(fz));
  }, [today, weekStart]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const onGallery = async () => {
    const uri = await pickVideoFromGallery();
    if (uri) nav.navigate('Trim', { date: today, sourceUri: uri, deleteSource: false });
  };

  const onSaveStreak = async () => {
    setSaving(true);
    const ok = await showRewarded();
    if (ok) {
      await addFreeze(addDays(today, -1));
      await load();
      Alert.alert('Streak saved', 'Yesterday is covered by a streak freeze. Record today to keep it going.');
    }
    setSaving(false);
  };

  const d = fromKey(today);
  const mood = moodFor(entry?.mood);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: TAB_BAR_SPACE + insets.bottom }}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={type.overline}>
            {WEEKDAYS[d.getDay()]}, {MONTHS[d.getMonth()]} {d.getDate()}
          </Text>
          <Text style={[type.display, { marginTop: 4 }]}>{greeting()}</Text>
        </View>
        <View style={styles.streakChip}>
          <LinearGradient colors={gradients.brand} style={styles.streakIcon}>
            <Ionicons name="flame" size={15} color="#fff" />
          </LinearGradient>
          <Text style={styles.streakNum}>{streak?.current ?? 0}</Text>
        </View>
      </View>

      {/* Streak rescue */}
      {streak?.canSaveWithFreeze && (
        <View style={styles.px}>
          <LinearGradient colors={['rgba(56,189,248,0.18)', 'rgba(129,140,248,0.10)']} style={styles.freeze}>
            <View style={styles.freezeIcon}>
              <Ionicons name="snow" size={22} color="#7DD3FC" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={type.headline}>Save your {streak.savableStreak}-day streak</Text>
              <Text style={[type.caption, { marginTop: 3, color: colors.textSoft }]}>You missed yesterday. Watch a short ad to freeze it.</Text>
            </View>
            <Pressable onPress={onSaveStreak} disabled={saving} style={styles.freezeBtn}>
              <Text style={styles.freezeBtnText}>{saving ? '…' : 'Save'}</Text>
            </Pressable>
          </LinearGradient>
        </View>
      )}

      {/* Hero */}
      <View style={styles.px}>
        {entry ? (
          <Pressable onPress={() => nav.navigate('Day', { date: today })} style={styles.hero}>
            <ClipPlayer key={entry.videoUri} uri={entry.videoUri} poster={entry.thumbUri} style={StyleSheet.absoluteFill} />
            <LinearGradient colors={gradients.scrim} style={styles.heroScrim} />
            <View style={styles.capturedPill}>
              <Ionicons name="checkmark-circle" size={15} color={colors.success} />
              <Text style={styles.capturedText}>Today captured</Text>
            </View>
            <View style={styles.heroBottom}>
              <View style={{ flex: 1 }}>
                {mood && <Text style={styles.heroMood}>{mood.emoji} {mood.label}</Text>}
                <Text style={styles.heroCaption} numberOfLines={2}>
                  {entry.caption || 'Tap to add a note'}
                </Text>
              </View>
              <View style={styles.heroEdit}>
                <Ionicons name="create-outline" size={20} color="#fff" />
              </View>
            </View>
          </Pressable>
        ) : (
          <LinearGradient colors={gradients.sunset} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
            <View style={styles.blobA} />
            <View style={styles.blobB} />
            <View style={{ padding: 24, flex: 1 }}>
              <View style={styles.promptPill}>
                <Ionicons name="sparkles" size={13} color="#fff" />
                <Text style={styles.promptPillText}>Today's prompt</Text>
              </View>
              <Text style={styles.promptText}>{promptFor(today)}</Text>
              <View style={{ flex: 1 }} />
              <View style={styles.heroActions}>
                <Pressable onPress={() => nav.navigate('Capture', { date: today })} style={({ pressed }) => [styles.recordBtn, pressed && { transform: [{ scale: 0.97 }] }]}>
                  <View style={styles.recordDot} />
                  <Text style={styles.recordText}>Record</Text>
                </Pressable>
                <Pressable onPress={onGallery} style={({ pressed }) => [styles.importBtn, pressed && { opacity: 0.8 }]}>
                  <Ionicons name="images-outline" size={20} color="#fff" />
                </Pressable>
              </View>
              <Text style={styles.heroHint}>Film up to 5 seconds, then keep your best one.</Text>
            </View>
          </LinearGradient>
        )}
      </View>

      {/* This week */}
      <View style={[styles.px, { marginTop: 28 }]}>
        <SectionHeader title="This week" action="Calendar" onAction={() => nav.navigate('Tabs', { screen: 'Calendar' })} />
        <View style={styles.weekRow}>
          {weekDays.map((k) => {
            const e = week[k];
            const isToday = k === today;
            const frozen = !e && freezes.has(k);
            return (
              <Pressable key={k} style={styles.weekItem} onPress={() => nav.navigate('Day', { date: k })}>
                <Text style={[styles.weekLetter, isToday && { color: colors.text }]}>{DAY_LETTERS[fromKey(k).getDay()]}</Text>
                <View style={[styles.weekTile, isToday && styles.weekTileToday]}>
                  {e?.thumbUri ? (
                    <Image source={{ uri: e.thumbUri }} style={StyleSheet.absoluteFill} />
                  ) : frozen ? (
                    <Ionicons name="snow" size={16} color="#7DD3FC" />
                  ) : (
                    <Text style={styles.weekNum}>{Number(k.slice(8))}</Text>
                  )}
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Stats bento */}
      <View style={[styles.px, styles.bento]}>
        <LinearGradient colors={['#2A1620', '#1A1320']} style={[styles.bentoBig]}>
          <LinearGradient colors={gradients.brand} style={styles.bentoIcon}>
            <Ionicons name="flame" size={20} color="#fff" />
          </LinearGradient>
          <View>
            <Text style={styles.bigNum}>{streak?.current ?? 0}</Text>
            <Text style={type.label}>day streak</Text>
          </View>
        </LinearGradient>
        <View style={{ flex: 1, gap: 12 }}>
          <View style={styles.bentoSmall}>
            <Ionicons name="trophy-outline" size={18} color={colors.warning} />
            <Text style={styles.smallNum}>{streak?.best ?? 0}</Text>
            <Text style={type.caption}>Best streak</Text>
          </View>
          <View style={styles.bentoSmall}>
            <Ionicons name="film-outline" size={18} color={colors.violet} />
            <Text style={styles.smallNum}>{streak?.totalDays ?? 0}</Text>
            <Text style={type.caption}>Days captured</Text>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  px: { paddingHorizontal: 20 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', paddingHorizontal: 20, marginBottom: 20 },
  streakChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.stroke,
    paddingLeft: 5,
    paddingRight: 14,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  streakIcon: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  streakNum: { fontFamily: fonts.bold, color: colors.text, fontSize: 17, marginLeft: 8 },
  freeze: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: 'rgba(125,211,252,0.25)',
    marginBottom: 16,
  },
  freezeIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: 'rgba(56,189,248,0.15)', alignItems: 'center', justifyContent: 'center' },
  freezeBtn: { backgroundColor: '#E0F2FE', paddingHorizontal: 16, paddingVertical: 9, borderRadius: radius.pill },
  freezeBtnText: { fontFamily: fonts.bold, color: '#0C4A6E', fontSize: 14 },
  hero: { aspectRatio: 1, borderRadius: radius.xl, overflow: 'hidden', backgroundColor: colors.surface },
  blobA: { position: 'absolute', width: 260, height: 260, borderRadius: 130, backgroundColor: 'rgba(255,255,255,0.08)', top: -80, right: -70 },
  blobB: { position: 'absolute', width: 180, height: 180, borderRadius: 90, backgroundColor: 'rgba(255,255,255,0.06)', bottom: 60, left: -60 },
  promptPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
  },
  promptPillText: { fontFamily: fonts.semibold, color: '#fff', fontSize: 12.5 },
  promptText: { fontFamily: fonts.black, color: '#fff', fontSize: 31, lineHeight: 37, letterSpacing: -0.8, marginTop: 18 },
  heroActions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  recordBtn: {
    flex: 1,
    height: 60,
    borderRadius: radius.pill,
    backgroundColor: '#fff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  recordDot: { width: 16, height: 16, borderRadius: 8, backgroundColor: colors.accent },
  recordText: { fontFamily: fonts.bold, fontSize: 17, color: '#111' },
  importBtn: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroHint: { fontFamily: fonts.medium, color: 'rgba(255,255,255,0.75)', fontSize: 12.5, textAlign: 'center', marginTop: 14 },
  heroScrim: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '55%' },
  capturedPill: {
    position: 'absolute',
    top: 16,
    left: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0,0,0,0.5)',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: radius.pill,
  },
  capturedText: { fontFamily: fonts.semibold, color: '#fff', fontSize: 12.5 },
  heroBottom: { position: 'absolute', left: 20, right: 20, bottom: 20, flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  heroMood: { fontFamily: fonts.semibold, color: 'rgba(255,255,255,0.85)', fontSize: 14, marginBottom: 4 },
  heroCaption: { fontFamily: fonts.bold, color: '#fff', fontSize: 22, letterSpacing: -0.4 },
  heroEdit: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' },
  weekRow: { flexDirection: 'row', justifyContent: 'space-between' },
  weekItem: { alignItems: 'center', width: `${100 / 7}%` },
  weekLetter: { fontFamily: fonts.semibold, fontSize: 12, color: colors.muted, marginBottom: 8 },
  weekTile: {
    width: 42,
    height: 56,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.stroke,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  weekTileToday: { borderColor: colors.accent, borderWidth: 2 },
  weekNum: { fontFamily: fonts.semibold, color: colors.muted, fontSize: 14 },
  bento: { flexDirection: 'row', gap: 12, marginTop: 28 },
  bentoBig: {
    flex: 1.1,
    borderRadius: radius.lg,
    padding: 18,
    justifyContent: 'space-between',
    minHeight: 176,
    borderWidth: 1,
    borderColor: 'rgba(255,90,95,0.18)',
  },
  bentoIcon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  bigNum: { fontFamily: fonts.black, fontSize: 52, color: colors.text, letterSpacing: -2 },
  bentoSmall: { flex: 1, backgroundColor: colors.surface, borderRadius: radius.lg, padding: 14, borderWidth: 1, borderColor: colors.stroke },
  smallNum: { fontFamily: fonts.bold, fontSize: 24, color: colors.text, marginTop: 6, letterSpacing: -0.5 },
});
