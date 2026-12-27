import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CarGrid, GarageHero } from '@/components/cars';
import { Button, confirm, ErrorText, Notice, Page, Pending, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { t } from '@/lib/i18n';
import { useMyId } from '@/lib/session';

export default function UserScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const myId = useMyId();
  const { top } = useSafeAreaInsets();
  const cache = useQueryClient();
  const person = useQuery({ queryKey: ['person', id], queryFn: () => api.getPerson(id) });
  const cars = useQuery({ queryKey: ['cars', id], queryFn: () => api.listCars(id) });
  const friends = useQuery({ queryKey: ['friends'], queryFn: api.listFriends });
  const unfriend = useMutation({
    mutationFn: () => api.removeFriend(id),
    onSuccess: () => { router.back(); cache.invalidateQueries(); },
  });

  const block = useMutation({
    mutationFn: () => api.block(id),
    onSuccess: () => { router.back(); cache.invalidateQueries(); },
  });
  const report = useMutation({ mutationFn: () => api.report(id) });

  if (person.data === null) return <Page top><Notice title={t.friends.notFound}>{t.friends.notFoundBody}</Notice></Page>;
  if (!person.data || !cars.data) return <Page top><Pending query={person.data ? cars : person} /></Page>;
  const name = person.data.display_name;
  return (
    <Page bleed refresh={{ busy: cars.isRefetching, run: cars.refetch }}>
      <GarageHero person={person.data} cars={cars.data}>
        <Txt v="title" style={{ paddingTop: top + 64 }}>{name}</Txt>
      </GarageHero>
      {cars.data.length ? <CarGrid cars={cars.data} /> : <Notice title={t.friends.noCars}>{t.friends.noCarsBody(name)}</Notice>}
      <ErrorText error={unfriend.error ?? block.error ?? report.error} />
      {friends.data?.some((f) => f.id === id && f.status === 'friend') ? (
        <Button kind="danger" label={t.friends.remove} busy={unfriend.isPending} onPress={() =>
          confirm(t.friends.removeTitle(name), t.friends.removeBody, t.common.remove, () => unfriend.mutate())} />
      ) : null}
      {id === myId ? null : (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Button label={report.isSuccess ? t.friends.reported : t.friends.report} disabled={report.isSuccess} busy={report.isPending}
              onPress={() => confirm(t.friends.reportTitle(name), t.friends.reportBody, t.friends.report, () => report.mutate())} />
          </View>
          <View style={{ flex: 1 }}>
            <Button kind="danger" label={t.friends.block} busy={block.isPending}
              onPress={() => confirm(t.friends.blockTitle(name), t.friends.blockBody, t.friends.block, () => block.mutate())} />
          </View>
        </View>
      )}
    </Page>
  );
}
