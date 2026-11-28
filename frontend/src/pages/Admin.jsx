import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import TopBar from '../components/TopBar.jsx';
import ClubBadge from '../components/ClubBadge.jsx';
import Field, { FormMessage } from '../components/Field.jsx';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';

const ROLE_LABEL = { student: 'Student', leader: 'Club leader', admin: 'Admin' };
const ROLE_PILL = { student: 'pill-no', leader: 'pill-going', admin: 'pill-host' };
const BLANK = { FirstName: '', LastName: '', Login: '', Email: '', Password: '', Role: 'student', Verified: true };

// /admin: manage accounts, grant or revoke club-leader access, moderate clubs.
export default function Admin() {
  const [tab, setTab] = useState('users');
  const [stats, setStats] = useState(null);
  const [notice, setNotice] = useState('');

  const loadStats = useCallback(() => api.adminStats().then(setStats).catch(() => {}), []);
  useEffect(() => { loadStats(); }, [loadStats]);

  const done = (msg) => { setNotice(msg); loadStats(); };

  return (
    <div className="app">
      <TopBar />
      <main className="page">
        <div className="page-head">
          <h1 className="page-title">Admin</h1>
        </div>

        {stats && (
          <dl className="admin-stats">
            <Stat label="Users" value={stats.users} />
            <Stat label="Club leaders" value={stats.leaders} />
            <Stat label="Admins" value={stats.admins} />
            <Stat label="Unverified" value={stats.unverified} />
            <Stat label="Clubs" value={stats.clubs} />
            <Stat label="Upcoming events" value={stats.upcomingEvents} />
          </dl>
        )}

        <div className="tabs" role="group" aria-label="Admin sections">
          <button type="button" className="tab" aria-pressed={tab === 'users'} onClick={() => setTab('users')}>Users</button>
          <button type="button" className="tab" aria-pressed={tab === 'clubs'} onClick={() => setTab('clubs')}>Clubs</button>
        </div>

        <p className="visually-hidden" role="status" aria-live="polite">{notice}</p>
        {notice && <p className="flash" aria-hidden="true">{notice}</p>}

        {tab === 'users' ? <UsersPanel onDone={done} /> : <ClubsPanel onDone={done} />}
      </main>
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div className="admin-stat">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function UsersPanel({ onDone }) {
  const { user: me } = useAuth();
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [users, setUsers] = useState([]);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [editing, setEditing] = useState(null); // null | 'new' | user

  const load = useCallback(async () => {
    try { setUsers(await api.adminUsers({ search: search.trim(), role })); setStatus('ready'); }
    catch (err) { setError(err.message); setStatus('error'); }
  }, [search, role]);

  useEffect(() => {
    const t = setTimeout(load, search ? 250 : 0);
    return () => clearTimeout(t);
  }, [load, search]);

  async function act(u, fn, msg) {
    setBusyId(u._id);
    setError('');
    try { await fn(); await load(); onDone(msg); }
    catch (err) { setError(err.message); }
    finally { setBusyId(null); }
  }

  const name = (u) => `${u.FirstName} ${u.LastName}`;
  const remove = (u) => {
    if (!window.confirm(`Delete ${name(u)}? Their club memberships, RSVPs and comments are removed too.`)) return;
    act(u, () => api.adminDeleteUser(u._id), `${name(u)} was deleted.`);
  };

  return (
    <section aria-labelledby="admin-users">
      <h2 id="admin-users" className="visually-hidden">Users</h2>
      <div className="toolbar">
        <div className="search">
          <label htmlFor="user-search" className="visually-hidden">Search users</label>
          <input id="user-search" type="search" placeholder="Search by name, username or email" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="select-wrap">
          <label htmlFor="user-role" className="visually-hidden">Role</label>
          <select id="user-role" value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="">All roles</option>
            <option value="student">Students</option>
            <option value="leader">Club leaders</option>
            <option value="admin">Admins</option>
          </select>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setEditing('new')}>Add user</button>
      </div>

      <FormMessage error={error} />
      {status === 'loading' && <p className="state" role="status">Loading users…</p>}
      {status === 'ready' && users.length === 0 && <p className="state">No users match.</p>}

      {status === 'ready' && users.length > 0 && (
        <ul className="admin-list">
          {users.map((u) => {
            const self = String(u._id) === String(me.id);
            const busy = busyId === u._id;
            return (
              <li key={u._id} className="admin-row">
                <span className="avatar" aria-hidden="true">{(u.FirstName || '?')[0]}</span>
                <div className="admin-row-text">
                  <p className="admin-row-name">
                    {name(u)}{self && <span className="muted"> (you)</span>}
                  </p>
                  <p className="club-row-meta">
                    @{u.Login}{u.Email && <> · {u.Email}</>}
                    {u.OfficerOf > 0 && <> · officer of {u.OfficerOf} {u.OfficerOf === 1 ? 'club' : 'clubs'}</>}
                  </p>
                </div>
                <div className="admin-row-tags">
                  <span className={`pill ${ROLE_PILL[u.Role]}`}>{ROLE_LABEL[u.Role]}</span>
                  {!u.Verified && <span className="pill pill-maybe">Unverified</span>}
                </div>
                <div className="admin-row-actions">
                  {u.Role === 'student' && (
                    <button type="button" className="btn btn-quiet btn-sm" disabled={busy}
                      onClick={() => act(u, () => api.adminSetRole(u._id, 'leader'), `${name(u)} can now start clubs.`)}>
                      Make club leader<span className="visually-hidden">: {name(u)}</span>
                    </button>
                  )}
                  {u.Role === 'leader' && (
                    <button type="button" className="btn btn-danger btn-sm" disabled={busy}
                      onClick={() => act(u, () => api.adminSetRole(u._id, 'student'), `${name(u)} can no longer start clubs.`)}>
                      Revoke leader<span className="visually-hidden">: {name(u)}</span>
                    </button>
                  )}
                  <button type="button" className="btn btn-quiet btn-sm" disabled={busy} onClick={() => setEditing(u)}>
                    Edit<span className="visually-hidden"> {name(u)}</span>
                  </button>
                  {!self && (
                    <button type="button" className="btn btn-danger btn-sm" disabled={busy} onClick={() => remove(u)}>
                      Delete<span className="visually-hidden"> {name(u)}</span>
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {editing && (
        <UserDialog
          user={editing === 'new' ? null : editing}
          self={editing !== 'new' && String(editing._id) === String(me.id)}
          onClose={() => setEditing(null)}
          onSaved={async (msg) => { setEditing(null); await load(); onDone(msg); }}
        />
      )}
    </section>
  );
}

function UserDialog({ user, self, onClose, onSaved }) {
  const ref = useRef(null);
  const creating = !user;
  const [form, setForm] = useState(creating ? BLANK : {
    FirstName: user.FirstName, LastName: user.LastName, Login: user.Login, Email: user.Email,
    Password: '', Role: user.Role, Verified: user.Verified,
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const d = ref.current;
    d.showModal();
    return () => d.close();
  }, []);

  const update = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((f) => ({ ...f, [name]: type === 'checkbox' ? checked : value }));
  };

  async function submit(e) {
    e.preventDefault();
    if (!form.FirstName.trim() || !form.LastName.trim() || !form.Login.trim()) return setError('First name, last name and username are required.');
    if (creating && form.Password.length < 8) return setError('Give the account a password of at least 8 characters.');
    if (!creating && form.Password && form.Password.length < 8) return setError('New passwords need at least 8 characters.');
    setError('');
    setBusy(true);
    const fields = { ...form, FirstName: form.FirstName.trim(), LastName: form.LastName.trim(), Login: form.Login.trim(), Email: form.Email.trim() };
    if (!fields.Password) delete fields.Password;
    try {
      if (creating) await api.adminCreateUser(fields);
      else await api.adminUpdateUser(user._id, fields);
      onSaved(creating ? `Created ${fields.FirstName} ${fields.LastName}.` : `Saved changes to ${fields.FirstName} ${fields.LastName}.`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <dialog ref={ref} className="dialog" aria-labelledby="user-dialog-title" onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <form className="form" onSubmit={submit} noValidate>
        <h2 id="user-dialog-title" className="section-title">{creating ? 'Add user' : `Edit ${user.FirstName} ${user.LastName}`}</h2>
        <div className="field-row">
          <Field label="First name" name="FirstName" value={form.FirstName} onChange={update} autoComplete="off" />
          <Field label="Last name" name="LastName" value={form.LastName} onChange={update} autoComplete="off" />
        </div>
        <Field label="Username" name="Login" value={form.Login} onChange={update} autoComplete="off" />
        <Field label="Email (optional)" name="Email" type="email" value={form.Email} onChange={update} autoComplete="off" />
        <Field label={creating ? 'Password' : 'New password (optional)'} name="Password" type="password" value={form.Password} onChange={update}
          autoComplete="new-password" hint={creating ? 'At least 8 characters. Accounts made here skip email verification.' : 'Leave blank to keep their current password.'} />
        <Field label="Role" as="select" name="Role" value={form.Role} onChange={update} disabled={self}
          hint={self ? 'You can’t change your own role.' : 'Club leaders can start clubs and post events for them.'}>
          <option value="student">Student</option>
          <option value="leader">Club leader</option>
          <option value="admin">Admin</option>
        </Field>
        {!creating && (
          <label className="check">
            <input type="checkbox" name="Verified" checked={form.Verified} onChange={update} />
            Email verified
          </label>
        )}
        <FormMessage error={error} />
        <div className="form-actions">
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : creating ? 'Create user' : 'Save changes'}</button>
          <button type="button" className="btn btn-quiet" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </dialog>
  );
}

function ClubsPanel({ onDone }) {
  const [clubs, setClubs] = useState([]);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    try { setClubs(await api.adminClubs()); setStatus('ready'); }
    catch (err) { setError(err.message); setStatus('error'); }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function remove(c) {
    if (!window.confirm(`Delete ${c.Name}? Its ${c.EventCount} events, RSVPs and comments are removed too.`)) return;
    setBusyId(c._id);
    try { await api.adminDeleteClub(c._id); await load(); onDone(`${c.Name} was deleted.`); }
    catch (err) { setError(err.message); }
    finally { setBusyId(null); }
  }

  return (
    <section aria-labelledby="admin-clubs">
      <h2 id="admin-clubs" className="visually-hidden">Clubs</h2>
      <FormMessage error={error} />
      {status === 'loading' && <p className="state" role="status">Loading clubs…</p>}
      {status === 'ready' && clubs.length === 0 && <p className="state">No clubs yet. Make someone a club leader so they can start one.</p>}
      {status === 'ready' && clubs.length > 0 && (
        <ul className="club-list">
          {clubs.map((c) => (
            <li key={c._id} className="club-row">
              <ClubBadge club={c} />
              <div className="club-row-text">
                <h3 className="club-row-name"><Link to={`/clubs/${c._id}`}>{c.Name}</Link></h3>
                <p className="club-row-meta">
                  {c.Category}, {c.MemberCount} {c.MemberCount === 1 ? 'member' : 'members'}, {c.EventCount} {c.EventCount === 1 ? 'event' : 'events'}
                </p>
                <p className="club-row-desc">Officers: {c.Officers.length ? c.Officers.join(', ') : 'none'}</p>
              </div>
              <div className="admin-row-actions">
                <Link className="btn btn-quiet btn-sm" to={`/clubs/${c._id}/edit`}>Edit<span className="visually-hidden"> {c.Name}</span></Link>
                <button type="button" className="btn btn-danger btn-sm" disabled={busyId === c._id} onClick={() => remove(c)}>
                  Delete<span className="visually-hidden"> {c.Name}</span>
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
