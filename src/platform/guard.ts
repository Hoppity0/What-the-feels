import * as LocalAuthentication from 'expo-local-authentication';
import * as ScreenCapture from 'expo-screen-capture';
import { Platform } from 'react-native';

/** True if the phone has a passcode, fingerprint or face set up to lock the app with. */
export const canLock = async () =>
  (await LocalAuthentication.getEnrolledLevelAsync()) !== LocalAuthentication.SecurityLevel.NONE;

export const unlock = async (promptMessage: string) =>
  (await LocalAuthentication.authenticateAsync({ promptMessage, disableDeviceFallback: false })).success;

/** Android also blocks screenshots while this is on. iOS blurs the app in the switcher. */
export async function setHidden(on: boolean) {
  if (Platform.OS === 'ios') {
    await (on ? ScreenCapture.enableAppSwitcherProtectionAsync(1) : ScreenCapture.disableAppSwitcherProtectionAsync());
  } else {
    await (on ? ScreenCapture.preventScreenCaptureAsync('hide') : ScreenCapture.allowScreenCaptureAsync('hide'));
  }
}
