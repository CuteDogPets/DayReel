import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions, type CameraType } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, IconButton } from '../components/ui';
import { MAX_RECORD_SECONDS } from '../config';
import { prettyDate } from '../dates';
import type { RootScreenProps } from '../navigation';
import { promptFor } from '../prompts';
import { colors, fonts, gradients, radius, type } from '../theme';

export function CaptureScreen({ navigation, route }: RootScreenProps<'Capture'>) {
  const { date } = route.params;
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<CameraType>('back');
  const [ready, setReady] = useState(false);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const cameraRef = useRef<CameraView>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current) clearInterval(timerRef.current);
    },
    []
  );

  if (!permission) return <View style={styles.screen} />;

  if (!permission.granted) {
    return (
      <View style={[styles.screen, styles.center]}>
        <LinearGradient colors={gradients.night} style={StyleSheet.absoluteFill} />
        <View style={styles.permIcon}>
          <Ionicons name="camera-outline" size={36} color={colors.text} />
        </View>
        <Text style={[type.title, { textAlign: 'center', marginTop: 22 }]}>Allow camera access</Text>
        <Text style={[type.body, { color: colors.muted, textAlign: 'center', marginTop: 8 }]}>
          DayReel uses the camera to record your second of the day. Videos never leave your phone.
        </Text>
        <View style={{ alignSelf: 'stretch', gap: 12, marginTop: 28 }}>
          <Button title="Allow camera" onPress={requestPermission} />
          <Button title="Not now" variant="secondary" onPress={() => navigation.goBack()} />
        </View>
      </View>
    );
  }

  const start = async () => {
    if (!cameraRef.current || !ready || recording) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setRecording(true);
    setElapsed(0);
    const startedAt = Date.now();
    timerRef.current = setInterval(() => setElapsed((Date.now() - startedAt) / 1000), 100);
    try {
      const result = await cameraRef.current.recordAsync({ maxDuration: MAX_RECORD_SECONDS });
      if (result?.uri) navigation.replace('Trim', { date, sourceUri: result.uri, deleteSource: true });
    } catch (e) {
      Alert.alert('Recording failed', String((e as Error)?.message ?? e));
    } finally {
      if (timerRef.current) clearInterval(timerRef.current);
      setRecording(false);
    }
  };

  const stop = () => cameraRef.current?.stopRecording();

  const segments = Array.from({ length: MAX_RECORD_SECONDS }, (_, i) => Math.max(0, Math.min(1, elapsed - i)));

  return (
    <View style={styles.screen}>
      <CameraView ref={cameraRef} style={StyleSheet.absoluteFill} facing={facing} mode="video" mute videoQuality="1080p" onCameraReady={() => setReady(true)} />
      <LinearGradient colors={['rgba(0,0,0,0.6)', 'transparent']} style={styles.topScrim} />
      <LinearGradient colors={['transparent', 'rgba(0,0,0,0.7)']} style={styles.bottomScrim} />

      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <View style={styles.segments}>
          {segments.map((p, i) => (
            <View key={i} style={styles.segmentTrack}>
              <View style={[styles.segmentFill, { width: `${p * 100}%` }]} />
            </View>
          ))}
        </View>
        <View style={styles.topRow}>
          <IconButton icon="close" onPress={() => !recording && navigation.goBack()} />
          <View style={styles.promptCard}>
            <Text style={styles.promptDate}>{prettyDate(date)}</Text>
            <Text style={styles.promptText} numberOfLines={2}>
              {promptFor(date)}
            </Text>
          </View>
          <IconButton icon="camera-reverse-outline" onPress={() => !recording && setFacing((f) => (f === 'back' ? 'front' : 'back'))} />
        </View>
      </View>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + 28 }]}>
        <View style={styles.timer}>
          {recording && <View style={styles.liveDot} />}
          <Text style={styles.timerText}>{recording ? `${elapsed.toFixed(1)}s` : `Up to ${MAX_RECORD_SECONDS}s`}</Text>
        </View>
        <Pressable onPress={recording ? stop : start} disabled={!ready} style={({ pressed }) => [styles.shutterOuter, pressed && { transform: [{ scale: 0.95 }] }]}>
          <View style={[styles.shutterInner, recording && styles.shutterRecording]} />
        </Pressable>
        <Text style={styles.hint}>{recording ? 'Tap to stop' : 'Tap to record, then pick your best second'}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000' },
  center: { alignItems: 'center', justifyContent: 'center', padding: 28 },
  permIcon: { width: 84, height: 84, borderRadius: 28, backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' },
  topScrim: { position: 'absolute', top: 0, left: 0, right: 0, height: 200 },
  bottomScrim: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 260 },
  top: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 16 },
  segments: { flexDirection: 'row', gap: 4, marginBottom: 12 },
  segmentTrack: { flex: 1, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.3)', overflow: 'hidden' },
  segmentFill: { height: 3, backgroundColor: '#fff' },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  promptCard: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 9 },
  promptDate: { fontFamily: fonts.semibold, color: 'rgba(255,255,255,0.7)', fontSize: 11.5 },
  promptText: { fontFamily: fonts.semibold, color: '#fff', fontSize: 14, marginTop: 1 },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' },
  timer: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(0,0,0,0.45)', paddingHorizontal: 14, paddingVertical: 7, borderRadius: radius.pill, marginBottom: 22 },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.accent },
  timerText: { fontFamily: fonts.bold, color: '#fff', fontSize: 14 },
  shutterOuter: { width: 88, height: 88, borderRadius: 44, borderWidth: 5, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  shutterInner: { width: 66, height: 66, borderRadius: 33, backgroundColor: colors.accent },
  shutterRecording: { width: 32, height: 32, borderRadius: 9 },
  hint: { fontFamily: fonts.medium, color: 'rgba(255,255,255,0.8)', fontSize: 13, marginTop: 18 },
});
