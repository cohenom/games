import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { CarGrid, GarageHeader } from '@/components/cars';
import { Button, confirm, ErrorText, Notice, Page, Pending } from '@/components/ui';
import { api } from '@/lib/api';
import { t } from '@/lib/i18n';

export default function UserScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const cache = useQueryClient();
  const person = useQuery({ queryKey: ['person', id], queryFn: () => api.getPerson(id) });
  const cars = useQuery({ queryKey: ['cars', id], queryFn: () => api.listCars(id) });
  const friends = useQuery({ queryKey: ['friends'], queryFn: api.listFriends });
  const unfriend = useMutation({
    mutationFn: () => api.removeFriend(id),
    onSuccess: () => { router.back(); cache.invalidateQueries(); },
  });

  if (person.data === null) return <Page><Notice title={t.friends.notFound}>{t.friends.notFoundBody}</Notice></Page>;
  if (!person.data || !cars.data) return <Page><Pending query={person.data ? cars : person} /></Page>;
  const name = person.data.display_name;
  return (
    <Page refresh={{ busy: cars.isRefetching, run: cars.refetch }}>
      <Stack.Screen options={{ title: name }} />
      <GarageHeader person={person.data} cars={cars.data} />
      {cars.data.length ? <CarGrid cars={cars.data} /> : <Notice title={t.friends.noCars}>{t.friends.noCarsBody(name)}</Notice>}
      <ErrorText error={unfriend.error} />
      {friends.data?.some((f) => f.id === id && f.status === 'friend') ? (
        <Button kind="danger" label={t.friends.remove} busy={unfriend.isPending} onPress={() =>
          confirm(t.friends.removeTitle(name), t.friends.removeBody, t.common.remove, () => unfriend.mutate())} />
      ) : null}
    </Page>
  );
}
