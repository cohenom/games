import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';
import { Plate } from '@/components/cars';
import { PersonRow } from '@/components/people';
import { Button, ErrorText, Field, Notice, Page, Pending, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { money, plural } from '@/lib/format';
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
      <Txt v="title">Friends</Txt>
      <Field label="Add by username" placeholder="username" autoCapitalize="none" autoCorrect={false}
        value={username} onChangeText={setUsername} returnKeyType="send"
        onSubmitEditing={() => username.trim() && request.mutate(username)}
        hint={me ? `Yours is @${me.username}. Friends can see each other's cars and photos.` : undefined} />
      <ErrorText error={request.error ?? accept.error ?? remove.error} />
      <Button icon="person-add" label="Send request" busy={request.isPending} disabled={!username.trim()}
        onPress={() => request.mutate(username)} />
      {!friends.data ? <Pending query={friends} /> : (
        <>
          {having('incoming').map((f) => (
            <PersonRow key={f.id} id={f.id} link={false} name={f.display_name} detail={`@${f.username} wants to be friends`}
              right={
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Button compact label="Decline" onPress={() => remove.mutate(f.id)} />
                  <Button compact kind="primary" label="Accept" onPress={() => accept.mutate(f.id)} />
                </View>
              } />
          ))}
          {having('friend').sort((a, b) => b.garage_value! - a.garage_value!).map((f) => (
            <PersonRow key={f.id} id={f.id} name={f.display_name} detail={`@${f.username}, ${plural(f.car_count!, 'car')}`}
              right={<Plate>{money(f.garage_value!)}</Plate>} />
          ))}
          {having('outgoing').map((f) => (
            <PersonRow key={f.id} id={f.id} link={false} name={f.display_name} detail={`@${f.username}, request sent`}
              right={<Button compact label="Cancel" onPress={() => remove.mutate(f.id)} />} />
          ))}
          {list.length ? null : <Notice title="No friends yet">Add someone by username to compare garages and invite them to groups.</Notice>}
        </>
      )}
    </Page>
  );
}
