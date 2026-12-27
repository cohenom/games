import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CarGrid, GarageHero } from '@/components/cars';
import { Button, Notice, Page, Pending, Txt } from '@/components/ui';
import { api, isDemo } from '@/lib/api';
import { t } from '@/lib/i18n';
import { useSession } from '@/lib/session';

export default function Garage() {
  const { me } = useSession();
  const { top } = useSafeAreaInsets();
  const cars = useQuery({ queryKey: ['cars', me?.id], queryFn: () => api.listCars(me!.id), enabled: !!me });
  if (!me) return null;
  if (!cars.data) return <Page top><Pending query={cars} /></Page>;
  return (
    <Page bleed refresh={{ busy: cars.isRefetching, run: cars.refetch }}>
      <GarageHero person={me} cars={cars.data}>
        <View style={{ paddingTop: top + 14, gap: 2 }}>
          <Txt v="title">{t.garage.title}</Txt>
          {isDemo ? <Txt v="small">{t.garage.demo}</Txt> : null}
        </View>
      </GarageHero>
      {cars.data.length ? <CarGrid cars={cars.data} /> : (
        <Notice title={t.garage.empty}
          action={<Button kind="primary" icon="camera" label={t.scan.button} onPress={() => router.navigate('/scan')} />}>
          {t.garage.emptyBody}
        </Notice>
      )}
    </Page>
  );
}
