import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps, ReactNode } from 'react';
import {
  ActivityIndicator, Alert, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View,
  type TextInputProps, type TextProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { explain } from '@/lib/errors';
import { language, LANGUAGES, chooseLanguage, t } from '@/lib/i18n';
import { color, font } from '@/lib/theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

const variants = StyleSheet.create({
  hero: { fontFamily: font.bold, fontSize: 40, lineHeight: 42 },
  title: { fontFamily: font.bold, fontSize: 28, lineHeight: 31 },
  heading: { fontFamily: font.semi, fontSize: 20, lineHeight: 24 },
  body: { fontSize: 16, lineHeight: 23 },
  small: { fontSize: 14, lineHeight: 19 },
});

export function Txt({ v = 'body', muted, style, ...rest }: TextProps & { v?: keyof typeof variants; muted?: boolean }) {
  // Follow the app's language even when a line starts with a Latin name.
  const writingDirection = language === 'he' ? 'rtl' : 'ltr';
  return <Text {...rest} style={[variants[v], { writingDirection, color: muted ? color.muted : color.text }, style]} />;
}

type ButtonProps = {
  label: string;
  onPress: () => void;
  icon?: IconName;
  kind?: 'primary' | 'plain' | 'danger';
  busy?: boolean;
  disabled?: boolean;
  compact?: boolean;
};
export function Button({ label, onPress, icon, kind = 'plain', busy, disabled, compact }: ButtonProps) {
  const ink = kind === 'primary' ? color.ink : kind === 'danger' ? color.bad : color.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!(disabled || busy), busy: !!busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        compact && styles.compact,
        { backgroundColor: kind === 'primary' ? color.plate : color.raised, opacity: disabled ? 0.45 : pressed ? 0.75 : 1 },
      ]}>
      {busy ? <ActivityIndicator color={ink} /> : icon ? <Ionicons name={icon} size={compact ? 17 : 21} color={ink} /> : null}
      <Text style={{ fontFamily: font.semi, fontSize: compact ? 17 : 20, color: ink }}>{label}</Text>
    </Pressable>
  );
}

/** `latin` is for emails, usernames and codes, which read left to right in both languages. */
export function Field({ label, hint, latin, ...input }: TextInputProps & { label: string; hint?: string; latin?: boolean }) {
  return (
    <View style={{ gap: 6 }}>
      <Txt v="small" muted>{label}</Txt>
      <TextInput accessibilityLabel={label} placeholderTextColor={color.muted} {...input} style={[styles.input, latin && { writingDirection: 'ltr' }]} />
      {hint ? <Txt v="small" muted>{hint}</Txt> : null}
    </View>
  );
}

/** A row of choices; scrolls sideways when they don't fit. */
export function Choices<T extends string>({ options, value, onChange }: {
  options: { value: T; label: string }[]; value: T; onChange: (v: T) => void;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16, flexGrow: 0 }}
      contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} accessibilityRole="button" accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)} hitSlop={4}
            style={[styles.choice, { backgroundColor: on ? color.text : color.panel }]}>
            <Text style={{ fontFamily: /[\u0590-\u05FF]/.test(o.label) ? font.hebrew : font.semi, fontSize: 17, color: on ? color.ink : color.text }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export const LanguagePicker = () => (
  <Choices options={LANGUAGES} value={language} onChange={chooseLanguage} />
);

/** `top`: no header above, so clear the status bar. `bleed`: starts with a photo that runs under it. */
export function Page({ children, refresh, top, bleed }: {
  children: ReactNode; refresh?: { busy: boolean; run: () => void }; top?: boolean; bleed?: boolean;
}) {
  const inset = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: color.road }}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      refreshControl={refresh && <RefreshControl refreshing={refresh.busy} onRefresh={refresh.run} tintColor={color.muted} />}
      contentContainerStyle={[styles.page, { paddingTop: bleed ? 0 : (top ? inset.top : 0) + 16, paddingBottom: inset.bottom + 32 }]}>
      {children}
    </ScrollView>
  );
}

export function Notice({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <View style={styles.notice}>
      <Txt v="heading">{title}</Txt>
      {children ? <Txt muted>{children}</Txt> : null}
      {action ? <View style={{ alignSelf: 'flex-start', marginTop: 6 }}>{action}</View> : null}
    </View>
  );
}

export const ErrorText = ({ error }: { error: unknown }) =>
  error ? <Txt accessibilityRole="alert" style={{ color: color.bad }}>{explain(error)}</Txt> : null;

/** Shows a spinner or a retryable error until the query has data. */
export function Pending({ query }: { query: { isPending: boolean; error: unknown; refetch: () => void } }) {
  if (query.error) {
    return (
      <Notice title={t.common.loadFailed} action={<Button compact label={t.common.tryAgain} onPress={() => query.refetch()} />}>
        {explain(query.error)}
      </Notice>
    );
  }
  return <ActivityIndicator accessibilityLabel={t.common.loading} color={color.muted} style={{ padding: 40 }} />;
}

export function confirm(title: string, message: string, action: string, run: () => void) {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${message}`)) run();
    return;
  }
  Alert.alert(title, message, [
    { text: t.common.cancel, style: 'cancel' },
    { text: action, style: 'destructive', onPress: run },
  ]);
}

const styles = StyleSheet.create({
  page: { gap: 16, paddingHorizontal: 16, width: '100%', maxWidth: 720, alignSelf: 'center' },
  button: {
    minHeight: 52, borderRadius: 10, paddingHorizontal: 20, gap: 9,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
  },
  compact: { minHeight: 44, paddingHorizontal: 14 },
  input: {
    minHeight: 50, borderRadius: 10, paddingHorizontal: 14, fontSize: 17,
    color: color.text, backgroundColor: color.panel, borderWidth: 1, borderColor: color.line,
  },
  choice: { minHeight: 38, borderRadius: 19, paddingHorizontal: 15, justifyContent: 'center' },
  notice: { backgroundColor: color.panel, borderRadius: 14, padding: 18, gap: 6 },
});
