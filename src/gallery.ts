import * as ImagePicker from 'expo-image-picker';
import { Alert } from 'react-native';

/** Lets the user pick a video from their gallery. Returns its uri or null if cancelled. */
export async function pickVideoFromGallery(): Promise<string | null> {
  try {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['videos'],
      allowsMultipleSelection: false,
      quality: 1,
    });
    if (res.canceled || !res.assets?.length) return null;
    return res.assets[0].uri;
  } catch (e) {
    Alert.alert('Could not open gallery', String((e as Error)?.message ?? e));
    return null;
  }
}

