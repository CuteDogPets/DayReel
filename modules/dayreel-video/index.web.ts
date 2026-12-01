/** Web preview only: video editing runs natively on the phone. */
export type MontageClip = { path: string; stamp: string; caption: string };

export type MontageSpec = {
  clips: MontageClip[];
  clipMs: number;
  width: number;
  height: number;
  filter: { grayscale: boolean; brightness: number; contrast: number; saturation: number; warmth: number };
  text: { title: string; titleClips: number; dateStamp: boolean; captions: boolean };
  musicPath?: string;
};

export async function trimVideo(..._args: unknown[]): Promise<string> {
  throw new Error('Video trimming is only available in the phone app.');
}

export async function composeMontage(..._args: unknown[]): Promise<string> {
  throw new Error('Montage export is only available in the phone app.');
}
