import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PhotoHero } from '@/components/cars';
import { Button, ErrorText, Field, LanguagePicker, Notice, Page, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { coverPhoto } from '@/lib/demoPhotos';
import { t } from '@/lib/i18n';

type Mode = 'in' | 'up' | 'forgot' | 'code';

export default function SignIn() {
  const { top } = useSafeAreaInsets();
  const [mode, setMode] = useState<Mode>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [checkEmail, setCheckEmail] = useState(false);
  const address = email.trim();
  const go = (next: Mode) => { submit.reset(); setPassword(''); setCode(''); setMode(next); };
  const submit = useMutation({
    mutationFn: async () => {
      if (mode === 'in') return api.signIn(address, password);
      if (mode === 'forgot') { await api.sendResetCode(address); setPassword(''); setMode('code'); return; }
      if (mode === 'code') return api.resetPassword(address, code, password);
      if (!(await api.signUp(address, password))) { setCheckEmail(true); setMode('in'); }
    },
  });
  const asksPassword = mode !== 'forgot';
  const isNew = mode === 'up' || mode === 'code';
  const valid = email.includes('@') && (!asksPassword || password.length >= (isNew ? 8 : 1)) && (mode !== 'code' || code.length >= 6);
  const action = { in: t.signIn.signIn, up: t.signIn.create, forgot: t.signIn.sendCode, code: t.signIn.savePassword }[mode];
  return (
    <Page bleed>
      <PhotoHero uri={coverPhoto} label="" height={360}>
        <View style={{ position: 'absolute', top: top + 14, start: 16, end: 16 }}><LanguagePicker /></View>
        <Txt v="hero" style={{ fontSize: 62, lineHeight: 68 }}>Kerbside</Txt>
        <Txt>{t.signIn.tagline}</Txt>
      </PhotoHero>
      {checkEmail ? <Notice title={t.signIn.checkEmail}>{t.signIn.checkEmailBody(address)}</Notice> : null}
      {mode === 'code' ? <Txt>{t.signIn.codeSent(address)}</Txt> : (
        <Field latin label={t.signIn.email} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none"
          autoCorrect={false} autoComplete="email" textContentType="emailAddress" />
      )}
      {mode === 'code' ? (
        <Field latin label={t.signIn.code} value={code} onChangeText={(v) => setCode(v.replace(/\D/g, ''))} keyboardType="number-pad"
          autoComplete="one-time-code" maxLength={10} />
      ) : null}
      {asksPassword ? (
        <Field latin label={mode === 'code' ? t.signIn.newPassword : t.signIn.password} value={password} onChangeText={setPassword} secureTextEntry
          autoComplete={isNew ? 'new-password' : 'current-password'} hint={isNew ? t.signIn.passwordHint : undefined}
          onSubmitEditing={() => valid && submit.mutate()} />
      ) : null}
      <ErrorText error={submit.error} />
      <Button kind="primary" label={action} disabled={!valid} busy={submit.isPending} onPress={() => submit.mutate()} />
      <Button label={mode === 'in' ? t.signIn.toCreate : t.signIn.toSignIn} onPress={() => go(mode === 'in' ? 'up' : 'in')} />
      {mode === 'in' ? <Button label={t.signIn.forgot} onPress={() => go('forgot')} /> : null}
    </Page>
  );
}
