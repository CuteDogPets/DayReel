import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import * as MediaLibrary from 'expo-media-library/legacy';
import * as Sharing from 'expo-sharing';
import React, { useCallback, useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { composeMontage } from '../../modules/dayreel-video';
import { maybeShowInterstitial, showRewarded } from '../ads';
import { ClipPlayer } from '../components/ClipPlayer';
import { Button, Segmented } from '../components/ui';
import { addDays, daysInMonth, monthKey, monthName, shortDate, todayKey } from '../dates';
import { getAllEntries, getEntriesBetween, type Entry } from '../db';
import { clearExports, EXPORTS_DIR } from '../storage';
import { colors, fonts, radius, TAB_BAR_SPACE, type } from '../theme';

type RangeId = 'thisMonth' | 'lastMonth' | 'last30' | 'all';
type FormatId = 'vertical' | 'square' | 'wide';
type SpeedId = 'classic' | 'quick';

const FORMATS: Record<FormatId, { label: string; sub: string; w: number; h: number }> = {
  vertical: { label: '9:16', sub: 'Stories, Reels', w: 9, h: 16 },
  square: { label: '1:1', sub: 'Feed post', w: 1, h: 1 },
  wide: { label: '16:9', sub: 'YouTube', w: 16, h: 9 },
};

const SPEEDS: Record<SpeedId, { label: string; ms: number }> = {
  classic: { label: '1s per day', ms: 1000 },
  quick: { label: '0.5s per day', ms: 500 },
};

function rangeLabel(id: RangeId) {
  const now = new Date();
  if (id === 'thisMonth') return monthName(now.getMonth()).slice(0, 3);
  if (id === 'lastMonth') return monthName(new Date(now.getFullYear(), now.getMonth() - 1, 1).getMonth()).slice(0, 3);
  if (id === 'last30') return '30 days';
  return 'All time';
}

async function loadRange(id: RangeId): Promise<Entry[]> {
  const now = new Date();
  if (id === 'all') return getAllEntries();
  if (id === 'last30') return getEntriesBetween(addDays(todayKey(), -29), todayKey());
  const d = id === 'thisMonth' ? now : new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const mk = monthKey(d.getFullYear(), d.getMonth());
  return getEntriesBetween(`${mk}-01`, `${mk}-${String(daysInMonth(d.getFullYear(), d.getMonth())).padStart(2, '0')}`);
}

/** Output size with an even short side of 720 (SD) or 1080 (HD). */
function outputSize(format: FormatId, hd: boolean) {
  const short = hd ? 1080 : 720;
  const f = FORMATS[format];
  const scale = short / Math.min(f.w, f.h);
  const even = (n: number) => Math.round(n / 2) * 2;
  return { width: even(f.w * scale), height: even(f.h * scale) };
}

export function MontageScreen() {
  const insets = useSafeAreaInsets();
  const [range, setRange] = useState<RangeId>('thisMonth');
  const [format, setFormat] = useState<FormatId>('vertical');
  const [speed, setSpeed] = useState<SpeedId>('classic');
  const [entries, setEntries] = useState<Entry[]>([]);
  const [busy, setBusy] = useState<false | 'sd' | 'hd'>(false);
  const [result, setResult] = useState<{ uri: string; format: FormatId; hd: boolean } | null>(null);

  const refresh = useCallback(async (r: RangeId) => {
    setEntries(await loadRange(r));
  }, []);

  useFocusEffect(
    useCallback(() => {
      refresh(range);
    }, [range, refresh])
  );

  const create = async (hd: boolean) => {
    if (entries.length < 2) {
      Alert.alert('Not enough days yet', 'Capture at least 2 days in this range to make a montage.');
      return;
    }
    if (hd) {
      const ok = await showRewarded();
      if (!ok) return;
    }
    setBusy(hd ? 'hd' : 'sd');
    setResult(null);
    try {
      await clearExports();
      const { width, height } = outputSize(format, hd);
      const out = `${EXPORTS_DIR}dayreel_${range}_${Date.now()}.mp4`;
      await composeMontage(
        entries.map((e) => e.videoUri),
        SPEEDS[speed].ms,
        width,
        height,
        out
      );
      setResult({ uri: out, format, hd });
    } catch (e) {
      Alert.alert('Montage failed', String((e as Error)?.message ?? e));
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!result) return;
    try {
      const perm = await MediaLibrary.requestPermissionsAsync(true);
      if (!perm.granted) {
        Alert.alert('Permission needed', 'Allow access to your photos to save the montage.');
        return;
      }
      await MediaLibrary.saveToLibraryAsync(result.uri);
      Alert.alert('Saved', 'Your montage is in your gallery.');
      maybeShowInterstitial();
    } catch (e) {
      Alert.alert('Could not save', String((e as Error)?.message ?? e));
    }
  };

  const share = async () => {
    if (!result) return;
    try {
      await Sharing.shareAsync(result.uri, { mimeType: 'video/mp4', dialogTitle: 'Share your DayReel' });
      maybeShowInterstitial();
    } catch {
      // cancelled
    }
  };

  const seconds = (entries.length * SPEEDS[speed].ms) / 1000;
  const preview = entries.slice(-8);
  const f = FORMATS[format];

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: TAB_BAR_SPACE + insets.bottom, paddingHorizontal: 20 }}
      showsVerticalScrollIndicator={false}
    >
      <Text style={type.overline}>Montage</Text>
      <Text style={[type.display, { marginTop: 4 }]}>Your reel</Text>

      {/* Preview */}
      {result ? (
        <View style={styles.previewWrap}>
          <ClipPlayer
            key={result.uri}
            uri={result.uri}
            controls
            contentFit="contain"
            style={{ aspectRatio: FORMATS[result.format].w / FORMATS[result.format].h, maxHeight: 460, borderRadius: radius.lg }}
          />
          <View style={styles.resultRow}>
            <Button title="Save" icon="download-outline" onPress={save} style={{ flex: 1 }} />
            <Button title="Share" icon="share-outline" variant="secondary" onPress={share} style={{ flex: 1 }} />
          </View>
        </View>
      ) : (
        <View style={styles.previewWrap}>
          <View style={[styles.frame, f.w > f.h ? { width: '100%', aspectRatio: f.w / f.h } : { height: 340, aspectRatio: f.w / f.h }]}>
            {preview.length ? (
              <View style={styles.mosaic}>
                {preview.map((e) => (
                  <View key={e.date} style={[styles.tile, { width: preview.length > 4 ? '25%' : '50%' }]}>
                    {e.thumbUri ? <Image source={{ uri: e.thumbUri }} style={StyleSheet.absoluteFill} /> : null}
                  </View>
                ))}
              </View>
            ) : (
              <View style={styles.empty}>
                <Ionicons name="film-outline" size={34} color={colors.muted} />
                <Text style={[type.label, { marginTop: 8 }]}>No clips in this range yet</Text>
              </View>
            )}
            <View style={styles.frameBadge}>
              <Ionicons name="play" size={12} color="#fff" />
              <Text style={styles.frameBadgeText}>
                {entries.length} clips · {seconds.toFixed(seconds % 1 ? 1 : 0)}s
              </Text>
            </View>
          </View>
          {entries.length > 0 && (
            <Text style={[type.caption, { textAlign: 'center', marginTop: 10 }]}>
              {shortDate(entries[0].date)} to {shortDate(entries[entries.length - 1].date)}
            </Text>
          )}
        </View>
      )}

      {/* Options */}
      <Text style={styles.optLabel}>Days</Text>
      <Segmented
        options={(['thisMonth', 'lastMonth', 'last30', 'all'] as RangeId[]).map((r) => ({ value: r, label: rangeLabel(r) }))}
        value={range}
        onChange={(r) => {
          setRange(r);
          setResult(null);
        }}
      />

      <Text style={styles.optLabel}>Format</Text>
      <View style={styles.formatRow}>
        {(Object.keys(FORMATS) as FormatId[]).map((id) => {
          const fm = FORMATS[id];
          const active = id === format;
          const box = 30;
          const w = fm.w >= fm.h ? box : (box * fm.w) / fm.h;
          const h = fm.h >= fm.w ? box : (box * fm.h) / fm.w;
          return (
            <Pressable key={id} onPress={() => setFormat(id)} style={[styles.formatCard, active && styles.formatActive]}>
              <View style={{ height: box, justifyContent: 'center' }}>
                <View style={[styles.formatShape, { width: w, height: h }, active && { borderColor: colors.accent }]} />
              </View>
              <Text style={[styles.formatLabel, active && { color: colors.text }]}>{fm.label}</Text>
              <Text style={styles.formatSub}>{fm.sub}</Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={styles.optLabel}>Pace</Text>
      <Segmented
        options={(Object.keys(SPEEDS) as SpeedId[]).map((s) => ({ value: s, label: SPEEDS[s].label }))}
        value={speed}
        onChange={setSpeed}
      />

      <Button title="Create montage" icon="sparkles" onPress={() => create(false)} loading={busy === 'sd'} disabled={!!busy} style={{ marginTop: 26 }} />
      <Button
        title="Export in HD 1080p"
        icon="diamond-outline"
        badge="AD"
        variant="glass"
        onPress={() => create(true)}
        loading={busy === 'hd'}
        disabled={!!busy}
        style={{ marginTop: 12 }}
      />
      {busy && <Text style={[type.caption, { textAlign: 'center', marginTop: 12 }]}>Stitching your clips. This can take a moment…</Text>}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  previewWrap: { marginTop: 20, alignItems: 'center' },
  frame: {
    alignSelf: 'center',
    borderRadius: radius.xl,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.stroke,
  },
  mosaic: { flex: 1, flexDirection: 'row', flexWrap: 'wrap' },
  tile: { height: '50%', backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.bg, overflow: 'hidden' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  frameBadge: {
    position: 'absolute',
    bottom: 12,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0,0,0,0.65)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
  },
  frameBadgeText: { fontFamily: fonts.semibold, color: '#fff', fontSize: 12.5 },
  resultRow: { flexDirection: 'row', gap: 12, marginTop: 14, alignSelf: 'stretch' },
  optLabel: { ...type.overline, marginTop: 24, marginBottom: 10 },
  formatRow: { flexDirection: 'row', gap: 10 },
  formatCard: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.stroke,
  },
  formatActive: { borderColor: colors.accent, backgroundColor: 'rgba(255,90,95,0.08)' },
  formatShape: { borderWidth: 2, borderColor: colors.muted, borderRadius: 4 },
  formatLabel: { fontFamily: fonts.bold, color: colors.muted, fontSize: 15, marginTop: 10 },
  formatSub: { fontFamily: fonts.medium, color: colors.muted, fontSize: 11, marginTop: 2 },
});
