import * as WebBrowser from 'expo-web-browser';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { onWeb, SITE_URL } from '../config';
import { Icon, T } from './kit';
import { useTheme } from './theme';

export const openPage = (page: string) => (onWeb ? void window.open(`/${page}`, '_blank', 'noopener') : void WebBrowser.openBrowserAsync(`${SITE_URL}/${page}`));

export function Tick({ on, onPress, children, label }: { on: boolean; onPress: () => void; children: React.ReactNode; label: string }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked: on }} aria-checked={on} onPress={onPress} style={{ flexDirection: 'row', gap: 13, alignItems: 'center', minHeight: 44 }}>
      <View style={{ width: 26, height: 26, borderRadius: 8, borderWidth: 2, borderColor: t.ink, backgroundColor: on ? t.button : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
        {on ? <Icon name="tick" color={t.onButton} size={17} width={3.4} /> : null}
      </View>
      <T kind="small" style={{ flex: 1 }}>{children}</T>
    </Pressable>
  );
}

export function AgreeTick({ on, onPress }: { on: boolean; onPress: () => void }) {
  const link = (page: string, text: string) => onWeb || SITE_URL
    ? <Text accessibilityRole="link" onPress={(e) => { e.stopPropagation?.(); openPage(page); }} style={{ textDecorationLine: 'underline' }}>{text}</Text>
    : <Text>{text}</Text>;
  return <Tick on={on} onPress={onPress} label="I'm 18 or older, and I agree to the terms and privacy policy">I'm 18 or older, and I agree to the {link('terms', 'terms')} and {link('privacy', 'privacy policy')}.</Tick>;
}
