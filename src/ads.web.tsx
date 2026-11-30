/** Web preview only: AdMob does not run in a browser, so this shows placeholders. */
import React from 'react';
import { Text, View } from 'react-native';
import { colors, fonts } from './theme';

export async function initAds() {}
export function useAdsReady() {
  return false;
}
export async function openPrivacyOptions() {}
export async function showRewarded() {
  return true;
}
export function maybeShowInterstitial() {}

export function Banner() {
  return (
    <View
      style={{
        width: 320,
        height: 50,
        borderRadius: 10,
        backgroundColor: colors.surface2,
        borderWidth: 1,
        borderColor: colors.stroke,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ fontFamily: fonts.medium, color: colors.muted, fontSize: 12 }}>Test ad · 320×50 banner</Text>
    </View>
  );
}
