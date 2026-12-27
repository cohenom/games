import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, Share, View } from 'react-native';
import { Plate } from '@/components/cars';
import { PersonRow } from '@/components/people';
import { Button, Choices, confirm, ErrorText, Notice, Page, Pending, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { count, money, plural } from '@/lib/format';
import { useMyId } from '@/lib/session';
import { color, font } from '@/lib/theme';
import type { Metric } from '@/lib/types';

const CONTESTS: { value: Metric; label: string; about: string; show: (n: number) => string }[] = [
  { value: 'garage_value', label: 'Garage value', about: 'Everything in the garage added up.', show: money },
  { value: 'top_value', label: 'Most expensive', about: 'The single most valuable car.', show: money },
  { value: 'rarest', label: 'Rarest', about: 'The car with the fewest ever built.', show: (n) => `${count(n)} built` },
  { value: 'most_cars', label: 'Most cars', about: 'How many different cars.', show: (n) => plural(n, 'car') },
  { value: 'most_powerful', label: 'Most powerful', about: 'The car with the most horsepower.', show: (n) => `${count(n)} hp` },
  { value: 'oldest', label: 'Oldest', about: 'The car with the earliest year.', show: String },
];
const startOfMonth = () => { const now = new Date(); return new Date(now.getFullYear(), now.getMonth(), 1); };

export default function GroupScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const myId = useMyId();
  const cache = useQueryClient();
  const [metric, setMetric] = useState<Metric>('garage_value');
  const [period, setPeriod] = useState<'all' | 'month'>('all');
  const [managing, setManaging] = useState(false);
  const contest = CONTESTS.find((c) => c.value === metric)!;

  const groups = useQuery({ queryKey: ['groups'], queryFn: api.listGroups });
  const group = groups.data?.find((g) => g.id === id);
  const board = useQuery({
    queryKey: ['board', id, metric, period],
    queryFn: () => api.leaderboard(id, metric, period === 'month' ? startOfMonth() : null),
    enabled: !!group,
  });
  const friends = useQuery({ queryKey: ['friends'], queryFn: api.listFriends, enabled: managing });

  const done = { onSuccess: () => cache.invalidateQueries() };
  const add = useMutation({ mutationFn: (user: string) => api.addToGroup(id, user), ...done });
  const remove = useMutation({
    mutationFn: (user: string) => api.removeFromGroup(id, user),
    onSuccess: (_, user) => {
      if (user === myId) router.back();
      cache.invalidateQueries();
    },
  });

  if (!group) {
    return <Page>{groups.data ? <Notice title="Group not found">You may have left it or been removed.</Notice> : <Pending query={groups} />}</Page>;
  }
  const memberIds = new Set(board.data?.map((r) => r.user_id));
  const invitable = friends.data?.filter((f) => f.status === 'friend' && !memberIds.has(f.id)) ?? [];
  const iOwn = group.owner_id === myId;

  return (
    <Page refresh={{ busy: board.isRefetching, run: board.refetch }}>
      <Stack.Screen options={{ title: group.name }} />
      <Choices value={metric} onChange={setMetric} options={CONTESTS} />
      <Choices value={period} onChange={setPeriod}
        options={[{ value: 'all', label: 'All time' }, { value: 'month', label: 'Added this month' }]} />
      <Txt muted>{contest.about}</Txt>

      {!board.data ? <Pending query={board} /> : (
        <View>
          {board.data.map((row) => (
            <PersonRow key={row.user_id} id={row.user_id}
              name={row.user_id === myId ? `${row.display_name} (you)` : row.display_name}
              detail={row.car_name ?? `@${row.username}`}
              lead={
                <Txt style={{ width: 34, textAlign: 'center', fontFamily: font.bold, fontSize: 30, lineHeight: 36, color: row.rank === 1 ? color.plate : color.muted }}>
                  {row.rank ?? '–'}
                </Txt>
              }
              right={row.score === null ? <Txt v="small" muted>No cars</Txt> : row.car_id ? (
                <Pressable accessibilityRole="link" accessibilityLabel={`See ${row.car_name}`} hitSlop={10}
                  onPress={() => router.push({ pathname: '/car/[id]', params: { id: row.car_id! } })}>
                  <Plate>{contest.show(row.score)}</Plate>
                </Pressable>
              ) : <Plate>{contest.show(row.score)}</Plate>} />
          ))}
        </View>
      )}

      <ErrorText error={add.error ?? remove.error} />
      <Button icon="share-outline" label={`Invite with code ${group.invite_code}`}
        onPress={() => Share.share({ message: `Join my group "${group.name}" on Kerbside with the code ${group.invite_code}` }).catch(() => {})} />
      <Button icon="people-outline" label={managing ? 'Done' : 'Manage members'} onPress={() => setManaging(!managing)} />
      {managing ? (
        <View>
          {invitable.map((f) => (
            <PersonRow key={f.id} id={f.id} name={f.display_name} detail={`@${f.username}`}
              right={<Button compact label="Add" onPress={() => add.mutate(f.id)} />} />
          ))}
          {friends.data && !invitable.length ? <Txt muted style={{ paddingVertical: 8 }}>All your friends are already here.</Txt> : null}
          {iOwn ? board.data?.filter((r) => r.user_id !== myId).map((r) => (
            <PersonRow key={r.user_id} id={r.user_id} name={r.display_name} detail={`@${r.username}`}
              right={<Button compact kind="danger" label="Remove" onPress={() =>
                confirm(`Remove ${r.display_name}?`, 'They can rejoin with the invite code.', 'Remove', () => remove.mutate(r.user_id))} />} />
          )) : null}
          <View style={{ height: 16 }} />
          <Button kind="danger" label="Leave group" onPress={() =>
            confirm('Leave this group?', "You'll drop off its leaderboards.", 'Leave', () => remove.mutate(myId))} />
        </View>
      ) : null}
    </Page>
  );
}
