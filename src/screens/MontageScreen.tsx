import { Ionicons } from '@expo/vector-icons';
import Slider from '@react-native-community/slider';
import { useFocusEffect } from '@react-navigation/native';
import { useAudioPlayer } from 'expo-audio';
import * as MediaLibrary from 'expo-media-library/legacy';
import * as Sharing from 'expo-sharing';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { composeMontage } from '../../modules/dayreel-video';
import { maybeShowInterstitial, showRewarded } from '../ads';
import { ClipPlayer } from '../components/ClipPlayer';
import { Button, Segmented, type IconName } from '../components/ui';
import { addDays, daysInMonth, monthKey, monthName, todayKey } from '../dates';
import { getAllEntries, getEntriesBetween, type Entry } from '../db';
import {
  FILTERS,
  formatStamp,
  MUSIC,
  previewTint,
  toNativeFilter,
  toPreviewFilter,
  type Adjustments,
  type ClipOrder,
  type MoodFilter,
  type MusicId,
} from '../montage/edit';
import { MontagePreview } from '../montage/MontagePreview';
import { MUSIC_FILES, musicFileUri } from '../montage/music';
import { clearExports, EXPORTS_DIR } from '../storage';
import { colors, fonts, radius, TAB_BAR_SPACE, type } from '../theme';

type RangeId = 'thisMonth' | 'lastMonth' | 'last30' | 'all';
type FormatId = 'vertical' | 'square' | 'wide';
type Tool = 'filters' | 'adjust' | 'text' | 'music' | 'clips' | 'format';

const TOOLS: { id: Tool; label: string; icon: IconName }[] = [
  { id: 'filters', label: 'Filters', icon: 'color-filter-outline' },
  { id: 'adjust', label: 'Adjust', icon: 'options-outline' },
  { id: 'text', label: 'Text', icon: 'text-outline' },
  { id: 'music', label: 'Music', icon: 'musical-notes-outline' },
  { id: 'clips', label: 'Clips', icon: 'albums-outline' },
  { id: 'format', label: 'Format', icon: 'crop-outline' },
];

const FORMATS: Record<FormatId, { label: string; sub: string; w: number; h: number }> = {
  vertical: { label: '9:16', sub: 'Stories, Reels', w: 9, h: 16 },
  square: { label: '1:1', sub: 'Feed post', w: 1, h: 1 },
  wide: { label: '16:9', sub: 'YouTube', w: 16, h: 9 },
};

const PACES = [
  { value: '350', label: 'Fast' },
  { value: '600', label: 'Medium' },
  { value: '1000', label: 'Full second' },
];

const ZERO: Adjustments = { brightness: 0, contrast: 0, saturation: 0, warmth: 0 };

function rangeLabel(id: RangeId) {
  const now = new Date();
  if (id === 'thisMonth') return monthName(now.getMonth()).slice(0, 3);
  if (id === 'lastMonth') return monthName(new Date(now.getFullYear(), now.getMonth() - 1, 1).getMonth()).slice(0, 3);
  if (id === 'last30') return '30 days';
  return 'All time';
}

function rangeTitle(id: RangeId) {
  const now = new Date();
  if (id === 'thisMonth') return `${monthName(now.getMonth())} ${now.getFullYear()}`;
  if (id === 'lastMonth') {
    const d = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    return `${monthName(d.getMonth())} ${d.getFullYear()}`;
  }
  if (id === 'last30') return 'My last 30 days';
  return 'My DayReel';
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

/** Number of opening clips the title stays on, so it is readable for at least 1.5 seconds. */
export function titleClipCount(clipMs: number) {
  return Math.max(1, Math.ceil(1500 / clipMs));
}

function seededShuffle<T>(list: T[], seed: number): T[] {
  const out = [...list];
  let s = seed || 1;
  for (let i = out.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function MontageScreen() {
  const insets = useSafeAreaInsets();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [range, setRange] = useState<RangeId>('last30');
  const [format, setFormat] = useState<FormatId>('vertical');
  const [pace, setPace] = useState('600');
  const [order, setOrder] = useState<ClipOrder>('oldest');
  const [moodFilter, setMoodFilter] = useState<MoodFilter>('all');
  const [seed, setSeed] = useState(7);
  const [filterId, setFilterId] = useState('original');
  const [adjust, setAdjust] = useState<Adjustments>(ZERO);
  const [title, setTitle] = useState(rangeTitle('last30'));
  const [showTitle, setShowTitle] = useState(true);
  const [showDate, setShowDate] = useState(true);
  const [showCaptions, setShowCaptions] = useState(false);
  const [music, setMusic] = useState<MusicId>('chill');
  const [listening, setListening] = useState<MusicId | null>(null);
  const [tool, setTool] = useState<Tool>('filters');
  const [busy, setBusy] = useState<false | 'sd' | 'hd'>(false);
  const [result, setResult] = useState<{ uri: string; format: FormatId; hd: boolean } | null>(null);
  const audio = useAudioPlayer(null);

  useFocusEffect(
    useCallback(() => {
      loadRange(range).then(setEntries);
      return () => {
        try {
          audio.pause();
        } catch {
          // ignore
        }
        setListening(null);
      };
    }, [range, audio])
  );

  useEffect(() => {
    setTitle(rangeTitle(range));
  }, [range]);

  const clips = useMemo(() => {
    let list = moodFilter === 'good' ? entries.filter((e) => (e.mood ?? 0) >= 4) : entries;
    if (order === 'newest') list = [...list].reverse();
    if (order === 'shuffle') list = seededShuffle(list, seed);
    return list;
  }, [entries, moodFilter, order, seed]);

  const preset = FILTERS.find((f) => f.id === filterId) ?? FILTERS[0];
  const clipMs = Number(pace);
  const seconds = (clips.length * clipMs) / 1000;
  const f = FORMATS[format];
  const musicInfo = MUSIC.find((m) => m.id === music);
  const sample = clips[0]?.thumbUri ?? entries[0]?.thumbUri ?? null;

  const toggleListen = (id: MusicId) => {
    if (id === 'none') return;
    try {
      if (listening === id) {
        audio.pause();
        setListening(null);
      } else {
        audio.replace(MUSIC_FILES[id]);
        audio.loop = true;
        audio.play();
        setListening(id);
      }
    } catch {
      setListening(null);
    }
  };

  const create = async (hd: boolean) => {
    if (clips.length < 2) {
      Alert.alert('Not enough days yet', 'You need at least 2 clips with these settings. Tip: fill in past days from your gallery in the Calendar tab.');
      return;
    }
    if (hd) {
      const ok = await showRewarded();
      if (!ok) return;
    }
    try {
      audio.pause();
    } catch {
      // ignore
    }
    setListening(null);
    setBusy(hd ? 'hd' : 'sd');
    setResult(null);
    try {
      await clearExports();
      const { width, height } = outputSize(format, hd);
      const out = `${EXPORTS_DIR}dayreel_${Date.now()}.mp4`;
      await composeMontage(
        {
          clips: clips.map((c) => ({ path: c.videoUri, stamp: formatStamp(c.date), caption: c.caption })),
          clipMs,
          width,
          height,
          filter: toNativeFilter(preset, adjust),
          text: { title: showTitle ? title.trim() : '', titleClips: titleClipCount(clipMs), dateStamp: showDate, captions: showCaptions },
          musicPath: await musicFileUri(music),
        },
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

  if (result) {
    const rf = FORMATS[result.format];
    return (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: TAB_BAR_SPACE + insets.bottom, paddingHorizontal: 20 }}
      >
        <Text style={type.overline}>Montage ready</Text>
        <Text style={[type.display, { marginTop: 4 }]}>Looking good</Text>
        <ClipPlayer
          key={result.uri}
          uri={result.uri}
          muted={false}
          controls
          contentFit="contain"
          style={[
            { marginTop: 18, borderRadius: radius.lg, alignSelf: 'center' },
            rf.w >= rf.h ? { width: '100%', aspectRatio: rf.w / rf.h } : { height: 460, width: undefined, aspectRatio: rf.w / rf.h },
          ]}
        />
        <View style={styles.resultRow}>
          <Button title="Save" icon="download-outline" onPress={save} style={{ flex: 1 }} />
          <Button title="Share" icon="share-social-outline" variant="secondary" onPress={share} style={{ flex: 1 }} />
        </View>
        <Button title="Back to editor" icon="arrow-back" variant="plain" onPress={() => setResult(null)} style={{ marginTop: 6 }} />
      </ScrollView>
    );
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: TAB_BAR_SPACE + insets.bottom }}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.header}>
        <View>
          <Text style={type.overline}>Montage editor</Text>
          <Text style={[type.display, { marginTop: 4 }]}>Your reel</Text>
        </View>
        <View style={styles.statPill}>
          <Ionicons name="film" size={14} color={colors.accent} />
          <Text style={styles.statText}>
            {clips.length} clips · {seconds.toFixed(seconds % 1 ? 1 : 0)}s
          </Text>
        </View>
      </View>

      <View style={{ paddingHorizontal: 20 }}>
        <MontagePreview
          clips={clips}
          preset={preset}
          adjust={adjust}
          text={{ title, showTitle, showDate, showCaptions }}
          clipMs={clipMs}
          ratio={f.w / f.h}
          maxHeight={380}
          musicName={music !== 'none' ? musicInfo?.name : undefined}
        />
      </View>

      <View style={styles.tools}>
        {TOOLS.map((t) => {
          const active = t.id === tool;
          return (
            <Pressable key={t.id} onPress={() => setTool(t.id)} style={[styles.tool, active && styles.toolActive]}>
              <Ionicons name={t.icon} size={20} color={active ? colors.text : colors.muted} />
              <Text style={[styles.toolText, active && { color: colors.text }]}>{t.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.panel}>
        {tool === 'filters' && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: 20 }}>
            {FILTERS.map((p) => {
              const active = p.id === filterId;
              const tint = previewTint(p, ZERO);
              return (
                <Pressable key={p.id} onPress={() => setFilterId(p.id)} style={styles.filterItem}>
                  <View style={[styles.filterThumb, active && styles.filterThumbActive]}>
                    <View style={[StyleSheet.absoluteFill, { filter: toPreviewFilter(p, ZERO) } as unknown as ViewStyle]}>
                      {sample ? <Image source={{ uri: sample }} style={StyleSheet.absoluteFill} /> : null}
                    </View>
                    {tint && <View style={[StyleSheet.absoluteFill, { backgroundColor: tint.color, opacity: tint.opacity }]} />}
                  </View>
                  <Text style={[styles.filterName, active && { color: colors.text }]}>{p.name}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}

        {tool === 'adjust' && (
          <View style={styles.px}>
            {(
              [
                ['brightness', 'Brightness', 'sunny-outline'],
                ['contrast', 'Contrast', 'contrast-outline'],
                ['saturation', 'Saturation', 'water-outline'],
                ['warmth', 'Warmth', 'thermometer-outline'],
              ] as [keyof Adjustments, string, IconName][]
            ).map(([key, label, icon]) => (
              <View key={key} style={styles.sliderRow}>
                <Ionicons name={icon} size={18} color={colors.muted} />
                <Text style={styles.sliderLabel}>{label}</Text>
                <Slider
                  style={{ flex: 1, height: 36 }}
                  minimumValue={0}
                  maximumValue={200}
                  step={1}
                  value={adjust[key] + 100}
                  onValueChange={(v) => setAdjust((a) => ({ ...a, [key]: Math.round(v) - 100 }))}
                  minimumTrackTintColor={colors.accent}
                  maximumTrackTintColor={colors.surface3}
                  thumbTintColor="#fff"
                />
                <Text style={styles.sliderValue}>{adjust[key] > 0 ? `+${adjust[key]}` : adjust[key]}</Text>
              </View>
            ))}
            <Pressable onPress={() => setAdjust(ZERO)} style={styles.resetBtn}>
              <Ionicons name="refresh" size={14} color={colors.muted} />
              <Text style={styles.resetText}>Reset adjustments</Text>
            </Pressable>
          </View>
        )}

        {tool === 'text' && (
          <View style={styles.px}>
            <View style={styles.card}>
              <ToggleRow icon="text" title="Title card" subtitle="Shown over the first clip" value={showTitle} onChange={setShowTitle} />
              {showTitle && (
                <TextInput
                  value={title}
                  onChangeText={setTitle}
                  maxLength={32}
                  placeholder="November 2026"
                  placeholderTextColor={colors.muted}
                  style={styles.input}
                />
              )}
              <ToggleRow icon="calendar-outline" title="Date stamp" subtitle="Like an old camcorder" value={showDate} onChange={setShowDate} />
              <ToggleRow icon="chatbubble-ellipses-outline" title="Daily notes" subtitle="Each day's caption at the bottom" value={showCaptions} onChange={setShowCaptions} last />
            </View>
          </View>
        )}

        {tool === 'music' && (
          <View style={[styles.px, { gap: 10 }]}>
            {MUSIC.map((m) => {
              const active = m.id === music;
              return (
                <Pressable key={m.id} onPress={() => setMusic(m.id)} style={[styles.trackRow, active && styles.trackActive]}>
                  <View style={[styles.trackIcon, active && { backgroundColor: colors.accent }]}>
                    <Ionicons name={m.id === 'none' ? 'volume-mute' : 'musical-note'} size={18} color="#fff" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.trackName}>{m.name}</Text>
                    <Text style={styles.trackMood}>{m.mood}</Text>
                  </View>
                  {m.id !== 'none' && (
                    <Pressable onPress={() => toggleListen(m.id)} hitSlop={10} style={styles.listenBtn} accessibilityLabel={`Preview ${m.name}`}>
                      <Ionicons name={listening === m.id ? 'pause' : 'play'} size={16} color={colors.text} />
                    </Pressable>
                  )}
                  {active && <Ionicons name="checkmark-circle" size={22} color={colors.accent} style={{ marginLeft: 8 }} />}
                </Pressable>
              );
            })}
            <Text style={[type.caption, { marginTop: 4 }]}>Original tracks made for DayReel. Free to post anywhere.</Text>
          </View>
        )}

        {tool === 'clips' && (
          <View style={styles.px}>
            <Text style={styles.optLabel}>Days</Text>
            <Segmented
              options={(['thisMonth', 'lastMonth', 'last30', 'all'] as RangeId[]).map((r) => ({ value: r, label: rangeLabel(r) }))}
              value={range}
              onChange={setRange}
            />
            <Text style={styles.optLabel}>Which days</Text>
            <Segmented
              options={[
                { value: 'all', label: 'Every day' },
                { value: 'good', label: 'Good days 😄' },
              ]}
              value={moodFilter}
              onChange={setMoodFilter}
            />
            <Text style={styles.optLabel}>Order</Text>
            <Segmented
              options={[
                { value: 'oldest', label: 'Oldest first' },
                { value: 'newest', label: 'Newest first' },
                { value: 'shuffle', label: 'Shuffle' },
              ]}
              value={order}
              onChange={(o) => {
                setOrder(o);
                if (o === 'shuffle') setSeed((s) => s + 1);
              }}
            />
            <Text style={styles.optLabel}>Pace</Text>
            <Segmented options={PACES} value={pace} onChange={setPace} />
          </View>
        )}

        {tool === 'format' && (
          <View style={[styles.px, styles.formatRow]}>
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
        )}
      </View>

      <View style={styles.px}>
        <Button title="Create montage" icon="sparkles" onPress={() => create(false)} loading={busy === 'sd'} disabled={!!busy} style={{ marginTop: 22 }} />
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
        {busy && <Text style={[type.caption, { textAlign: 'center', marginTop: 12 }]}>Rendering your montage. This can take a minute…</Text>}
      </View>
    </ScrollView>
  );
}

function ToggleRow({
  icon,
  title,
  subtitle,
  value,
  onChange,
  last,
}: {
  icon: IconName;
  title: string;
  subtitle: string;
  value: boolean;
  onChange: (v: boolean) => void;
  last?: boolean;
}) {
  return (
    <View style={[styles.toggleRow, !last && styles.divider]}>
      <View style={styles.toggleIcon}>
        <Ionicons name={icon} size={17} color={colors.text} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.toggleTitle}>{title}</Text>
        <Text style={styles.toggleSub}>{subtitle}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.accent, false: colors.surface3 }}
        thumbColor="#fff"
        {...({ activeThumbColor: '#fff' } as object)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  px: { paddingHorizontal: 20 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', paddingHorizontal: 20, marginBottom: 16 },
  statPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.stroke,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.pill,
  },
  statText: { fontFamily: fonts.semibold, color: colors.text, fontSize: 13 },
  tools: { flexDirection: 'row', paddingHorizontal: 20, gap: 6, marginTop: 18 },
  tool: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: 62,
    borderRadius: 18,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.stroke,
    gap: 4,
  },
  toolActive: { backgroundColor: colors.surface3, borderColor: colors.strokeStrong },
  toolText: { fontFamily: fonts.semibold, fontSize: 10.5, color: colors.muted },
  panel: { marginTop: 16, minHeight: 120 },
  filterItem: { alignItems: 'center', width: 72 },
  filterThumb: { width: 72, height: 96, borderRadius: 16, overflow: 'hidden', backgroundColor: colors.surface2, borderWidth: 2, borderColor: 'transparent' },
  filterThumbActive: { borderColor: colors.accent },
  filterName: { fontFamily: fonts.semibold, fontSize: 12, color: colors.muted, marginTop: 7 },
  sliderRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4 },
  sliderLabel: { fontFamily: fonts.semibold, color: colors.text, fontSize: 13.5, width: 82 },
  sliderValue: { fontFamily: fonts.semibold, color: colors.muted, fontSize: 12.5, width: 34, textAlign: 'right' },
  resetBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'center', marginTop: 8, padding: 6 },
  resetText: { fontFamily: fonts.semibold, color: colors.muted, fontSize: 12.5 },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.stroke, paddingHorizontal: 14 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13 },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.stroke },
  toggleIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: colors.surface3, alignItems: 'center', justifyContent: 'center' },
  toggleTitle: { fontFamily: fonts.semibold, color: colors.text, fontSize: 15 },
  toggleSub: { fontFamily: fonts.regular, color: colors.muted, fontSize: 12.5, marginTop: 1 },
  input: {
    backgroundColor: colors.surface2,
    color: colors.text,
    borderRadius: radius.sm,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    fontFamily: fonts.semibold,
    marginBottom: 12,
  },
  trackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.stroke,
  },
  trackActive: { borderColor: colors.accent, backgroundColor: 'rgba(255,90,95,0.07)' },
  trackIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.surface3, alignItems: 'center', justifyContent: 'center' },
  trackName: { fontFamily: fonts.semibold, color: colors.text, fontSize: 15 },
  trackMood: { fontFamily: fonts.medium, color: colors.muted, fontSize: 12.5, marginTop: 1 },
  listenBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.surface3, alignItems: 'center', justifyContent: 'center' },
  optLabel: { ...type.overline, marginTop: 14, marginBottom: 8 },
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
  resultRow: { flexDirection: 'row', gap: 12, marginTop: 16 },
});
