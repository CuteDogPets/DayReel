/** Web preview only: shows the clip's still image instead of playing video. */
import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { colors, radius } from '../theme';
import type { ClipPlayerProps } from './ClipPlayer';

export function ClipPlayer({ poster, style, contentFit = 'cover' }: ClipPlayerProps) {
  return (
    <View style={[styles.box, style]}>
      {poster ? <Image source={{ uri: poster }} style={StyleSheet.absoluteFill} resizeMode={contentFit} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: '100%', aspectRatio: 9 / 16, borderRadius: radius.xl, overflow: 'hidden', backgroundColor: colors.surface },
});
