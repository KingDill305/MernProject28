import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { C, CATEGORIES, CLUB_EMOJIS, THEME_IDS, themeOf } from '../lib/theme';
import { Button, Chips, Field, Message, s } from '../components/ui';

const cap = (w) => w[0].toUpperCase() + w.slice(1);

// Club leaders and admins: start a club (you become its first officer).
export default function NewClub() {
  const { user, canCreateClubs } = useAuth();
  const [form, setForm] = useState({ Name: '', Category: 'Academic', Emoji: '⭐', Theme: 'confetti', Description: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  if (!canCreateClubs) {
    return (
      <View style={[s.screen, s.pad]}>
        <Text style={s.h1}>Clubs are started by club leaders</Text>
        <Text style={s.body}>Ask an admin to give you club-leader access.</Text>
      </View>
    );
  }

  async function save() {
    if (!form.Name.trim()) return setError('Give the club a name.');
    setBusy(true);
    setError('');
    try {
      const res = await api.createClub(user.id, { ...form, Name: form.Name.trim(), Description: form.Description.trim() });
      router.replace(`/club/${res.id}`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  const t = themeOf(form.Theme);
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <ScrollView style={s.screen} contentContainerStyle={s.pad} keyboardShouldPersistTaps="handled">
        <View style={{ backgroundColor: t.bg, borderRadius: 14, padding: 20, alignItems: 'center', marginBottom: 16 }}>
          <Text style={{ fontSize: 48 }}>{form.Emoji}</Text>
          <Text style={{ color: t.fg, fontSize: 22, fontWeight: '800', marginTop: 6 }}>{form.Name || 'Your club'}</Text>
        </View>
        <Field label="Club name" value={form.Name} onChangeText={set('Name')} autoCapitalize="words" placeholder="Robotics Club" />
        <Chips label="Category" options={CATEGORIES.map((c) => ({ id: c, label: c }))} value={form.Category} onChange={set('Category')} />
        <Chips label="Icon" options={CLUB_EMOJIS.map((e) => ({ id: e, label: e }))} value={form.Emoji} onChange={set('Emoji')} />
        <Chips label="Color" options={THEME_IDS.map((id) => ({ id, label: cap(id), color: themeOf(id).bg }))} value={form.Theme} onChange={set('Theme')} />
        <Field label="About the club" value={form.Description} onChangeText={set('Description')} multiline autoCapitalize="sentences"
          style={[s.input, { minHeight: 100, textAlignVertical: 'top' }]} placeholder="What you do, when you meet, who can join" />
        <Message error={error} />
        <Button title="Create club" onPress={save} busy={busy} />
        <Text style={[s.muted, { marginTop: 10, color: C.muted }]}>You’ll be the club’s first officer.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
