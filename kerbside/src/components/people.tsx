import { Link } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { color, font } from '@/lib/theme';
import { Txt } from './ui';

export function PersonRow({ id, name, detail, lead, right, link = true }: {
  id: string; name: string; detail?: string; lead?: ReactNode; right?: ReactNode; link?: boolean;
}) {
  const who = (
    <Pressable accessibilityRole={link ? 'link' : undefined} disabled={!link} style={styles.who}>
      {lead ?? (
        <View style={styles.initial}><Txt style={{ fontFamily: font.bold, fontSize: 20 }}>{name.slice(0, 1).toUpperCase()}</Txt></View>
      )}
      <View style={{ flex: 1 }}>
        <Txt v="heading" numberOfLines={1}>{name}</Txt>
        {detail ? <Txt v="small" muted numberOfLines={2}>{detail}</Txt> : null}
      </View>
    </Pressable>
  );
  return (
    <View style={styles.row}>
      {link ? <Link href={{ pathname: '/user/[id]', params: { id } }} asChild>{who}</Link> : who}
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.line },
  who: { flexDirection: 'row', alignItems: 'center', gap: 12, flexGrow: 1, flexShrink: 1, flexBasis: 150, minHeight: 46 },
  initial: { width: 42, height: 42, borderRadius: 21, backgroundColor: color.raised, alignItems: 'center', justifyContent: 'center' },
});
