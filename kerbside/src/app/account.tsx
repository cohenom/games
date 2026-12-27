import { useMutation } from '@tanstack/react-query';
import { Button, confirm, ErrorText, Page, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';

export default function Account() {
  const { me } = useSession();
  const signOut = useMutation({ mutationFn: api.signOut });
  const remove = useMutation({ mutationFn: api.deleteAccount });
  return (
    <Page>
      <Txt v="title">{me?.display_name}</Txt>
      <Txt muted>@{me?.username}</Txt>
      <ErrorText error={signOut.error ?? remove.error} />
      <Button label="Sign out" busy={signOut.isPending} onPress={() => signOut.mutate()} />
      <Button kind="danger" label="Delete account" busy={remove.isPending} onPress={() =>
        confirm('Delete your account?', 'Your cars, photos, friends and group places are deleted for good.', 'Delete', () => remove.mutate())} />
    </Page>
  );
}
