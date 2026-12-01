import { Asset } from 'expo-asset';
import type { MusicId } from './edit';

/** Original tracks bundled with the app (synthesized for DayReel, free to use). */
export const MUSIC_FILES: Record<Exclude<MusicId, 'none'>, number> = {
  chill: require('../../assets/music/chill.m4a'),
  upbeat: require('../../assets/music/upbeat.m4a'),
  dreamy: require('../../assets/music/dreamy.m4a'),
};

/** Local file URI of a bundled track, for the native exporter. */
export async function musicFileUri(id: MusicId): Promise<string | undefined> {
  if (id === 'none') return undefined;
  const asset = Asset.fromModule(MUSIC_FILES[id]);
  await asset.downloadAsync();
  return asset.localUri ?? undefined;
}
