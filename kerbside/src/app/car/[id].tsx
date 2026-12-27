import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { CarPhoto, CarSheet } from '@/components/cars';
import { Button, confirm, ErrorText, Notice, Page, Pending } from '@/components/ui';
import { api } from '@/lib/api';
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
  if (query.data === null) return <Page><Notice title="Car not found">It may have been removed from the garage.</Notice></Page>;
  if (!query.data) return <Page><Pending query={query} /></Page>;
  const { car, plate } = query.data;
  return (
    <Page>
      <View style={{ borderRadius: 14, overflow: 'hidden' }}>
        <CarPhoto uri={car.photo_url} label={`${car.brand} ${car.model}`} ratio={3 / 2} />
      </View>
      <CarSheet car={car} rarity={car.rarity} plate={plate} />
      <ErrorText error={remove.error} />
      {car.owner_id === myId ? (
        <Button kind="danger" label="Remove from garage" busy={remove.isPending} onPress={() =>
          confirm(`Remove this ${car.model}?`, 'The photo is deleted too. You can scan the car again later.', 'Remove', () => remove.mutate(car))} />
      ) : null}
    </Page>
  );
}
