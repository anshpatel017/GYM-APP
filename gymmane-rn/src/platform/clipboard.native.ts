/**
 * Native: reading the clipboard (Dart's Clipboard.getData) and picking a text
 * file (Dart's file_picker) for the plan import sheet. Both were stubs that
 * returned null, so Paste and Choose file did nothing on a phone.
 */
import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';

export async function readClipboardText(): Promise<string | null> {
  try {
    const text = await Clipboard.getStringAsync();
    return text.trim() === '' ? null : text;
  } catch {
    return null;
  }
}

export async function writeClipboardText(text: string): Promise<boolean> {
  try {
    await Clipboard.setStringAsync(text);
    return true;
  } catch {
    return false;
  }
}

export async function pickTextFile(): Promise<string | null> {
  try {
    const res = await DocumentPicker.getDocumentAsync({
      // Dart's picker takes json/txt/csv; '*/*' keeps anything the user insists
      // on, and parsePlan decides whether it makes sense.
      type: ['application/json', 'text/plain', 'text/csv', '*/*'],
      copyToCacheDirectory: true,
    });
    if (res.canceled) return null;
    const uri = res.assets[0]?.uri;
    if (uri == null) return null;
    const text = await FileSystem.readAsStringAsync(uri);
    return text.trim() === '' ? null : text;
  } catch {
    return null;
  }
}

export type { PickedAudio } from './clipboard';

/**
 * Dart _pickAlarmSound: FilePicker with AlarmStore.audioExtensions. The system
 * document picker is used rather than the photo picker, so it works wherever
 * DocumentsUI does.
 */
export async function pickAudioFile(): Promise<{ uri: string; name: string } | null> {
  try {
    const res = await DocumentPicker.getDocumentAsync({
      type: 'audio/*',
      copyToCacheDirectory: true,
    });
    if (res.canceled) return null;
    const a = res.assets[0];
    if (a == null) return null;
    return { uri: a.uri, name: a.name };
  } catch {
    return null;
  }
}
