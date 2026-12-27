import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';
import { Plate } from '@/components/cars';
import { PersonRow } from '@/components/people';
import { Button, ErrorText, Field, Notice, Page, Pending, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { money } from '@/lib/format';
import { t } from '@/lib/i18n';
import { useSession } from '@/lib/session';

export default function Friends() {
  const { me } = useSession();
  const cache = useQueryClient();
  const [username, setUsername] = useState('');
  const friends = useQuery({ queryKey: ['friends'], queryFn: api.listFriends });
  const done = { onSuccess: () => cache.invalidateQueries() };
  const request = useMutation({
    mutationFn: api.requestFriend,
    onSuccess: () => { setUsername(''); cache.invalidateQueries(); },
  });
  const accept = useMutation({ mutationFn: api.acceptFriend, ...done });
  const remove = useMutation({ mutationFn: api.removeFriend, ...done });
  const list = friends.data ?? [];
  const having = (status: string) => list.filter((f) => f.status === status);

  return (
    <Page top refresh={{ busy: friends.isRefetching, run: friends.refetch }}>
      <Txt v="title">{t.friends.title}</Txt>
      <Field latin label={t.friends.addLabel} placeholder={t.friends.placeholder} autoCapitalize="none" autoCorrect={false}
        value={username} onChangeText={setUsername} returnKeyType="send"
        onSubmitEditing={() => username.trim() && request.mutate(username)}
        hint={me ? t.friends.hint(me.username) : undefined} />
      <ErrorText error={request.error ?? accept.error ?? remove.error} />
      <Button icon="person-add" label={t.friends.send} busy={request.isPending} disabled={!username.trim()}
        onPress={() => request.mutate(username)} />
      {!friends.data ? <Pending query={friends} /> : (
        <>
          {having('incoming').map((f) => (
            <PersonRow key={f.id} id={f.id} link={false} name={f.display_name} detail={t.friends.incoming(f.username)}
              right={
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Button compact label={t.friends.decline} onPress={() => remove.mutate(f.id)} />
                  <Button compact kind="primary" label={t.friends.accept} onPress={() => accept.mutate(f.id)} />
                </View>
              } />
          ))}
          {having('friend').sort((a, b) => b.garage_value! - a.garage_value!).map((f) => (
            <PersonRow key={f.id} id={f.id} name={f.display_name} detail={t.friends.friend(f.username, f.car_count!)}
              right={<Plate>{money(f.garage_value!)}</Plate>} />
          ))}
          {having('outgoing').map((f) => (
            <PersonRow key={f.id} id={f.id} link={false} name={f.display_name} detail={t.friends.outgoing(f.username)}
              right={<Button compact label={t.common.cancel} onPress={() => remove.mutate(f.id)} />} />
          ))}
          {list.length ? null : <Notice title={t.friends.empty}>{t.friends.emptyBody}</Notice>}
        </>
      )}
    </Page>
  );
}
