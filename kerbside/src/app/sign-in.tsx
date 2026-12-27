import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Button, ErrorText, Field, Notice, Page, Txt } from '@/components/ui';
import { api } from '@/lib/api';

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
      <Txt v="hero" style={{ marginTop: 48 }}>Kerbside</Txt>
      <Txt muted>Photograph cars. Find out what they are, what they're worth and how rare they are.</Txt>
      {checkEmail ? <Notice title="Check your email">{`Open the link we sent to ${email.trim()}, then sign in here.`}</Notice> : null}
      <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none"
        autoCorrect={false} autoComplete="email" textContentType="emailAddress" />
      <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry
        autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
        hint={mode === 'up' ? 'At least 8 characters.' : undefined}
        onSubmitEditing={() => valid && submit.mutate()} />
      <ErrorText error={submit.error} />
      <Button kind="primary" label={mode === 'in' ? 'Sign in' : 'Create account'} disabled={!valid}
        busy={submit.isPending} onPress={() => submit.mutate()} />
      <Button label={mode === 'in' ? 'New here? Create an account' : 'Have an account? Sign in'}
        onPress={() => { submit.reset(); setMode(mode === 'in' ? 'up' : 'in'); }} />
    </Page>
  );
}
