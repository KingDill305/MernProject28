import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Switch, Text, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { C } from '../lib/theme';
import { Button, Chips, Field, Message, s } from '../components/ui';

const ROLES = [
  { id: 'student', label: 'Student' },
  { id: 'leader', label: 'Club leader' },
  { id: 'admin', label: 'Admin' },
];

// Admin: add a user (no params) or edit one (params.user is the JSON from the list).
export default function AdminUser() {
  const params = useLocalSearchParams();
  const { user: me } = useAuth();
  const existing = params.user ? JSON.parse(params.user) : null;
  const self = existing && String(existing._id) === String(me.id);
  const [form, setForm] = useState({
    FirstName: existing?.FirstName || '',
    LastName: existing?.LastName || '',
    Login: existing?.Login || '',
    Email: existing?.Email || '',
    Password: '',
    Role: existing?.Role || 'student',
    Verified: existing ? existing.Verified : true,
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  async function save() {
    if (!form.FirstName.trim() || !form.LastName.trim() || !form.Login.trim()) return setError('First name, last name and username are required.');
    if (!existing && form.Password.length < 8) return setError('Give the account a password of at least 8 characters.');
    if (existing && form.Password && form.Password.length < 8) return setError('New passwords need at least 8 characters.');
    setBusy(true);
    setError('');
    const fields = { ...form, FirstName: form.FirstName.trim(), LastName: form.LastName.trim(), Login: form.Login.trim(), Email: form.Email.trim() };
    if (!fields.Password) delete fields.Password;
    if (self) delete fields.Role;
    try {
      if (existing) await api.adminUpdateUser(existing._id, fields);
      else await api.adminCreateUser(fields);
      router.back();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <Stack.Screen options={{ title: existing ? 'Edit user' : 'Add user' }} />
      <ScrollView style={s.screen} contentContainerStyle={s.pad} keyboardShouldPersistTaps="handled">
        <Field label="First name" value={form.FirstName} onChangeText={set('FirstName')} autoCapitalize="words" />
        <Field label="Last name" value={form.LastName} onChangeText={set('LastName')} autoCapitalize="words" />
        <Field label="Username" value={form.Login} onChangeText={set('Login')} />
        <Field label="Email (optional)" value={form.Email} onChangeText={set('Email')} keyboardType="email-address" />
        <Field
          label={existing ? 'New password (optional)' : 'Password'}
          value={form.Password}
          onChangeText={set('Password')}
          secureTextEntry
          hint={existing ? 'Leave blank to keep their current password.' : 'At least 8 characters. Accounts made here skip email verification.'}
        />
        {self ? (
          <Text style={[s.muted, { marginBottom: 14 }]}>You can’t change your own role.</Text>
        ) : (
          <Chips label="Role" options={ROLES} value={form.Role} onChange={set('Role')} />
        )}
        {existing ? (
          <View style={[s.row, { justifyContent: 'space-between', marginBottom: 14 }]}>
            <Text style={s.label}>Email verified</Text>
            <Switch value={form.Verified} onValueChange={set('Verified')} trackColor={{ true: C.accent }} accessibilityLabel="Email verified" />
          </View>
        ) : null}
        <Message error={error} />
        <Button title={existing ? 'Save changes' : 'Create user'} onPress={save} busy={busy} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
