import { Alert } from 'react-native';

/** One place for "are you sure", so it reads the same everywhere. */
export function confirm(title: string, message: string, action: string, destructive = true): Promise<boolean> {
  return new Promise((done) =>
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel', onPress: () => done(false) },
      { text: action, style: destructive ? 'destructive' : 'default', onPress: () => done(true) },
    ], { cancelable: true, onDismiss: () => done(false) }));
}

export const tell = (title: string, message: string) => Alert.alert(title, message);
