import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { IconName } from '@/components/ui';
import { t } from '@/lib/i18n';
import { color, font } from '@/lib/theme';

const tab = (title: string, icon: IconName) => ({
  title,
  tabBarIcon: ({ color: tint }: { color: any }) => <Ionicons name={icon} size={23} color={tint} />,
});

export default function TabLayout() {
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs screenOptions={{
      headerShown: false,
      sceneStyle: { backgroundColor: color.road },
      tabBarActiveTintColor: color.plate,
      tabBarInactiveTintColor: color.muted,
      tabBarStyle: { backgroundColor: color.panel, borderTopColor: color.line, height: 60 + bottom, paddingTop: 4 },
      tabBarLabelStyle: { fontFamily: font.semi, fontSize: 13, lineHeight: 16 },
    }}>
      <Tabs.Screen name="index" options={tab(t.tabs.garage, 'car-sport')} />
      <Tabs.Screen name="scan" options={tab(t.tabs.scan, 'camera')} />
      <Tabs.Screen name="groups" options={tab(t.tabs.groups, 'trophy')} />
      <Tabs.Screen name="friends" options={tab(t.tabs.friends, 'people')} />
    </Tabs>
  );
}
