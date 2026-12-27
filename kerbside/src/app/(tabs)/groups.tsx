import Ionicons from '@expo/vector-icons/Ionicons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, ErrorText, Field, Notice, Page, Pending, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { auto, language, t } from '@/lib/i18n';
import { color } from '@/lib/theme';

export default function Groups() {
  const cache = useQueryClient();
  const groups = useQuery({ queryKey: ['groups'], queryFn: api.listGroups });
  const [form, setForm] = useState<'create' | 'join' | null>(null);
  const [text, setText] = useState('');
  const submit = useMutation({
    mutationFn: () => (form === 'create' ? api.createGroup(text) : api.joinGroup(text)),
    onSuccess: async (id) => {
      setForm(null);
      await cache.invalidateQueries();
      router.push({ pathname: '/group/[id]', params: { id } });
    },
  });
  const open = (which: 'create' | 'join' | null) => { submit.reset(); setText(''); setForm(which); };

  return (
    <Page top refresh={{ busy: groups.isRefetching, run: groups.refetch }}>
      <Txt v="title">{t.groups.title}</Txt>
      {form ? (
        <View style={{ gap: 12 }}>
          <Field key={form} autoFocus latin={form === 'join'} label={form === 'create' ? t.groups.name : t.groups.code} value={text} onChangeText={setText}
            maxLength={40} autoCapitalize={form === 'create' ? 'sentences' : 'characters'} autoCorrect={false}
            hint={form === 'join' ? t.groups.joinHint : undefined}
            onSubmitEditing={() => text.trim() && submit.mutate()} />
          <ErrorText error={submit.error} />
          <Button kind="primary" label={form === 'create' ? t.groups.createGroup : t.groups.joinGroup} busy={submit.isPending}
            disabled={!text.trim()} onPress={() => submit.mutate()} />
          <Button label={t.common.cancel} onPress={() => open(null)} />
        </View>
      ) : (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}><Button icon="add" label={t.groups.create} onPress={() => open('create')} /></View>
          <View style={{ flex: 1 }}><Button icon="key" label={t.groups.join} onPress={() => open('join')} /></View>
        </View>
      )}
      {!groups.data ? <Pending query={groups} /> : groups.data.length ? groups.data.map((g) => (
        <Link key={g.id} href={{ pathname: '/group/[id]', params: { id: g.id } }} asChild>
          <Pressable accessibilityRole="link" style={styles.group}>
            <View style={{ flex: 1 }}>
              <Txt v="title">{auto(g.name)}</Txt>
              <Txt muted>{t.groups.members(g.member_count)}</Txt>
            </View>
            <Ionicons name={language === 'he' ? 'chevron-back' : 'chevron-forward'} size={22} color={color.muted} />
          </Pressable>
        </Link>
      )) : (
        <Notice title={t.groups.empty}>{t.groups.emptyBody}</Notice>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  group: { flexDirection: 'row', alignItems: 'center', backgroundColor: color.panel, borderRadius: 14, padding: 18 },
});
