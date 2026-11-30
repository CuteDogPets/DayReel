import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useCallback, useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Banner } from '../ads';
import { IconButton, Segmented } from '../components/ui';
import { daysInMonth, monthKey, monthName, todayKey, toKey, type DayKey } from '../dates';
import { getEntriesBetween, getFreezeDates, type Entry } from '../db';
import type { RootStackParamList } from '../navigation';
import { colors, fonts, MOODS, moodFor, radius, TAB_BAR_SPACE, type } from '../theme';

const WEEK = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export function CalendarScreen() {
  const nav = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [view, setView] = useState<'clips' | 'mood'>('clips');
  const [entries, setEntries] = useState<Record<DayKey, Entry>>({});
  const [freezes, setFreezes] = useState<Set<DayKey>>(new Set());

  const load = useCallback(async () => {
    const mk = monthKey(year, month);
    const [list, fz] = await Promise.all([
      getEntriesBetween(`${mk}-01`, `${mk}-${String(daysInMonth(year, month)).padStart(2, '0')}`),
      getFreezeDates(),
    ]);
    setEntries(Object.fromEntries(list.map((e) => [e.date, e])));
    setFreezes(new Set(fz));
  }, [year, month]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const shift = (delta: number) => {
    const d = new Date(year, month + delta, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth());
  };

  const cells = useMemo(() => {
    const first = new Date(year, month, 1).getDay();
    const total = daysInMonth(year, month);
    const out: Array<DayKey | null> = Array(first).fill(null);
    for (let d = 1; d <= total; d++) out.push(toKey(new Date(year, month, d)));
    while (out.length % 7) out.push(null);
    return out;
  }, [year, month]);

  const today = todayKey();
  const isCurrentMonth = year === now.getFullYear() && month === now.getMonth();
  const list = Object.values(entries);
  const count = list.length;
  const daysSoFar = isCurrentMonth ? now.getDate() : daysInMonth(year, month);
  const pct = daysSoFar ? Math.round((count / daysSoFar) * 100) : 0;
  const moodCounts = MOODS.map((m) => ({ ...m, n: list.filter((e) => e.mood === m.value).length }));
  const maxMood = Math.max(1, ...moodCounts.map((m) => m.n));

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: TAB_BAR_SPACE + insets.bottom, paddingHorizontal: 20 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View>
            <Text style={type.overline}>{year}</Text>
            <Text style={[type.display, { marginTop: 4 }]}>{monthName(month)}</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <IconButton icon="chevron-back" onPress={() => shift(-1)} size={40} />
            <IconButton icon="chevron-forward" onPress={() => !isCurrentMonth && shift(1)} size={40} style={isCurrentMonth && { opacity: 0.3 }} />
          </View>
        </View>

        <View style={styles.summary}>
          <View style={{ flex: 1 }}>
            <Text style={styles.summaryNum}>
              {count}
              <Text style={styles.summaryOf}> / {daysSoFar} days</Text>
            </Text>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${pct}%` }]} />
            </View>
          </View>
          <Text style={styles.pct}>{pct}%</Text>
        </View>

        <Segmented
          options={[
            { value: 'clips', label: 'Clips' },
            { value: 'mood', label: 'Mood' },
          ]}
          value={view}
          onChange={setView}
          style={{ marginTop: 18, marginBottom: 18 }}
        />

        <View style={styles.weekRow}>
          {WEEK.map((w, i) => (
            <Text key={i} style={styles.weekDay}>
              {w}
            </Text>
          ))}
        </View>

        <View style={styles.grid}>
          {cells.map((key, i) => {
            if (!key) return <View key={`e${i}`} style={styles.cell} />;
            const entry = entries[key];
            const future = key > today;
            const mood = moodFor(entry?.mood);
            const dayNum = Number(key.slice(8));
            const isToday = key === today;
            return (
              <Pressable key={key} style={styles.cell} disabled={future} onPress={() => nav.navigate('Day', { date: key })}>
                <View
                  style={[
                    styles.cellInner,
                    view === 'mood' && entry && { backgroundColor: (mood?.color ?? colors.surface3) + (mood ? '40' : '') },
                    isToday && styles.today,
                    future && { opacity: 0.3 },
                  ]}
                >
                  {view === 'clips' && entry?.thumbUri ? <Image source={{ uri: entry.thumbUri }} style={StyleSheet.absoluteFill} /> : null}
                  {view === 'mood' && mood ? <Text style={styles.cellEmoji}>{mood.emoji}</Text> : null}
                  {!entry && freezes.has(key) ? <Ionicons name="snow" size={15} color="#7DD3FC" /> : null}
                  <Text style={[styles.dayNum, entry && view === 'clips' && styles.dayNumOnImage, isToday && { color: colors.text }]}>{dayNum}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.banner}>
          <Banner />
        </View>

        {view === 'mood' && (
          <View style={styles.moodCard}>
            <Text style={[type.headline, { marginBottom: 14 }]}>Mood this month</Text>
            {moodCounts
              .slice()
              .reverse()
              .map((m) => (
                <View key={m.value} style={styles.moodRow}>
                  <Text style={styles.moodEmoji}>{m.emoji}</Text>
                  <Text style={styles.moodLabel}>{m.label}</Text>
                  <View style={styles.moodTrack}>
                    <View style={[styles.moodBar, { width: `${(m.n / maxMood) * 100}%`, backgroundColor: m.color }]} />
                  </View>
                  <Text style={styles.moodCount}>{m.n}</Text>
                </View>
              ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginTop: 20,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.stroke,
  },
  summaryNum: { fontFamily: fonts.bold, fontSize: 22, color: colors.text, letterSpacing: -0.5 },
  summaryOf: { fontFamily: fonts.medium, fontSize: 14, color: colors.muted },
  progressTrack: { height: 6, backgroundColor: colors.surface3, borderRadius: 3, marginTop: 10, overflow: 'hidden' },
  progressFill: { height: 6, backgroundColor: colors.accent, borderRadius: 3 },
  pct: { fontFamily: fonts.black, fontSize: 26, color: colors.accent, letterSpacing: -1 },
  weekRow: { flexDirection: 'row', marginBottom: 6 },
  weekDay: { flex: 1, textAlign: 'center', fontFamily: fonts.semibold, color: colors.muted, fontSize: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -3 },
  cell: { width: `${100 / 7}%`, aspectRatio: 0.74, padding: 3 },
  cellInner: {
    flex: 1,
    borderRadius: 12,
    backgroundColor: colors.surface,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  today: { borderWidth: 2, borderColor: colors.accent },
  cellEmoji: { fontSize: 19, marginTop: 6 },
  dayNum: { position: 'absolute', top: 5, left: 7, fontFamily: fonts.semibold, color: colors.muted, fontSize: 11 },
  dayNumOnImage: { color: '#fff', textShadowColor: 'rgba(0,0,0,0.8)', textShadowRadius: 4 },
  moodCard: { marginTop: 20, backgroundColor: colors.surface, borderRadius: radius.lg, padding: 18, borderWidth: 1, borderColor: colors.stroke },
  moodRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  moodEmoji: { fontSize: 18, width: 28 },
  moodLabel: { fontFamily: fonts.medium, color: colors.textSoft, fontSize: 13, width: 50 },
  moodTrack: { flex: 1, height: 8, backgroundColor: colors.surface3, borderRadius: 4, overflow: 'hidden', marginHorizontal: 10 },
  moodBar: { height: 8, borderRadius: 4 },
  moodCount: { fontFamily: fonts.bold, color: colors.text, width: 22, textAlign: 'right' },
  banner: { alignItems: 'center', marginTop: 18 },
});
