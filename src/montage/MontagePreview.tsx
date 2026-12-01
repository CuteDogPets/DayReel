import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import type { Entry } from '../db';
import { colors, fonts, radius } from '../theme';
import { formatStamp, previewTint, toPreviewFilter, type Adjustments, type FilterPreset, type TextOptions } from './edit';

type Props = {
  clips: Entry[];
  preset: FilterPreset;
  adjust: Adjustments;
  text: TextOptions;
  clipMs: number;
  ratio: number;
  maxHeight: number;
  musicName?: string;
};

/** Live slideshow preview of the montage: each day's still frame with the chosen look and text. */
export function MontagePreview({ clips, preset, adjust, text, clipMs, ratio, maxHeight, musicName }: Props) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const count = clips.length;

  useEffect(() => {
    setIndex(0);
  }, [count]);

  useEffect(() => {
    if (!playing || count < 2) return;
    const id = setInterval(() => setIndex((i) => (i + 1) % count), Math.max(clipMs, 350));
    return () => clearInterval(id);
  }, [playing, count, clipMs]);

  const clip = clips[Math.min(index, count - 1)];
  const tint = previewTint(preset, adjust);
  const frame: ViewStyle = ratio >= 1 ? { width: '100%', aspectRatio: ratio } : { height: maxHeight, aspectRatio: ratio };
  const filterStyle = { filter: toPreviewFilter(preset, adjust) } as unknown as ViewStyle;
  const segments = Math.min(count, 24);

  return (
    <View style={[styles.frame, frame]}>
      {clip ? (
        <>
          <View style={[StyleSheet.absoluteFill, filterStyle]}>
            {clip.thumbUri ? <Image source={{ uri: clip.thumbUri }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : null}
          </View>
          {tint && <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: tint.color, opacity: tint.opacity }]} />}

          {segments > 1 && (
            <View style={styles.progress}>
              {Array.from({ length: segments }, (_, i) => {
                const active = Math.floor((index / count) * segments);
                return <View key={i} style={[styles.progressSeg, i <= active && styles.progressOn]} />;
              })}
            </View>
          )}

          {text.showDate && (
            <View style={[styles.label, styles.dateLabel]}>
              <Text style={[styles.labelText, { fontSize: 11 }]}>{formatStamp(clip.date)}</Text>
            </View>
          )}
          {text.showTitle && index < Math.max(1, Math.ceil(1500 / clipMs)) && text.title.trim() !== '' && (
            <View style={styles.titleWrap} pointerEvents="none">
              <View style={styles.label}>
                <Text style={[styles.labelText, styles.titleText]} numberOfLines={1}>
                  {text.title}
                </Text>
              </View>
            </View>
          )}
          {text.showCaptions && clip.caption !== '' && (
            <View style={styles.captionWrap} pointerEvents="none">
              <View style={styles.label}>
                <Text style={styles.labelText} numberOfLines={1}>
                  {clip.caption}
                </Text>
              </View>
            </View>
          )}

          <View style={styles.bottomBar}>
            <Pressable onPress={() => setPlaying((p) => !p)} style={styles.playBtn} hitSlop={8} accessibilityLabel={playing ? 'Pause preview' : 'Play preview'}>
              <Ionicons name={playing ? 'pause' : 'play'} size={16} color="#fff" />
            </Pressable>
            {musicName ? (
              <View style={styles.musicChip}>
                <Ionicons name="musical-notes" size={12} color="#fff" />
                <Text style={styles.musicText} numberOfLines={1}>
                  {musicName}
                </Text>
              </View>
            ) : null}
            <View style={{ flex: 1 }} />
            <Text style={styles.counter}>
              {index + 1}/{count}
            </Text>
          </View>
        </>
      ) : (
        <View style={styles.empty}>
          <Ionicons name="film-outline" size={32} color={colors.muted} />
          <Text style={styles.emptyText}>No clips match these settings</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { alignSelf: 'center', borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.stroke },
  progress: { position: 'absolute', top: 10, left: 10, right: 10, flexDirection: 'row', gap: 3 },
  progressSeg: { flex: 1, height: 2.5, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.3)' },
  progressOn: { backgroundColor: '#fff' },
  label: { backgroundColor: 'rgba(0,0,0,0.45)', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 3 },
  labelText: { fontFamily: fonts.bold, color: '#fff', fontSize: 13 },
  dateLabel: { position: 'absolute', top: 22, left: 12 },
  titleWrap: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  titleText: { fontFamily: fonts.black, fontSize: 24, letterSpacing: -0.5 },
  captionWrap: { position: 'absolute', left: 12, right: 12, bottom: 52, alignItems: 'center' },
  bottomBar: { position: 'absolute', left: 10, right: 12, bottom: 10, flexDirection: 'row', alignItems: 'center', gap: 8 },
  playBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center' },
  musicChip: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(0,0,0,0.5)', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, maxWidth: 160 },
  musicText: { fontFamily: fonts.semibold, color: '#fff', fontSize: 11.5 },
  counter: { fontFamily: fonts.semibold, color: 'rgba(255,255,255,0.85)', fontSize: 11.5 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },
  emptyText: { fontFamily: fonts.medium, color: colors.muted, marginTop: 8, textAlign: 'center' },
});
