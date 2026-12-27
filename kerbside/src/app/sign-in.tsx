import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Button, ErrorText, Field, LanguagePicker, Notice, Page, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { t } from '@/lib/i18n';

export default function SignIn() {
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [checkEmail, setCheckEmail] = useState(false);
  const submit = useMutation({
    mutationFn: async () => {
      if (mode === 'in') return api.signIn(email.trim(), password);
      if (!(await api.signUp(email.trim(), password))) { setCheckEmail(true); setMode('in'); }
    },
  });
  const valid = email.includes('@') && password.length >= (mode === 'up' ? 8 : 1);
  return (
    <Page top>
      <LanguagePicker />
      <Txt v="hero" style={{ marginTop: 24 }}>Kerbside</Txt>
      <Txt muted>{t.signIn.tagline}</Txt>
      {checkEmail ? <Notice title={t.signIn.checkEmail}>{t.signIn.checkEmailBody(email.trim())}</Notice> : null}
      <Field latin label={t.signIn.email} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none"
        autoCorrect={false} autoComplete="email" textContentType="emailAddress" />
      <Field latin label={t.signIn.password} value={password} onChangeText={setPassword} secureTextEntry
        autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
        hint={mode === 'up' ? t.signIn.passwordHint : undefined}
        onSubmitEditing={() => valid && submit.mutate()} />
      <ErrorText error={submit.error} />
      <Button kind="primary" label={mode === 'in' ? t.signIn.signIn : t.signIn.create} disabled={!valid}
        busy={submit.isPending} onPress={() => submit.mutate()} />
      <Button label={mode === 'in' ? t.signIn.toCreate : t.signIn.toSignIn}
        onPress={() => { submit.reset(); setMode(mode === 'in' ? 'up' : 'in'); }} />
    </Page>
  );
}
