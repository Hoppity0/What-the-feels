import * as SecureStore from 'expo-secure-store';

/**
 * iOS Keychain / Android Keystore. "This device only" keeps keys out of iCloud and
 * iTunes backups, and readable only while the phone is unlocked.
 */
const options = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

export const keychain = {
  get: (k: string) => SecureStore.getItemAsync(k, options),
  set: (k: string, v: string) => SecureStore.setItemAsync(k, v, options),
  del: (k: string) => SecureStore.deleteItemAsync(k, options),
};
