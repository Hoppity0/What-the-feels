import { PREVIEW } from '../config';

export async function shareText(name: string, text: string, mimeType: string): Promise<void> {
  if (PREVIEW) throw new Error("This preview can't save files. The real app can.");
  const url = URL.createObjectURL(new Blob([text], { type: mimeType }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
