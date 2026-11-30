import { Ionicons } from '@expo/vector-icons';
import Slider from '@react-native-community/slider';
import { useVideoPlayer, VideoView } from 'expo-video';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, IconButton, MoodPicker } from '../components/ui';
import { prettyDate } from '../dates';
import { getEntry } from '../db';
import type { RootScreenProps } from '../navigation';
import { saveDayClip } from '../storage';
import { colors, fonts, radius, type } from '../theme';

const CLIP_SECONDS = 1;

export function TrimScreen({ navigation, route }: RootScreenProps<'Trim'>) {
  const { date, sourceUri, deleteSource } = route.params;
  const insets = useSafeAreaInsets();
  const [duration, setDuration] = useState(0);
  const [start, setStart] = useState(0);
  const [mood, setMood] = useState<number | null>(null);
  const [caption, setCaption] = useState('');
  const [saving, setSaving] = useState(false);
  const startRef = useRef(0);

  const player = useVideoPlayer(sourceUri, (p) => {
    p.muted = true;
    p.loop = true;
    p.play();
  });

  useEffect(() => {
    getEntry(date).then((e) => {
      if (e) {
        setMood(e.mood);
        setCaption(e.caption);
      }
    });
  }, [date]);

  // Read duration once loaded, and loop playback inside the selected second.
  useEffect(() => {
    const id = setInterval(() => {
      try {
        if (!duration && player.duration > 0) setDuration(player.duration);
        const s = startRef.current;
        const t = player.currentTime;
        if (t < s - 0.05 || t > s + CLIP_SECONDS) player.currentTime = s;
      } catch {
        // player released
      }
    }, 80);
    return () => clearInterval(id);
  }, [player, duration]);

  const maxStart = Math.max(0, duration - CLIP_SECONDS);

  const onSlide = (v: number) => {
    startRef.current = v;
    setStart(v);
    try {
      player.currentTime = v;
    } catch {
      // ignore
    }
  };

  const onSave = async () => {
    setSaving(true);
    try {
      player.pause();
      await saveDayClip({
        date,
        sourceUri,
        startMs: start * 1000,
        durationMs: Math.min(CLIP_SECONDS, duration || CLIP_SECONDS) * 1000,
        mood,
        caption,
        deleteSource,
      });
      navigation.popToTop();
    } catch (e) {
      setSaving(false);
      Alert.alert('Could not save clip', String((e as Error)?.message ?? e));
    }
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ paddingBottom: 130 + insets.bottom }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <View style={styles.videoWrap}>
          <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="cover" nativeControls={false} />
          <LinearGradient colors={['rgba(0,0,0,0.55)', 'transparent']} style={styles.topScrim} />
          <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
            <IconButton icon="close" onPress={() => navigation.goBack()} />
            <View style={styles.datePill}>
              <Text style={styles.datePillText}>{prettyDate(date)}</Text>
            </View>
            <View style={{ width: 44 }} />
          </View>
          <View style={styles.loopPill}>
            <Ionicons name="repeat" size={13} color="#fff" />
            <Text style={styles.loopText}>Looping your second</Text>
          </View>
        </View>

        <View style={styles.sheet}>
          <View style={styles.sheetHandle} />
          <Text style={type.title}>Pick your best second</Text>

          <View style={styles.trimCard}>
            <View style={styles.trimHeader}>
              <Text style={type.label}>Start</Text>
              <Text style={styles.trimTime}>
                {start.toFixed(1)}s<Text style={styles.trimOf}> / {duration ? duration.toFixed(1) : '–'}s</Text>
              </Text>
            </View>
            {maxStart > 0 ? (
              <Slider
                style={{ marginTop: 4, height: 36 }}
                minimumValue={0}
                maximumValue={maxStart}
                step={0.1}
                value={start}
                onValueChange={onSlide}
                minimumTrackTintColor={colors.accent}
                maximumTrackTintColor={colors.surface3}
                thumbTintColor="#fff"
              />
            ) : (
              <Text style={[type.caption, { marginTop: 8 }]}>{duration ? 'This clip is already one second long.' : 'Loading video…'}</Text>
            )}
          </View>

          <Text style={styles.section}>How did today feel?</Text>
          <MoodPicker value={mood} onChange={setMood} />

          <Text style={styles.section}>Add a note</Text>
          <TextInput
            value={caption}
            onChangeText={setCaption}
            placeholder="Sunset walk by the canal"
            placeholderTextColor={colors.muted}
            maxLength={80}
            style={styles.input}
          />
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 14 }]}>
        <Button title="Save this second" icon="checkmark" onPress={onSave} loading={saving} disabled={!duration} />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  videoWrap: { height: 440, backgroundColor: '#000' },
  topScrim: { position: 'absolute', left: 0, right: 0, top: 0, height: 140 },
  topBar: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  datePill: { backgroundColor: 'rgba(0,0,0,0.45)', paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill },
  datePillText: { fontFamily: fonts.semibold, color: '#fff', fontSize: 13.5 },
  loopPill: {
    position: 'absolute',
    bottom: 42,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0,0,0,0.5)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
  },
  loopText: { fontFamily: fonts.semibold, color: '#fff', fontSize: 12.5 },
  sheet: { marginTop: -26, backgroundColor: colors.bg, borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingHorizontal: 20, paddingTop: 10 },
  sheetHandle: { width: 40, height: 5, borderRadius: 3, backgroundColor: colors.surface3, alignSelf: 'center', marginBottom: 16 },
  trimCard: { marginTop: 16, backgroundColor: colors.surface, borderRadius: radius.lg, padding: 16, borderWidth: 1, borderColor: colors.stroke },
  trimHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  trimTime: { fontFamily: fonts.bold, color: colors.text, fontSize: 18 },
  trimOf: { fontFamily: fonts.medium, color: colors.muted, fontSize: 13 },
  section: { ...type.overline, marginTop: 24, marginBottom: 10 },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.stroke,
    color: colors.text,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    paddingVertical: 15,
    fontSize: 15,
    fontFamily: fonts.medium,
  },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 12, backgroundColor: colors.bg },
});
