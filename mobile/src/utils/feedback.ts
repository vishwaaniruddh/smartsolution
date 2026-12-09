import { Alert, Platform, Share } from 'react-native';
import { translateStatic } from '../i18n/I18nContext';

/**
 * Show an informational or error alert across native and web runtimes.
 */
export function notify(title: string, message?: string): void {
  const tTitle = translateStatic(title);
  const tMessage = message !== undefined ? translateStatic(message) : undefined;
  const full = tMessage ? `${tTitle}: ${tMessage}` : tTitle;
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.alert(full);
    return;
  }
  Alert.alert(tTitle, tMessage);
}

/**
 * Prompt the user for confirmation asynchronously on both native and web.
 */
export function confirmAction(
  title: string,
  message: string,
  confirmLabel = 'Confirm',
  destructive = false
): Promise<boolean> {
  const tTitle = translateStatic(title);
  const tMessage = translateStatic(message);
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    return Promise.resolve(window.confirm(`${tTitle}\n\n${tMessage}`));
  }
  return new Promise((resolve) => {
    Alert.alert(tTitle, tMessage, [
      { text: translateStatic('Cancel'), style: 'cancel', onPress: () => resolve(false) },
      {
        text: translateStatic(confirmLabel),
        style: destructive ? 'destructive' : 'default',
        onPress: () => resolve(true),
      },
    ]);
  });
}

/**
 * Generate a 10-character mixed password matching web password generator rules.
 */
export function generateStrongPassword(length = 10): string {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*';
  let pass = '';
  for (let i = 0; i < length; i++) {
    pass += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return pass;
}

/**
 * Share or copy text content cleanly on native and web.
 */
export async function shareTextOrCopy(title: string, text: string): Promise<void> {
  if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
    await navigator.clipboard.writeText(text);
    notify(title, 'Copied to clipboard.');
    return;
  }
  try {
    await Share.share({ title: translateStatic(title), message: text });
  } catch {
    notify(title, text);
  }
}

/**
 * Export CSV string via download on web or system share sheet on mobile.
 */
export async function exportCsvContent(filename: string, csvText: string): Promise<void> {
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return;
  }
  await Share.share({ title: filename, message: csvText });
}
