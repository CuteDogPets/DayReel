import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import mobileAds, {
  AdEventType,
  AdsConsent,
  BannerAd,
  BannerAdSize,
  InterstitialAd,
  RewardedAd,
  RewardedAdEventType,
} from 'react-native-google-mobile-ads';
import { AD_UNITS, INTERSTITIAL_COOLDOWN_MS } from './config';

let adsReady = false;
const readyListeners = new Set<(ready: boolean) => void>();

/**
 * Shows Google's consent form where required (EU/UK/Switzerland under GDPR, some US states),
 * then starts the Mobile Ads SDK if ads may be requested.
 */
export async function initAds() {
  try {
    const consent = await AdsConsent.gatherConsent();
    if (!consent.canRequestAds) return;
  } catch {
    // Consent failure (e.g. offline): we can still try; the SDK will serve limited ads if allowed.
  }
  try {
    await mobileAds().initialize();
    adsReady = true;
    readyListeners.forEach((l) => l(true));
    preloadInterstitial();
  } catch {
    adsReady = false;
  }
}

export function useAdsReady() {
  const [ready, setReady] = useState(adsReady);
  useEffect(() => {
    readyListeners.add(setReady);
    return () => {
      readyListeners.delete(setReady);
    };
  }, []);
  return ready;
}

export async function openPrivacyOptions() {
  try {
    await AdsConsent.showPrivacyOptionsForm();
  } catch {
    // Not required in this region
  }
}

/**
 * Shows a rewarded ad. Resolves true if the reward should be granted.
 * If no ad can be loaded (offline, no fill, no consent) we grant the reward anyway,
 * so users are never blocked by our ad setup.
 */
export function showRewarded(): Promise<boolean> {
  if (!adsReady) return Promise.resolve(true);
  return new Promise((resolve) => {
    const ad = RewardedAd.createForAdRequest(AD_UNITS.rewarded);
    let earned = false;
    let settled = false;
    const subs: Array<() => void> = [];
    const finish = (value: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      subs.forEach((u) => u());
      resolve(value);
    };
    const timer = setTimeout(() => finish(true), 15000);
    subs.push(
      ad.addAdEventListener(RewardedAdEventType.LOADED, () => {
        clearTimeout(timer);
        ad.show().catch(() => finish(true));
      }),
      ad.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => {
        earned = true;
      }),
      ad.addAdEventListener(AdEventType.CLOSED, () => finish(earned)),
      ad.addAdEventListener(AdEventType.ERROR, () => finish(true))
    );
    ad.load();
  });
}

let interstitial: InterstitialAd | null = null;
let interstitialLoaded = false;
let lastInterstitialAt = 0;

function preloadInterstitial() {
  if (!adsReady) return;
  interstitialLoaded = false;
  interstitial = InterstitialAd.createForAdRequest(AD_UNITS.interstitial);
  interstitial.addAdEventListener(AdEventType.LOADED, () => {
    interstitialLoaded = true;
  });
  interstitial.addAdEventListener(AdEventType.CLOSED, () => preloadInterstitial());
  interstitial.addAdEventListener(AdEventType.ERROR, () => {
    interstitialLoaded = false;
  });
  interstitial.load();
}

/** Shows an interstitial at a natural pause, at most once per cooldown window. */
export function maybeShowInterstitial() {
  if (!adsReady) return;
  const now = Date.now();
  if (now - lastInterstitialAt < INTERSTITIAL_COOLDOWN_MS) return;
  if (interstitial && interstitialLoaded) {
    lastInterstitialAt = now;
    interstitial.show().catch(() => preloadInterstitial());
  } else {
    preloadInterstitial();
  }
}

export function Banner() {
  const ready = useAdsReady();
  if (!ready) return null;
  return (
    <View style={{ alignItems: 'center' }}>
      <BannerAd unitId={AD_UNITS.banner} size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER} />
    </View>
  );
}
