import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Button, ErrorText, Field, Page, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { useMyId } from '@/lib/session';

export default function ChooseUsername() {
  const myId = useMyId();
  const cache = useQueryClient();
  const [username, setUsername] = useState('');
  const [name, setName] = useState('');
  const save = useMutation({
    mutationFn: () => api.createProfile(myId, username, name.trim()),
    onSuccess: () => cache.invalidateQueries({ queryKey: ['person', myId] }),
  });
  const valid = /^[a-z0-9_]{3,20}$/.test(username) && !!name.trim();
  return (
    <Page top>
      <Txt v="title" style={{ marginTop: 32 }}>Set up your garage</Txt>
      <Field label="Name" value={name} onChangeText={setName} maxLength={40} autoComplete="name" />
      <Field label="Username" value={username} autoCapitalize="none" autoCorrect={false} maxLength={20}
        onChangeText={(t) => setUsername(t.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
        hint="Friends add you with this. 3–20 characters: a–z, 0–9 and _." />
      <ErrorText error={save.error} />
      <Button kind="primary" label="Continue" disabled={!valid} busy={save.isPending} onPress={() => save.mutate()} />
      <Button label="Sign out" onPress={() => api.signOut()} />
    </Page>
  );
}
