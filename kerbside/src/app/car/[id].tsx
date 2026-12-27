import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { CarSheet, CarTitle, PhotoHero } from '@/components/cars';
import { Button, confirm, ErrorText, Notice, Page, Pending } from '@/components/ui';
import { api } from '@/lib/api';
import { t } from '@/lib/i18n';
import { useMyId } from '@/lib/session';

export default function CarScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const myId = useMyId();
  const cache = useQueryClient();
  const query = useQuery({ queryKey: ['car', id], queryFn: () => api.getCar(id) });
  const remove = useMutation({
    mutationFn: api.deleteCar,
    onSuccess: () => { router.back(); cache.invalidateQueries(); },
  });
  if (query.data === null) return <Page top><Notice title={t.car.notFound}>{t.car.notFoundBody}</Notice></Page>;
  if (!query.data) return <Page top><Pending query={query} /></Page>;
  const { car, plate } = query.data;
  return (
    <Page bleed>
      <PhotoHero uri={car.photo_url} label={`${car.brand} ${car.model}`} height={430}><CarTitle car={car} rarity={car.rarity} /></PhotoHero>
      <CarSheet car={car} plate={plate} />
      <ErrorText error={remove.error} />
      {car.owner_id === myId ? (
        <Button kind="danger" label={t.car.remove} busy={remove.isPending} onPress={() =>
          confirm(t.car.removeTitle(car.model), t.car.removeBody, t.common.remove, () => remove.mutate(car))} />
      ) : null}
    </Page>
  );
}
