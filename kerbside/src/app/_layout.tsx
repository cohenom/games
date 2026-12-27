import { LinearGradient } from 'expo-linear-gradient';
import { BarlowCondensed_600SemiBold, BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed';
import { Heebo_600SemiBold, Heebo_700Bold } from '@expo-google-fonts/heebo';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Button, Notice } from '@/components/ui';
import { explain } from '@/lib/errors';
import { language, loadLanguage, t } from '@/lib/i18n';
import { SessionProvider, useSession } from '@/lib/session';
import { color, font } from '@/lib/theme';

SplashScreen.preventAutoHideAsync();
const queries = new QueryClient({ defaultOptions: { queries: { staleTime: 15_000, retry: 1 } } });

function Routes() {
  const { userId, me, error, retry } = useSession();
  const [fontsLoaded, fontError] = useFonts({
    [font.bold]: language === 'he' ? Heebo_700Bold : BarlowCondensed_700Bold,
    [font.semi]: language === 'he' ? Heebo_600SemiBold : BarlowCondensed_600SemiBold,
    [font.plate]: BarlowCondensed_700Bold,
    [font.hebrew]: Heebo_700Bold,
  });
  const ready = (fontsLoaded || !!fontError) && (userId === null || (!!userId && (me !== undefined || !!error)));
  useEffect(() => { if (ready) SplashScreen.hideAsync(); }, [ready]);
  if (!ready) return null;
  if (userId && error) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: 16, backgroundColor: color.road }}>
        <Notice title={t.garage.openFailed} action={<Button label={t.common.tryAgain} onPress={retry} />}>{explain(error)}</Notice>
      </View>
    );
  }
  return (
    <Stack screenOptions={{
      headerStyle: { backgroundColor: color.road }, headerTintColor: color.text, headerShadowVisible: false,
      headerTitleStyle: { fontFamily: font.semi, fontSize: 21 }, headerBackButtonDisplayMode: 'minimal',
      contentStyle: { backgroundColor: color.road },
    }}>
      <Stack.Protected guard={!!userId && !!me}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="car/[id]" options={OVER_PHOTO} />
        <Stack.Screen name="user/[id]" options={OVER_PHOTO} />
        <Stack.Screen name="group/[id]" options={{ title: '' }} />
      </Stack.Protected>
      <Stack.Protected guard={!!userId && !me}>
        <Stack.Screen name="username" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={!userId}>
        <Stack.Screen name="sign-in" options={{ headerShown: false }} />
      </Stack.Protected>
    </Stack>
  );
}

/** For screens that open with a photo: only a back arrow, with a fade behind it so it stays readable. */
const OVER_PHOTO = {
  title: '',
  headerTransparent: true,
  headerStyle: { backgroundColor: 'transparent' },
  headerBackground: () => (
    <LinearGradient pointerEvents="none" style={{ flex: 1 }} locations={[0, 0.65, 1]} colors={[color.road, 'rgba(16,18,22,0.8)', 'rgba(16,18,22,0)']} />
  ),
};

export default function Layout() {
  const [languageReady, setLanguageReady] = useState(false);
  useEffect(() => { loadLanguage().then(setLanguageReady); }, []);
  if (!languageReady) return null;
  return (
    <QueryClientProvider client={queries}>
      <SafeAreaProvider>
        <SessionProvider>
          <StatusBar style="light" />
          <Routes />
        </SessionProvider>
      </SafeAreaProvider>
    </QueryClientProvider>
  );
}
