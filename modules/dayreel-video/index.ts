import { requireNativeModule } from 'expo-modules-core';

type DayreelVideoNative = {
  /** Cuts `durationMs` of video starting at `startMs`, re-encodes to H.264 without audio. Resolves with the output path. */
  trimVideo(inputUri: string, startMs: number, durationMs: number, outputPath: string): Promise<string>;
  /** Joins clips, taking the first `clipMs` of each, scaled/cropped to width x height. Resolves with the output path. */
  composeMontage(inputPaths: string[], clipMs: number, width: number, height: number, outputPath: string): Promise<string>;
};

const Native = requireNativeModule<DayreelVideoNative>('DayreelVideo');

const stripScheme = (p: string) => p.replace(/^file:\/\//, '');

export function trimVideo(inputUri: string, startMs: number, durationMs: number, outputUri: string) {
  return Native.trimVideo(inputUri, Math.round(startMs), Math.round(durationMs), stripScheme(outputUri));
}

export function composeMontage(inputUris: string[], clipMs: number, width: number, height: number, outputUri: string) {
  return Native.composeMontage(inputUris, Math.round(clipMs), width, height, stripScheme(outputUri));
}
