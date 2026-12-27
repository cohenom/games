import { useMutation } from '@tanstack/react-query';
import { Button, confirm, ErrorText, LanguagePicker, Page, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { ltr, t } from '@/lib/i18n';
import { useSession } from '@/lib/session';

export default function Account() {
  const { me } = useSession();
  const signOut = useMutation({ mutationFn: api.signOut });
  const remove = useMutation({ mutationFn: api.deleteAccount });
  return (
    <Page>
      <Txt v="title">{me?.display_name}</Txt>
      <Txt muted>{ltr(`@${me?.username}`)}</Txt>
      <Txt v="small" muted>{t.account.language}</Txt>
      <LanguagePicker />
      <ErrorText error={signOut.error ?? remove.error} />
      <Button label={t.account.signOut} busy={signOut.isPending} onPress={() => signOut.mutate()} />
      <Button kind="danger" label={t.account.delete} busy={remove.isPending} onPress={() =>
        confirm(t.account.deleteTitle, t.account.deleteBody, t.account.deleteAction, () => remove.mutate())} />
    </Page>
  );
}
