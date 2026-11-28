import { ActivityIndicator, Alert, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { C, formatWhen, themeOf } from '../lib/theme';

// Yes/no question that works on phones (Alert) and in the browser (window.confirm).
export function confirm(title, message, action = 'Delete') {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${title}\n\n${message}`));
  return new Promise((resolve) =>
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: action, style: 'destructive', onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(false) })
  );
}

export function Field({ label, hint, ...props }) {
  return (
    <View style={s.field}>
      <Text style={s.label}>{label}</Text>
      <TextInput style={s.input} placeholderTextColor={C.muted} autoCapitalize="none" accessibilityLabel={label} {...props} />
      {hint ? <Text style={s.hint}>{hint}</Text> : null}
    </View>
  );
}

export function Button({ title, onPress, busy, kind = 'primary', disabled, style }) {
  const ghost = kind === 'ghost' || kind === 'danger';
  const danger = kind === 'danger';
  return (
    <Pressable
      onPress={onPress}
      disabled={busy || disabled}
      accessibilityRole="button"
      style={({ pressed }) => [s.btn, danger ? s.btnDanger : ghost ? s.btnGhost : s.btnPrimary, (pressed || disabled) && { opacity: 0.7 }, style]}
    >
      {busy ? (
        <ActivityIndicator color={danger ? C.danger : ghost ? C.accent : '#fff'} />
      ) : (
        <Text style={[s.btnText, ghost && { color: danger ? C.danger : C.accent }]}>{title}</Text>
      )}
    </Pressable>
  );
}

export const Message = ({ error, info }) =>
  error ? <Text style={[s.msg, { color: C.danger }]}>{error}</Text>
  : info ? <Text style={[s.msg, { color: C.going }]}>{info}</Text>
  : null;

export const Empty = ({ text }) => <Text style={s.empty}>{text}</Text>;

export function EventCard({ ev, onPress }) {
  const t = themeOf(ev.Theme);
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [s.card, pressed && { opacity: 0.8 }]}>
      <View style={[s.poster, { backgroundColor: t.bg }]}>
        <Text style={s.posterEmoji}>{ev.Emoji || '🎉'}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={s.cardTitle} numberOfLines={2}>{ev.Title}</Text>
        <Text style={s.cardMeta}>{formatWhen(ev.Start)}</Text>
        <Text style={s.cardMeta} numberOfLines={1}>{[ev.ClubName, ev.Location].filter(Boolean).join(' · ')}</Text>
        <View style={s.row}>
          {ev.Cancelled ? <Tag text="Cancelled" color={C.danger} /> : null}
          {ev.MyStatus === 'going' ? <Tag text="Going" color={C.going} /> : null}
          {ev.MyStatus === 'maybe' ? <Tag text="Maybe" color={C.maybe} /> : null}
          {typeof ev.GoingCount === 'number' ? <Text style={s.cardMeta}>{ev.GoingCount} going</Text> : null}
        </View>
      </View>
    </Pressable>
  );
}

// A row of tappable choices (emoji, category, theme, role). options: [{ id, label, color? }]
export function Chips({ label, options, value, onChange }) {
  return (
    <View style={s.field}>
      {label ? <Text style={s.label}>{label}</Text> : null}
      <View style={[s.row, { marginTop: 0 }]}>
        {options.map((o) => {
          const on = o.id === value;
          return (
            <Pressable
              key={o.id}
              onPress={() => onChange(o.id)}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={o.a11y || o.label}
              style={[s.chip, on && { borderColor: C.ink, borderWidth: 2, backgroundColor: '#ECE8FB' }]}
            >
              {o.color ? <View style={[s.swatch, { backgroundColor: o.color }]} /> : null}
              <Text style={[s.chipText, on && { fontWeight: '800' }]}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export const Tag = ({ text, color }) => (
  <View style={[s.tag, { borderColor: color }]}><Text style={[s.tagText, { color }]}>{text}</Text></View>
);

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.paper },
  pad: { padding: 16 },
  h1: { fontSize: 28, fontWeight: '800', color: C.ink, marginBottom: 6 },
  h2: { fontSize: 18, fontWeight: '700', color: C.ink, marginTop: 20, marginBottom: 8 },
  body: { fontSize: 15, color: C.ink, lineHeight: 22 },
  muted: { fontSize: 14, color: C.muted, lineHeight: 20 },
  field: { marginBottom: 14 },
  label: { fontSize: 14, fontWeight: '600', color: C.ink, marginBottom: 6 },
  input: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 12, fontSize: 16, color: C.ink },
  hint: { fontSize: 13, color: C.muted, marginTop: 4 },
  btn: { borderRadius: 10, paddingVertical: 14, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', minHeight: 48 },
  btnPrimary: { backgroundColor: C.accent },
  btnGhost: { backgroundColor: 'transparent', borderWidth: 1, borderColor: C.accent },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  msg: { fontSize: 14, marginBottom: 12 },
  link: { color: C.accent, fontWeight: '600', fontSize: 15, textAlign: 'center', paddingVertical: 10 },
  empty: { textAlign: 'center', color: C.muted, fontSize: 15, marginTop: 40, paddingHorizontal: 24 },
  card: { flexDirection: 'row', gap: 12, backgroundColor: C.surface, borderRadius: 12, borderWidth: 1, borderColor: C.line, padding: 12, marginBottom: 10 },
  poster: { width: 64, height: 64, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  posterEmoji: { fontSize: 30 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: C.ink },
  cardMeta: { fontSize: 13, color: C.muted, marginTop: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6, flexWrap: 'wrap' },
  tag: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  tagText: { fontSize: 12, fontWeight: '700' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: C.line, backgroundColor: C.surface },
  chipText: { fontSize: 15, color: C.ink },
  swatch: { width: 20, height: 20, borderRadius: 10 },
  btnDanger: { backgroundColor: 'transparent', borderWidth: 1, borderColor: C.danger },
  stat: { flexBasis: '30%', flexGrow: 1, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, borderRadius: 12, padding: 10 },
  statNum: { fontSize: 22, fontWeight: '800', color: C.ink },
});
