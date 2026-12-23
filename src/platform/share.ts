import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

/** Writes a file, opens the share sheet, then removes the readable copy from the phone. */
export async function shareText(name: string, text: string, mimeType: string) {
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  file.write(text);
  try {
    await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: 'Save your entries' });
  } finally {
    if (file.exists) file.delete();
  }
}
