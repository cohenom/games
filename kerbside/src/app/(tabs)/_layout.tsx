import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import { View } from 'react-native';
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
      <Tabs.Screen name="groups" options={tab(t.tabs.groups, 'trophy')} />
      <Tabs.Screen name="scan" options={{
        title: t.tabs.scan,
        tabBarAccessibilityLabel: t.tabs.scan,
        tabBarLabel: () => null,
        tabBarIconStyle: { width: 58, height: 58, marginTop: -18 },
        tabBarIcon: () => (
          <View style={{ width: 58, height: 58, borderRadius: 29, backgroundColor: color.plate, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="camera" size={30} color={color.ink} />
          </View>
        ),
      }} />
      <Tabs.Screen name="friends" options={tab(t.tabs.friends, 'people')} />
      <Tabs.Screen name="account" options={tab(t.tabs.account, 'person-circle')} />
    </Tabs>
  );
}
