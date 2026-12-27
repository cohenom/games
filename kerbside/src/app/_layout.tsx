import { BarlowCondensed_600SemiBold, BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Button, Notice } from '@/components/ui';
import { explain } from '@/lib/errors';
import { SessionProvider, useSession } from '@/lib/session';
import { color, font } from '@/lib/theme';

SplashScreen.preventAutoHideAsync();
const queries = new QueryClient({ defaultOptions: { queries: { staleTime: 15_000, retry: 1 } } });

function Routes() {
  const { userId, me, error, retry } = useSession();
  const [fontsLoaded, fontError] = useFonts({ BarlowCondensed_600SemiBold, BarlowCondensed_700Bold });
  const ready = (fontsLoaded || !!fontError) && (userId === null || (!!userId && (me !== undefined || !!error)));
  useEffect(() => { if (ready) SplashScreen.hideAsync(); }, [ready]);
  if (!ready) return null;
  if (userId && error) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: 16, backgroundColor: color.road }}>
        <Notice title="Couldn't open your garage" action={<Button label="Try again" onPress={retry} />}>{explain(error)}</Notice>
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
        <Stack.Screen name="car/[id]" options={{ title: '' }} />
        <Stack.Screen name="user/[id]" options={{ title: '' }} />
        <Stack.Screen name="group/[id]" options={{ title: '' }} />
        <Stack.Screen name="account" options={{ title: 'Account' }} />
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

export default function Layout() {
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
