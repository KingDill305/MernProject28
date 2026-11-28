import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { EVENT_EMOJIS, THEME_IDS, formatWhen, themeOf } from '../lib/theme';
import { Button, Chips, Field, Message, s } from '../components/ui';

const cap = (w) => w[0].toUpperCase() + w.slice(1);
const pad = (n) => String(n).padStart(2, '0');

// "2026-12-05" + "18:30" -> local Date, or null if either is malformed
function toDate(day, time) {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day.trim());
  const t = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!d || !t) return null;
  const out = new Date(+d[1], +d[2] - 1, +d[3], +t[1], +t[2]);
  return isNaN(out) || +t[1] > 23 || +t[2] > 59 ? null : out;
}

// Club officers (and admins): post an event. params: clubId, clubName, theme
export default function NewEvent() {
  const { clubId, clubName, theme } = useLocalSearchParams();
  const { user } = useAuth();
  const tomorrow = new Date(Date.now() + 86400000);
  const [form, setForm] = useState({
    Title: '', Emoji: '🎉', Theme: theme || 'confetti',
    Day: `${tomorrow.getFullYear()}-${pad(tomorrow.getMonth() + 1)}-${pad(tomorrow.getDate())}`,
    StartTime: '18:00', EndTime: '', Location: '', Description: '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  const start = toDate(form.Day, form.StartTime);
  let end = form.EndTime ? toDate(form.Day, form.EndTime) : null;
  if (start && end && end <= start) end = new Date(end.getTime() + 86400000); // ends after midnight

  async function save() {
    if (!form.Title.trim()) return setError('Give your event a name.');
    if (!start) return setError('Enter the date as YYYY-MM-DD and the time as HH:MM (24-hour).');
    if (form.EndTime && !end) return setError('Enter the end time as HH:MM (24-hour), or leave it blank.');
    if (start < new Date()) return setError('Pick a start time in the future.');
    setBusy(true);
    setError('');
    try {
      const res = await api.createEvent(user.id, {
        ClubId: clubId, Title: form.Title.trim(), Emoji: form.Emoji, Theme: form.Theme,
        Start: start.toISOString(), End: end ? end.toISOString() : null,
        Location: form.Location.trim(), Description: form.Description.trim(),
      });
      router.replace(`/event/${res.Code}`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  const t = themeOf(form.Theme);
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <ScrollView style={s.screen} contentContainerStyle={s.pad} keyboardShouldPersistTaps="handled">
        <View style={{ backgroundColor: t.bg, borderRadius: 14, padding: 20, marginBottom: 16 }}>
          <Text style={{ fontSize: 44, alignSelf: 'flex-end' }}>{form.Emoji}</Text>
          <Text style={{ color: t.fg, fontSize: 24, fontWeight: '800' }}>{form.Title || 'Your event'}</Text>
          <Text style={{ color: t.fg, fontWeight: '700', marginTop: 4 }}>{start ? formatWhen(start) : 'Date and time'}</Text>
          {clubName ? <Text style={{ color: t.fg, opacity: 0.9, marginTop: 4 }}>Hosted by {clubName}</Text> : null}
        </View>
        <Field label="Event name" value={form.Title} onChangeText={set('Title')} autoCapitalize="sentences" placeholder="General body meeting" />
        <Chips label="Icon" options={EVENT_EMOJIS.map((e) => ({ id: e, label: e }))} value={form.Emoji} onChange={set('Emoji')} />
        <Chips label="Color" options={THEME_IDS.map((id) => ({ id, label: cap(id), color: themeOf(id).bg }))} value={form.Theme} onChange={set('Theme')} />
        <Field label="Date" value={form.Day} onChangeText={set('Day')} placeholder="YYYY-MM-DD" hint="For example 2026-12-05" keyboardType="numbers-and-punctuation" />
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1 }}><Field label="Starts" value={form.StartTime} onChangeText={set('StartTime')} placeholder="18:00" keyboardType="numbers-and-punctuation" /></View>
          <View style={{ flex: 1 }}><Field label="Ends (optional)" value={form.EndTime} onChangeText={set('EndTime')} placeholder="20:00" keyboardType="numbers-and-punctuation" /></View>
        </View>
        <Field label="Location" value={form.Location} onChangeText={set('Location')} autoCapitalize="words" placeholder="Building and room" />
        <Field label="Details" value={form.Description} onChangeText={set('Description')} multiline autoCapitalize="sentences"
          style={[s.input, { minHeight: 100, textAlignVertical: 'top' }]} placeholder="What to expect, what to bring, food…" />
        <Message error={error} />
        <Button title="Post event" onPress={save} busy={busy} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
