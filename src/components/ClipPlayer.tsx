import { useVideoPlayer, VideoView } from 'expo-video';
import React from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { colors, radius } from '../theme';

export type ClipPlayerProps = {
  uri: string;
  /** Optional still image, used on platforms without video playback (web preview). */
  poster?: string | null;
  style?: StyleProp<ViewStyle>;
  muted?: boolean;
  contentFit?: 'cover' | 'contain';
  controls?: boolean;
};

/** Muted, looping player for a single day's clip or an exported montage. */
export function ClipPlayer({ uri, style, muted = true, contentFit = 'cover', controls = false }: ClipPlayerProps) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
    p.muted = muted;
    p.play();
  });
  return <VideoView player={player} style={[styles.video, style]} contentFit={contentFit} nativeControls={controls} />;
}

const styles = StyleSheet.create({
  video: { width: '100%', aspectRatio: 9 / 16, borderRadius: radius.xl, overflow: 'hidden', backgroundColor: colors.surface },
});
