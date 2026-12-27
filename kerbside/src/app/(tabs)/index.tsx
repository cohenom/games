import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { View } from 'react-native';
import { CarGrid, GarageHeader } from '@/components/cars';
import { Button, Notice, Page, Pending, Txt } from '@/components/ui';
import { api, isDemo } from '@/lib/api';
import { t } from '@/lib/i18n';
import { useSession } from '@/lib/session';

export default function Garage() {
  const { me } = useSession();
  const cars = useQuery({ queryKey: ['cars', me?.id], queryFn: () => api.listCars(me!.id), enabled: !!me });
  if (!me) return null;
  return (
    <Page top refresh={{ busy: cars.isRefetching, run: cars.refetch }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Txt v="title">{t.garage.title}</Txt>
        <Button compact label={t.account.title} icon="person-circle-outline" onPress={() => router.push('/account')} />
      </View>
      {isDemo ? <Txt v="small" muted>{t.garage.demo}</Txt> : null}
      {!cars.data ? <Pending query={cars} /> : (
        <>
          <GarageHeader person={me} cars={cars.data} />
          {cars.data.length ? <CarGrid cars={cars.data} /> : (
            <Notice title={t.garage.empty}
              action={<Button kind="primary" icon="camera" label={t.scan.button} onPress={() => router.navigate('/scan')} />}>
              {t.garage.emptyBody}
            </Notice>
          )}
        </>
      )}
    </Page>
  );
}
