import { requireNativeModule } from 'expo-modules-core';

export type MontageClip = { path: string; stamp: string; caption: string };

export type MontageSpec = {
  clips: MontageClip[];
  clipMs: number;
  width: number;
  height: number;
  filter: { grayscale: boolean; brightness: number; contrast: number; saturation: number; warmth: number };
  text: { title: string; titleClips: number; dateStamp: boolean; captions: boolean };
  /** Local file path or file:// URI of an audio track, looped under the video. */
  musicPath?: string;
};

type DayreelVideoNative = {
  /** Cuts `durationMs` of video starting at `startMs`, re-encodes to H.264 without audio. Resolves with the output path. */
  trimVideo(inputUri: string, startMs: number, durationMs: number, outputPath: string): Promise<string>;
  /** Builds a montage from a JSON-encoded MontageSpec. Resolves with the output path. */
  composeMontage(specJson: string, outputPath: string): Promise<string>;
};

const Native = requireNativeModule<DayreelVideoNative>('DayreelVideo');

const stripScheme = (p: string) => p.replace(/^file:\/\//, '');

export function trimVideo(inputUri: string, startMs: number, durationMs: number, outputUri: string) {
  return Native.trimVideo(inputUri, Math.round(startMs), Math.round(durationMs), stripScheme(outputUri));
}

export function composeMontage(spec: MontageSpec, outputUri: string) {
  const clean: MontageSpec = {
    ...spec,
    clipMs: Math.round(spec.clipMs),
    musicPath: spec.musicPath ? stripScheme(spec.musicPath) : undefined,
  };
  return Native.composeMontage(JSON.stringify(clean), stripScheme(outputUri));
}
