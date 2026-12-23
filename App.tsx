import { Figtree_500Medium } from '@expo-google-fonts/figtree/500Medium';
import { Figtree_700Bold } from '@expo-google-fonts/figtree/700Bold';
import { Figtree_800ExtraBold } from '@expo-google-fonts/figtree/800ExtraBold';
import { Newsreader_400Regular } from '@expo-google-fonts/newsreader/400Regular';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { DefaultTheme, NavigationContainer, type LinkingOptions } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Pressable, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { mustSignIn, onWeb, PREVIEW } from './src/config';
import { core, useApp } from './src/data/store';
import { navRef, type Routes } from './src/nav';
import { setHidden, unlock } from './src/platform/guard';
import { onReminderTap } from './src/platform/reminders';
import { restart } from './src/platform/web';
import { Account, Gate, Phrase } from './src/screens/Account';
import { Companion } from './src/screens/Companion';
import { Entry } from './src/screens/Entry';
import { Feel } from './src/screens/Feel';
import { History } from './src/screens/History';
import { Help, Privacy } from './src/screens/Info';
import { Later } from './src/screens/Later';
import { Note } from './src/screens/Note';
import { Talk } from './src/screens/Talk';
import { Welcome } from './src/screens/Welcome';
import { You } from './src/screens/You';
import { Button, Page, T } from './src/ui/kit';
import { Logo } from './src/ui/Logo';
import { fonts, useTheme, useWide } from './src/ui/theme';

void SplashScreen.preventAutoHideAsync();

const Stack = createNativeStackNavigator<Routes>();
const Tab = createBottomTabNavigator();
/** Coming back within this time doesn't ask for a face or fingerprint again. */
const LOCK_AFTER = 30_000;

/** Web addresses, so refresh and the back button work. They only ever hold random ids. */
const linking: LinkingOptions<Routes> = {
  prefixes: [],
  config: {
    initialRouteName: 'Tabs',
    screens: {
      Tabs: { screens: { Feel: '', History: 'history', Later: 'later', You: 'you' } } as never,
      Entry: 'feeling/:id', Talk: { path: 'talk/:id', parse: { only: Number } }, Note: 'note/:id?', Companion: 'companion',
      Account: 'account', Phrase: 'recovery-phrase', Help: 'help', Privacy: 'what-we-see',
    },
  },
};

export default function App() {
  const [fontsReady, fontsFailed] = useFonts({ Figtree_500Medium, Figtree_700Bold, Figtree_800ExtraBold, Newsreader_400Regular });
  const { ready, failed, settings } = useApp((s) => s);
  useEffect(() => { void core.start(); }, []);
  const show = (fontsReady || !!fontsFailed) && (ready || failed);
  useEffect(() => { if (show) void SplashScreen.hideAsync(); }, [show]);
  useEffect(() => { if (ready) void setHidden(settings.hideInSwitcher).catch(() => {}); }, [ready, settings.hideInSwitcher]);

  if (!show) return null;
  return (
    <SafeAreaProvider>
      <StatusBar style="auto" />
      <Catch>{failed ? <Failed /> : <Unlocked />}</Catch>
    </SafeAreaProvider>
  );
}

/** If a screen breaks, offer a way back instead of a blank page. The error isn't sent anywhere. */
class Catch extends React.Component<{ children: React.ReactNode }, { broke: boolean }> {
  state = { broke: false };
  static getDerivedStateFromError = () => ({ broke: true });
  render() {
    if (!this.state.broke) return this.props.children;
    return (
      <Page footer={<Button label="Open it again" onPress={() => { this.setState({ broke: false }); restart(); }} />}>
        <T kind="voice" accessibilityRole="header">Something went wrong</T>
        <T style={{ marginTop: 10 }}>That's on us. What you've already saved is still here.</T>
      </Page>
    );
  }
}

function Failed() {
  return (
    <Page footer={<Button label="Try again" onPress={() => void core.start()} />}>
      <T kind="voice">What The Feels couldn't open</T>
      <T style={{ marginTop: 10 }}>{onWeb
        ? "This browser didn't hand over the key to your entries. Nothing has been deleted. Try again, or use a normal window if this is a private one."
        : "The phone didn't hand over the key to your entries. Nothing has been deleted. Unlock your phone fully, then try again."}</T>
    </Page>
  );
}

function Unlocked() {
  const t = useTheme();
  const wide = useWide();
  const { settings, account } = useApp((s) => s);
  const [locked, setLocked] = useState(settings.lock);
  const left = useRef(0);
  const asking = useRef(false);

  const tryUnlock = useCallback(async () => {
    if (asking.current) return;
    asking.current = true;
    try { if (await unlock('Unlock What The Feels')) setLocked(false); } finally { asking.current = false; }
  }, []);
  useEffect(() => { if (locked) void tryUnlock(); }, [locked, tryUnlock]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background') left.current = Date.now();
      if (s === 'active') {
        if (core.get().settings.lock && left.current && Date.now() - left.current > LOCK_AFTER) setLocked(true);
        left.current = 0;
        if (!onWeb) core.client()?.auth.startAutoRefresh();
        void core.sync();
      } else if (!onWeb) core.client()?.auth.stopAutoRefresh();
    });
    return () => sub.remove();
  }, []);

  const [navReady, setNavReady] = useState(false);
  useEffect(() => {
    if (!navReady || locked || !settings.welcomed) return;
    return onReminderTap((id) => { if (core.get().items.has(id)) navRef.navigate('Note', { id }); });
  }, [navReady, locked, settings.welcomed]);
  const [signIn, setSignIn] = useState(false);
  useEffect(() => { if (navReady && signIn && settings.welcomed) { navRef.navigate('Account'); setSignIn(false); } }, [navReady, signIn, settings.welcomed]);

  const gated = mustSignIn && account?.vault !== 'ok' && (!!account || !settings.guest);
  useEffect(() => { if (gated) setNavReady(false); }, [gated]); // the screens start afresh behind the sign-in page
  if (gated) return <Gate />;
  if (!settings.welcomed) return <Welcome onSignIn={() => setSignIn(true)} />;

  const theme = {
    ...DefaultTheme, dark: t.dark,
    colors: { ...DefaultTheme.colors, background: t.bg, card: t.bg, text: t.ink, border: t.line, primary: t.ink, notification: t.danger },
  };
  return (
    <View style={{ flex: 1, flexDirection: 'row', backgroundColor: t.bg }}>
      {wide && navReady ? <SideMenu /> : null}
      <View style={{ flex: 1 }}>
        <NavigationContainer ref={navRef} theme={theme} linking={onWeb && !PREVIEW ? linking : undefined} onReady={() => setNavReady(true)} documentTitle={{ formatter: () => 'What The Feels' }}>
          <Stack.Navigator screenOptions={{
            headerShadowVisible: false, headerTintColor: t.ink, headerTitle: '', headerBackButtonDisplayMode: 'minimal',
            headerStyle: { backgroundColor: t.bg }, contentStyle: { backgroundColor: t.bg },
          }}>
            <Stack.Screen name="Tabs" component={Tabs} options={{ headerShown: false }} />
            <Stack.Screen name="Talk" component={Talk} options={{ headerShown: false }} />
            <Stack.Screen name="Entry" component={Entry} options={{ headerShown: false }} />
            <Stack.Screen name="Note" component={Note} />
            <Stack.Screen name="Companion" component={Companion} />
            <Stack.Screen name="Account" component={Account} />
            <Stack.Screen name="Phrase" component={Phrase} />
            <Stack.Screen name="Help" component={Help} />
            <Stack.Screen name="Privacy" component={Privacy} />
          </Stack.Navigator>
        </NavigationContainer>
      </View>
      {locked ? (
        <View style={{ position: 'absolute', inset: 0, backgroundColor: t.bg }}>
          <Page scroll={false} footer={<Button label="Unlock" onPress={() => void tryUnlock()} />}>
            <View style={{ flex: 1, justifyContent: 'center' }}><T kind="voice" center>What The Feels is locked</T></View>
          </Page>
        </View>
      ) : null}
    </View>
  );
}

const icons: Record<string, (c: string, on: boolean, paper: string) => React.ReactNode> = {
  Feel: (c, on, p) => <><Circle cx={12} cy={12} r={9} stroke={c} strokeWidth={2.3} fill={on ? c : 'none'} /><Circle cx={12} cy={12} r={3} fill={on ? p : c} /></>,
  History: (c, on, p) => <><Path d="M4.500 6.500h15v13h-15z" stroke={c} strokeWidth={2.3} fill={on ? c : 'none'} strokeLinejoin="round" /><Path d="M8.500 3.800v4M15.500 3.800v4" stroke={c} strokeWidth={2.3} strokeLinecap="round" /><Path d="M8 12.500h8" stroke={on ? p : c} strokeWidth={2.300} strokeLinecap="round" /></>,
  Later: (c, on) => <Path d="M6 4h12v16l-6-4.300L6 20z" stroke={c} strokeWidth={2.3} fill={on ? c : 'none'} strokeLinejoin="round" />,
  You: (c, on) => <><Circle cx={12} cy={8} r={4} stroke={c} strokeWidth={2.3} fill={on ? c : 'none'} /><Path d="M4.500 20c.7-3.900 3.700-5.600 7.500-5.600s6.800 1.700 7.500 5.600z" stroke={c} strokeWidth={2.3} fill={on ? c : 'none'} strokeLinejoin="round" /></>,
};
const TabIcon = ({ name, color, on, paper }: { name: string; color: string; on: boolean; paper: string }) => (
  <Svg width={26} height={26} viewBox="0 0 24 24">{icons[name](color, on, paper)}</Svg>
);

function Tabs() {
  const t = useTheme();
  const wide = useWide();
  return (
    <Tab.Navigator screenOptions={({ route }) => ({
      headerShown: false, tabBarActiveTintColor: t.ink, tabBarInactiveTintColor: t.soft,
      tabBarStyle: wide ? { display: 'none' } : { backgroundColor: t.card, borderTopWidth: 0, elevation: 0, ...(onWeb ? { height: 64 } : {}) },
      tabBarLabelStyle: { fontFamily: fonts.strong, fontSize: 11.5 },
      tabBarLabelPosition: 'below-icon',
      tabBarIcon: ({ color, focused }) => <TabIcon name={route.name} color={String(color)} on={focused} paper={t.card} />,
    })}>
      <Tab.Screen name="Feel" component={Feel} />
      <Tab.Screen name="History" component={History} />
      <Tab.Screen name="Later" component={Later} />
      <Tab.Screen name="You" component={You} />
    </Tab.Navigator>
  );
}

/** On laptops and wide tablets the menu moves to the side and stays put. */
function SideMenu() {
  const t = useTheme();
  const account = useApp((s) => s.account);
  const read = () => {
    const root = navRef.getRootState();
    const top = root?.routes[root.index];
    if (top?.name !== 'Tabs') return '';
    return top.state?.routes[top.state.index ?? 0]?.name ?? 'Feel';
  };
  const [here, setHere] = useState(read);
  useEffect(() => navRef.addListener('state', () => setHere(read())), []);
  return (
    <View accessibilityRole="menu" style={{ width: 240, paddingHorizontal: 16, paddingVertical: 28, borderRightWidth: 1, borderRightColor: t.line, gap: 6 }}>
      <View style={{ paddingHorizontal: 12, marginBottom: 26 }}><Logo size={32} /></View>
      {Object.keys(icons).map((name) => (
        <Pressable key={name} accessibilityRole="menuitem" accessibilityState={{ selected: here === name }} onPress={() => navRef.navigate('Tabs', { screen: name } as never)}
          style={(s) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 18, paddingHorizontal: 14, minHeight: 52, backgroundColor: here === name || (s as { hovered?: boolean }).hovered ? t.raised : 'transparent' })}>
          <TabIcon name={name} color={here === name ? t.ink : t.soft} on={here === name} paper={t.raised} />
          <T kind="strong" soft={here !== name}>{name}</T>
        </Pressable>
      ))}
      <View style={{ flex: 1 }} />
      {account ? <T kind="small" soft numberOfLines={1} style={{ paddingHorizontal: 14 }}>{account.email}</T> : null}
    </View>
  );
}
