import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, RefreshControl, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { C, ROLE_LABEL, themeOf } from '../../lib/theme';
import { Button, Chips, Empty, Message, Tag, confirm, s } from '../../components/ui';

const ROLE_COLOR = { student: C.muted, leader: C.going, admin: C.accent };
const FILTERS = [
  { id: '', label: 'All' },
  { id: 'student', label: 'Students' },
  { id: 'leader', label: 'Leaders' },
  { id: 'admin', label: 'Admins' },
];

// Admin tab (only shown to admins): users and clubs.
export default function Admin() {
  const { user: me } = useAuth();
  const [section, setSection] = useState('users');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [role, setRole] = useState('');
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState(null);
  const [clubs, setClubs] = useState(null);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    try {
      const [st, list] = await Promise.all([
        api.adminStats(),
        section === 'users' ? api.adminUsers({ search: query, role }) : api.adminClubs(),
      ]);
      setStats(st);
      if (section === 'users') setUsers(list); else setClubs(list);
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, [section, query, role]);

  useFocusEffect(useCallback(() => { load(); }, [load]));
  const refresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  async function act(id, fn, msg) {
    setBusyId(id);
    setInfo('');
    try { await fn(); setInfo(msg); setError(''); await load(); }
    catch (err) { setError(err.message); }
    finally { setBusyId(null); }
  }

  const name = (u) => `${u.FirstName} ${u.LastName}`;

  async function removeUser(u) {
    if (!(await confirm(`Delete ${name(u)}?`, 'Their club memberships, RSVPs and comments are removed too.'))) return;
    act(u._id, () => api.adminDeleteUser(u._id), `${name(u)} was deleted.`);
  }
  async function removeClub(c) {
    if (!(await confirm(`Delete ${c.Name}?`, `Its ${c.EventCount} events, RSVPs and comments are removed too.`))) return;
    act(c._id, () => api.adminDeleteClub(c._id), `${c.Name} was deleted.`);
  }

  const header = (
    <View>
      {stats ? (
        <View style={[s.row, { marginTop: 0, marginBottom: 12 }]}>
          {[['Users', stats.users], ['Leaders', stats.leaders], ['Admins', stats.admins], ['Unverified', stats.unverified], ['Clubs', stats.clubs], ['Upcoming', stats.upcomingEvents]].map(([label, n]) => (
            <View key={label} style={s.stat}>
              <Text style={s.statNum}>{n}</Text>
              <Text style={s.cardMeta}>{label}</Text>
            </View>
          ))}
        </View>
      ) : null}
      <Chips options={[{ id: 'users', label: 'Users' }, { id: 'clubs', label: 'Clubs' }]} value={section} onChange={setSection} />
      {section === 'users' ? (
        <>
          <TextInput
            style={[s.input, { marginBottom: 10 }]}
            value={search}
            onChangeText={setSearch}
            placeholder="Search name, username or email"
            placeholderTextColor={C.muted}
            accessibilityLabel="Search users"
            autoCapitalize="none"
          />
          <Chips options={FILTERS} value={role} onChange={setRole} />
          <Button title="Add user" onPress={() => router.push('/admin-user')} style={{ marginBottom: 12 }} />
        </>
      ) : null}
      <Message error={error} info={info} />
    </View>
  );

  if (section === 'clubs') {
    return (
      <FlatList
        style={s.screen}
        data={clubs || []}
        keyExtractor={(c) => String(c._id)}
        contentContainerStyle={s.pad}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={C.accent} />}
        ListHeaderComponent={header}
        ListEmptyComponent={<Empty text={clubs ? 'No clubs yet.' : 'Loading…'} />}
        renderItem={({ item: c }) => (
          <View style={[s.card, { flexDirection: 'column' }]}>
            <Pressable onPress={() => router.push(`/club/${c._id}`)} accessibilityRole="button" style={{ flexDirection: 'row', gap: 12 }}>
              <View style={[s.poster, { backgroundColor: themeOf(c.Theme).bg }]}><Text style={s.posterEmoji}>{c.Emoji || '⭐'}</Text></View>
              <View style={{ flex: 1 }}>
                <Text style={s.cardTitle}>{c.Name}</Text>
                <Text style={s.cardMeta}>{c.MemberCount} members · {c.EventCount} events</Text>
                <Text style={s.cardMeta} numberOfLines={2}>Officers: {c.Officers.join(', ') || 'none'}</Text>
              </View>
            </Pressable>
            <Button title="Delete club" kind="danger" busy={busyId === c._id} onPress={() => removeClub(c)} />
          </View>
        )}
      />
    );
  }

  return (
    <FlatList
      style={s.screen}
      data={users || []}
      keyExtractor={(u) => String(u._id)}
      contentContainerStyle={s.pad}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={C.accent} />}
      ListHeaderComponent={header}
      ListEmptyComponent={<Empty text={users ? 'No users match.' : 'Loading…'} />}
      renderItem={({ item: u }) => {
        const self = String(u._id) === String(me.id);
        const busy = busyId === u._id;
        return (
          <View style={[s.card, { flexDirection: 'column', gap: 8 }]}>
            <View>
              <Text style={s.cardTitle}>{name(u)}{self ? ' (you)' : ''}</Text>
              <Text style={s.cardMeta}>@{u.Login}{u.Email ? ` · ${u.Email}` : ''}</Text>
              <View style={s.row}>
                <Tag text={ROLE_LABEL[u.Role]} color={ROLE_COLOR[u.Role]} />
                {!u.Verified ? <Tag text="Unverified" color={C.maybe} /> : null}
                {u.OfficerOf ? <Text style={s.cardMeta}>Officer of {u.OfficerOf}</Text> : null}
              </View>
            </View>
            <View style={[s.row, { marginTop: 0 }]}>
              {u.Role === 'student' ? (
                <Button title="Make club leader" busy={busy} style={{ flex: 1 }}
                  onPress={() => act(u._id, () => api.adminSetRole(u._id, 'leader'), `${name(u)} can now start clubs.`)} />
              ) : null}
              {u.Role === 'leader' ? (
                <Button title="Revoke leader" kind="danger" busy={busy} style={{ flex: 1 }}
                  onPress={() => act(u._id, () => api.adminSetRole(u._id, 'student'), `${name(u)} can no longer start clubs.`)} />
              ) : null}
              <Button title="Edit" kind="ghost" style={{ flex: 1 }}
                onPress={() => router.push({ pathname: '/admin-user', params: { user: JSON.stringify(u) } })} />
              {!self ? <Button title="Delete" kind="danger" busy={busy} style={{ flex: 1 }} onPress={() => removeUser(u)} /> : null}
            </View>
          </View>
        );
      }}
    />
  );
}
