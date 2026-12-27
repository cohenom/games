import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, Share, View } from 'react-native';
import { Plate } from '@/components/cars';
import { PersonRow } from '@/components/people';
import { Button, Choices, confirm, ErrorText, Notice, Page, Pending, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { count, money } from '@/lib/format';
import { ltr, t } from '@/lib/i18n';
import { useMyId } from '@/lib/session';
import { color, font } from '@/lib/theme';
import type { Metric } from '@/lib/types';

const SHOW: Record<Metric, (score: number) => string> = {
  garage_value: money,
  top_value: money,
  rarest: (n) => t.contests.built(count(n)),
  most_cars: (n) => t.common.cars(n),
  most_powerful: (n) => t.car.hp(count(n)),
  oldest: String,
};
const METRICS = Object.keys(SHOW) as Metric[];
const startOfMonth = () => { const now = new Date(); return new Date(now.getFullYear(), now.getMonth(), 1); };

export default function GroupScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const myId = useMyId();
  const cache = useQueryClient();
  const [metric, setMetric] = useState<Metric>('garage_value');
  const [period, setPeriod] = useState<'all' | 'month'>('all');
  const [managing, setManaging] = useState(false);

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
    return <Page>{groups.data ? <Notice title={t.groups.notFound}>{t.groups.notFoundBody}</Notice> : <Pending query={groups} />}</Page>;
  }
  const memberIds = new Set(board.data?.map((r) => r.user_id));
  const invitable = friends.data?.filter((f) => f.status === 'friend' && !memberIds.has(f.id)) ?? [];
  const iOwn = group.owner_id === myId;

  return (
    <Page refresh={{ busy: board.isRefetching, run: board.refetch }}>
      <Stack.Screen options={{ title: group.name }} />
      <Choices value={metric} onChange={setMetric} options={METRICS.map((m) => ({ value: m, label: t.contests[m].label }))} />
      <Choices value={period} onChange={setPeriod}
        options={[{ value: 'all', label: t.groups.allTime }, { value: 'month', label: t.groups.month }]} />
      <Txt muted>{t.contests[metric].about}</Txt>

      {!board.data ? <Pending query={board} /> : (
        <View>
          {board.data.map((row) => (
            <PersonRow key={row.user_id} id={row.user_id}
              name={row.user_id === myId ? t.groups.you(row.display_name) : row.display_name}
              detail={ltr(row.car_name ?? `@${row.username}`)}
              lead={
                <Txt style={{ width: 34, textAlign: 'center', fontFamily: font.bold, fontSize: 30, lineHeight: 36, color: row.rank === 1 ? color.plate : color.muted }}>
                  {row.rank ?? '–'}
                </Txt>
              }
              right={row.score === null ? <Txt v="small" muted>{t.groups.noCars}</Txt> : row.car_id ? (
                <Pressable accessibilityRole="link" accessibilityLabel={t.groups.seeCar(row.car_name!)} hitSlop={10}
                  onPress={() => router.push({ pathname: '/car/[id]', params: { id: row.car_id! } })}>
                  <Plate>{SHOW[metric](row.score)}</Plate>
                </Pressable>
              ) : <Plate>{SHOW[metric](row.score)}</Plate>} />
          ))}
        </View>
      )}

      <ErrorText error={add.error ?? remove.error} />
      <Button icon="share-outline" label={t.groups.invite(group.invite_code)}
        onPress={() => Share.share({ message: t.groups.share(group.name, group.invite_code) }).catch(() => {})} />
      <Button icon="people-outline" label={managing ? t.groups.done : t.groups.manage} onPress={() => setManaging(!managing)} />
      {managing ? (
        <View>
          {invitable.map((f) => (
            <PersonRow key={f.id} id={f.id} name={f.display_name} detail={ltr(`@${f.username}`)}
              right={<Button compact label={t.groups.add} onPress={() => add.mutate(f.id)} />} />
          ))}
          {friends.data && !invitable.length ? <Txt muted style={{ paddingVertical: 8 }}>{t.groups.allHere}</Txt> : null}
          {iOwn ? board.data?.filter((r) => r.user_id !== myId).map((r) => (
            <PersonRow key={r.user_id} id={r.user_id} name={r.display_name} detail={ltr(`@${r.username}`)}
              right={<Button compact kind="danger" label={t.common.remove} onPress={() =>
                confirm(t.groups.removeTitle(r.display_name), t.groups.removeBody, t.common.remove, () => remove.mutate(r.user_id))} />} />
          )) : null}
          <View style={{ height: 16 }} />
          <Button kind="danger" label={t.groups.leave} onPress={() =>
            confirm(t.groups.leaveTitle, t.groups.leaveBody, t.groups.leaveAction, () => remove.mutate(myId))} />
        </View>
      ) : null}
    </Page>
  );
}
