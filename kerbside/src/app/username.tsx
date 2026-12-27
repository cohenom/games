import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Button, ErrorText, Field, Page, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { t } from '@/lib/i18n';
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
      <Txt v="title" style={{ marginTop: 32 }}>{t.setup.title}</Txt>
      <Field label={t.setup.name} value={name} onChangeText={setName} maxLength={40} autoComplete="name" />
      <Field latin label={t.setup.username} value={username} autoCapitalize="none" autoCorrect={false} maxLength={20}
        onChangeText={(t) => setUsername(t.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
        hint={t.setup.hint} />
      <ErrorText error={save.error} />
      <Button kind="primary" label={t.setup.continue} disabled={!valid} busy={save.isPending} onPress={() => save.mutate()} />
      <Button label={t.account.signOut} onPress={() => api.signOut()} />
    </Page>
  );
}
