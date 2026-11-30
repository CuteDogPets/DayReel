import { Platform } from 'react-native';
import { TestIds } from 'react-native-google-mobile-ads';

/**
 * AdMob setup.
 * Keep USE_TEST_ADS = true while testing. Clicking real ads on your own device can get your AdMob account banned.
 * Before publishing: create the app + ad units at https://admob.google.com, paste the IDs below,
 * set USE_TEST_ADS = false, and replace the app IDs in app.json (react-native-google-mobile-ads plugin).
 */
export const USE_TEST_ADS = true;

const REAL_IDS = {
  android: {
    banner: 'ca-app-pub-xxxxxxxxxxxxxxxx/xxxxxxxxxx',
    interstitial: 'ca-app-pub-xxxxxxxxxxxxxxxx/xxxxxxxxxx',
    rewarded: 'ca-app-pub-xxxxxxxxxxxxxxxx/xxxxxxxxxx',
  },
  ios: {
    banner: 'ca-app-pub-xxxxxxxxxxxxxxxx/xxxxxxxxxx',
    interstitial: 'ca-app-pub-xxxxxxxxxxxxxxxx/xxxxxxxxxx',
    rewarded: 'ca-app-pub-xxxxxxxxxxxxxxxx/xxxxxxxxxx',
  },
};

const platformIds = Platform.OS === 'ios' ? REAL_IDS.ios : REAL_IDS.android;

export const AD_UNITS = {
  banner: USE_TEST_ADS ? TestIds.ADAPTIVE_BANNER : platformIds.banner,
  interstitial: USE_TEST_ADS ? TestIds.INTERSTITIAL : platformIds.interstitial,
  rewarded: USE_TEST_ADS ? TestIds.REWARDED : platformIds.rewarded,
};

/** Minimum time between two interstitial ads. */
export const INTERSTITIAL_COOLDOWN_MS = 3 * 60 * 1000;

/** Longest raw recording before the user picks their second. */
export const MAX_RECORD_SECONDS = 5;
