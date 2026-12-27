import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Linking, View } from 'react-native';
import { PersonRow } from '@/components/people';
import { Button, confirm, ErrorText, LanguagePicker, Page, Txt } from '@/components/ui';
import { api, isDemo } from '@/lib/api';
import { credits, LICENCE } from '@/lib/credits';
import { ltr, t } from '@/lib/i18n';
import { useSession } from '@/lib/session';

export default function Account() {
  const { me } = useSession();
  const cache = useQueryClient();
  const signOut = useMutation({ mutationFn: api.signOut });
  const remove = useMutation({ mutationFn: api.deleteAccount });
  const blocked = useQuery({ queryKey: ['blocked'], queryFn: api.listBlocked });
  const unblock = useMutation({ mutationFn: api.unblock, onSuccess: () => cache.invalidateQueries() });
  return (
    <Page top>
      <View>
        <Txt v="title">{me?.display_name}</Txt>
        <Txt muted>{ltr(`@${me?.username}`)}</Txt>
      </View>
      <Txt v="heading">{t.account.language}</Txt>
      <LanguagePicker />
      {blocked.data?.length ? (
        <View>
          <Txt v="heading">{t.account.blocked}</Txt>
          {blocked.data.map((p) => (
            <PersonRow key={p.id} id={p.id} link={false} name={p.display_name} detail={ltr(`@${p.username}`)}
              right={<Button compact label={t.account.unblock} onPress={() => unblock.mutate(p.id)} />} />
          ))}
        </View>
      ) : null}
      <ErrorText error={signOut.error ?? remove.error ?? unblock.error} />
      <Button label={t.account.signOut} busy={signOut.isPending} onPress={() => signOut.mutate()} />
      <Button kind="danger" label={t.account.delete} busy={remove.isPending} onPress={() =>
        confirm(t.account.deleteTitle, t.account.deleteBody, t.account.deleteAction, () => remove.mutate())} />
      <View style={{ gap: 8, marginTop: 12 }}>
        <Txt v="heading">{t.account.credits}</Txt>
        <Txt v="small" muted>{t.account.registry}</Txt>
        <Txt v="small" muted accessibilityRole="link" onPress={() => Linking.openURL(LICENCE)}>{t.account.photos}</Txt>
        {(isDemo ? credits : credits.slice(0, 1)).map((c) => (
          <Txt key={c.page} v="small" muted accessibilityRole="link" onPress={() => Linking.openURL(c.page)}>
            {ltr(`${c.car}: ${c.by}`)}
          </Txt>
        ))}
      </View>
    </Page>
  );
}
