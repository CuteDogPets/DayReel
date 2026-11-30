/** Web preview only: video editing runs natively on the phone. */
export async function trimVideo(): Promise<string> {
  throw new Error('Video trimming is only available in the phone app.');
}

export async function composeMontage(): Promise<string> {
  throw new Error('Montage export is only available in the phone app.');
}
