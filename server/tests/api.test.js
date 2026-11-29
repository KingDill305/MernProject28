// One or more tests for every API endpoint. Runs against a throwaway in-memory
// MongoDB, so it never touches the real database:  cd server && npm test
//
// Uses Node's built-in test runner (node:test). Jest's sandbox breaks the MongoDB
// driver's connection handshake ("Missing required sub-document 'driver'").
process.env.NODE_ENV = 'test';

const { describe, test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

// Small expect() helper so the assertions read like plain English.
const expect = (actual) => ({
  toBe: (expected) => assert.equal(actual, expected),
  toEqual: (expected) => assert.deepEqual(actual, expected),
  toHaveLength: (n) => assert.equal(actual.length, n),
  toBeTruthy: () => assert.ok(actual),
  toBeUndefined: () => assert.equal(actual, undefined),
  toBeNull: () => assert.equal(actual, null),
  toMatch: (re) => assert.match(actual, re),
});
process.env.JWT_SECRET = 'test-secret';

const request = require('supertest');
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../app');
const User = require('../models/User');

let mongo;
const sentMail = [];

before(async () => {
  // Capture verification / reset emails instead of calling Resend
  global.fetch = async (url, opts) => {
    sentMail.push(JSON.parse(opts.body));
    return { ok: true, text: async () => '' };
  };
  // The first run downloads a MongoDB binary (a few hundred MB), so allow up to 10 minutes.
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
});

after(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

beforeEach(async () => {
  sentMail.length = 0;
  await Promise.all(Object.values(mongoose.connection.collections).map((c) => c.deleteMany({})));
});

const api = () => request(app);

async function makeUser(Login, Role = 'student', extra = {}) {
  return User.create({
    FirstName: Login, LastName: 'Test', Login, Email: `${Login}@test.edu`,
    Password: await bcrypt.hash('password123', 4), Verified: true, Role, ...extra,
  });
}
async function loginAs(Login) {
  const res = await api().post('/api/login').send({ Login, Password: 'password123' });
  return { id: res.body.id, token: res.body.token, auth: { Authorization: `Bearer ${res.body.token}` } };
}
async function makeClub(leaderLogin = 'leader') {
  await makeUser(leaderLogin, 'leader');
  const me = await loginAs(leaderLogin);
  const res = await api().post('/api/clubs').set(me.auth).send({ Name: 'Chess Club', Category: 'Academic' });
  return { me, clubId: res.body.id };
}
async function makeEvent() {
  const { me, clubId } = await makeClub();
  const res = await api().post('/api/events').send({
    UserId: me.id, ClubId: clubId, Title: 'Open play', Start: new Date(Date.now() + 86400000).toISOString(),
  });
  return { me, clubId, code: res.body.Code };
}

// ---------- Accounts ----------
describe('POST /api/register', () => {
  test('creates an unverified account and emails a link', async () => {
    const res = await api().post('/api/register').send({ FirstName: 'A', LastName: 'B', Login: 'ab', Password: 'password123', Email: 'ab@test.edu' });
    expect(res.status).toBe(201);
    expect(sentMail).toHaveLength(1);
    expect((await User.findOne({ Login: 'ab' })).Verified).toBe(false);
  });
  test('rejects a duplicate login', async () => {
    await makeUser('dup');
    const res = await api().post('/api/register').send({ FirstName: 'A', LastName: 'B', Login: 'dup', Password: 'x' });
    expect(res.status).toBe(409);
  });
});

describe('email verification', () => {
  test('POST /api/verify-email verifies with a valid token', async () => {
    await makeUser('v', 'student', { Verified: false, VerifyToken: 'tok', VerifyExpires: new Date(Date.now() + 60000) });
    const res = await api().post('/api/verify-email').send({ token: 'tok' });
    expect(res.status).toBe(200);
    expect((await User.findOne({ Login: 'v' })).Verified).toBe(true);
  });
  test('GET /api/verify-email rejects a bad token', async () => {
    const res = await api().get('/api/verify-email?token=nope');
    expect(res.status).toBe(400);
  });
  test('POST /api/resend-verification sends a new link', async () => {
    await makeUser('r', 'student', { Verified: false });
    const res = await api().post('/api/resend-verification').send({ Email: 'r@test.edu' });
    expect(res.status).toBe(200);
    expect(sentMail).toHaveLength(1);
  });
});

describe('POST /api/login', () => {
  test('returns a token and the role', async () => {
    await makeUser('leader1', 'leader');
    const res = await api().post('/api/login').send({ Login: 'leader1', Password: 'password123' });
    expect(res.status).toBe(200);
    expect(res.body.Role).toBe('leader');
    expect(res.body.token).toBeTruthy();
  });
  test('401 on a wrong password', async () => {
    await makeUser('u');
    expect((await api().post('/api/login').send({ Login: 'u', Password: 'wrong' })).status).toBe(401);
  });
  test('403 when the email is not verified', async () => {
    await makeUser('u', 'student', { Verified: false });
    expect((await api().post('/api/login').send({ Login: 'u', Password: 'password123' })).status).toBe(403);
  });
});

describe('password recovery', () => {
  test('POST /api/forgot-password emails a reset link', async () => {
    await makeUser('f');
    const res = await api().post('/api/forgot-password').send({ Email: 'f@test.edu' });
    expect(res.status).toBe(200);
    expect(sentMail[0].subject).toMatch(/reset/i);
  });
  test('POST /api/reset-password sets a new password', async () => {
    await makeUser('f', 'student', { ResetToken: 'rt', ResetExpires: new Date(Date.now() + 60000) });
    const res = await api().post('/api/reset-password').send({ token: 'rt', Password: 'newpassword1' });
    expect(res.status).toBe(200);
    expect((await api().post('/api/login').send({ Login: 'f', Password: 'newpassword1' })).status).toBe(200);
  });
});

describe('GET /api/me', () => {
  test('returns the current user', async () => {
    await makeUser('me', 'admin');
    const me = await loginAs('me');
    const res = await api().get('/api/me').set(me.auth);
    expect(res.body.Role).toBe('admin');
  });
  test('401 without a token', async () => {
    expect((await api().get('/api/me')).status).toBe(401);
  });
});

// ---------- Cards (original class example endpoints) ----------
describe('card endpoints', () => {
  test('POST /api/cards saves a card for a user', async () => {
    const res = await api().post('/api/cards').send({ PlayerName: 'Ken Griffey Jr.', TeamName: 'Mariners', CardValue: 50, Publisher: 'Upper Deck', UserId: 'u1' });
    expect(res.status).toBe(200);
    expect(res.body.PlayerName).toBe('Ken Griffey Jr.');
  });
  test('GET /api/cards/:userId returns only that user’s cards', async () => {
    await api().post('/api/cards').send({ PlayerName: 'A', UserId: 'u1' });
    await api().post('/api/cards').send({ PlayerName: 'B', UserId: 'u2' });
    const res = await api().get('/api/cards/u1');
    expect(res.status).toBe(200);
    expect(res.body.every((c) => c.UserId === 'u1')).toBe(true);
    expect(res.body.some((c) => c.PlayerName === 'A')).toBe(true);
  });
});

// ---------- Clubs ----------
describe('POST /api/clubs', () => {
  test('a club leader can start a club and becomes its officer', async () => {
    const { me, clubId } = await makeClub();
    const res = await api().get(`/api/clubs/${clubId}?userId=${me.id}`);
    expect(res.body.MyRole).toBe('officer');
  });
  test('a student cannot start a club', async () => {
    await makeUser('s');
    const me = await loginAs('s');
    const res = await api().post('/api/clubs').set(me.auth).send({ Name: 'Nope' });
    expect(res.status).toBe(403);
  });
  test('401 without logging in', async () => {
    expect((await api().post('/api/clubs').send({ Name: 'Nope' })).status).toBe(401);
  });
});

describe('club endpoints', () => {
  test('GET /api/clubs lists and searches', async () => {
    await makeClub();
    const res = await api().get('/api/clubs?search=chess');
    expect(res.body).toHaveLength(1);
  });
  test('GET /api/clubs/:id 404s for an unknown club', async () => {
    expect((await api().get(`/api/clubs/${new mongoose.Types.ObjectId()}`)).status).toBe(404);
  });
  test('PUT /api/clubs/:id lets officers edit', async () => {
    const { me, clubId } = await makeClub();
    const res = await api().put(`/api/clubs/${clubId}`).send({ UserId: me.id, Name: 'Chess & Go' });
    expect(res.status).toBe(200);
  });
  test('POST /api/clubs/:id/join and /leave', async () => {
    const { clubId } = await makeClub();
    const s = await makeUser('s');
    expect((await api().post(`/api/clubs/${clubId}/join`).send({ UserId: s._id })).status).toBe(200);
    expect((await api().post(`/api/clubs/${clubId}/leave`).send({ UserId: s._id })).status).toBe(200);
  });
  test('POST /api/clubs/:id/role promotes a member', async () => {
    const { me, clubId } = await makeClub();
    const s = await makeUser('s');
    await api().post(`/api/clubs/${clubId}/join`).send({ UserId: s._id });
    const res = await api().post(`/api/clubs/${clubId}/role`).send({ UserId: me.id, MemberId: s._id, Role: 'officer' });
    expect(res.status).toBe(200);
  });
  test('DELETE /api/clubs/:id is officers only', async () => {
    const { me, clubId } = await makeClub();
    const s = await makeUser('s');
    expect((await api().delete(`/api/clubs/${clubId}`).send({ UserId: s._id })).status).toBe(403);
    expect((await api().delete(`/api/clubs/${clubId}`).send({ UserId: me.id })).status).toBe(200);
  });
});

// ---------- Events ----------
describe('event endpoints', () => {
  test('POST /api/events creates an event for an officer', async () => {
    const { code } = await makeEvent();
    expect(code).toBeTruthy();
  });
  test('GET /api/events lists upcoming events', async () => {
    const { me } = await makeEvent();
    const res = await api().get(`/api/events?userId=${me.id}`);
    expect(res.body).toHaveLength(1);
  });
  test('GET /api/events/:code returns details', async () => {
    const { code } = await makeEvent();
    expect((await api().get(`/api/events/${code}`)).body.Title).toBe('Open play');
  });
  test('PUT /api/events/:code edits', async () => {
    const { me, code } = await makeEvent();
    expect((await api().put(`/api/events/${code}`).send({ UserId: me.id, Title: 'Blitz night' })).status).toBe(200);
  });
  test('DELETE /api/events/:code cancels', async () => {
    const { me, code } = await makeEvent();
    await api().delete(`/api/events/${code}`).send({ UserId: me.id });
    expect((await api().get(`/api/events/${code}`)).body.Cancelled).toBe(true);
  });
  test('POST /api/events/:code/rsvp', async () => {
    const { code } = await makeEvent();
    const s = await makeUser('s');
    const res = await api().post(`/api/events/${code}/rsvp`).send({ UserId: s._id, Status: 'going', PlusOnes: 2 });
    expect(res.body.PlusOnes).toBe(2);
  });
  test('GET and POST /api/events/:code/comments', async () => {
    const { me, code } = await makeEvent();
    await api().post(`/api/events/${code}/comments`).send({ UserId: me.id, Text: 'See you there' });
    expect((await api().get(`/api/events/${code}/comments`)).body).toHaveLength(1);
  });
});

// ---------- Admin ----------
describe('admin endpoints', () => {
  let admin;
  beforeEach(async () => {
    await makeUser('admin', 'admin');
    admin = await loginAs('admin');
  });

  test('non-admins get 403', async () => {
    await makeUser('s');
    const s = await loginAs('s');
    expect((await api().get('/api/admin/users').set(s.auth)).status).toBe(403);
  });
  test('GET /api/admin/stats', async () => {
    const res = await api().get('/api/admin/stats').set(admin.auth);
    expect(res.body.admins).toBe(1);
  });
  test('GET /api/admin/users never returns password hashes', async () => {
    await makeUser('s');
    const res = await api().get('/api/admin/users?search=s').set(admin.auth);
    expect(res.status).toBe(200);
    expect(res.body[0].Password).toBeUndefined();
  });
  test('POST /api/admin/users creates a verified account', async () => {
    const res = await api().post('/api/admin/users').set(admin.auth)
      .send({ FirstName: 'New', LastName: 'Leader', Login: 'newl', Password: 'password123', Role: 'leader' });
    expect(res.status).toBe(201);
    expect((await api().post('/api/login').send({ Login: 'newl', Password: 'password123' })).body.Role).toBe('leader');
  });
  test('PUT /api/admin/users/:id edits a user', async () => {
    const s = await makeUser('s');
    const res = await api().put(`/api/admin/users/${s._id}`).set(admin.auth).send({ FirstName: 'Sam', Verified: false });
    expect(res.body.user.FirstName).toBe('Sam');
    expect(res.body.user.Verified).toBe(false);
  });
  test('PUT /api/admin/users/:id/role grants and revokes club-leader access', async () => {
    const s = await makeUser('s');
    const me = await loginAs('s');
    await api().put(`/api/admin/users/${s._id}/role`).set(admin.auth).send({ Role: 'leader' });
    expect((await api().post('/api/clubs').set(me.auth).send({ Name: 'Mine' })).status).toBe(201);
    await api().put(`/api/admin/users/${s._id}/role`).set(admin.auth).send({ Role: 'student' });
    expect((await api().post('/api/clubs').set(me.auth).send({ Name: 'Again' })).status).toBe(403);
  });
  test('the last admin cannot be demoted', async () => {
    const res = await api().put(`/api/admin/users/${admin.id}/role`).set(admin.auth).send({ Role: 'student' });
    expect(res.status).toBe(400);
  });
  test('DELETE /api/admin/users/:id removes the user and their memberships', async () => {
    const { clubId } = await makeClub();
    const s = await makeUser('s');
    await api().post(`/api/clubs/${clubId}/join`).send({ UserId: s._id });
    expect((await api().delete(`/api/admin/users/${s._id}`).set(admin.auth)).status).toBe(200);
    expect(await User.findById(s._id)).toBeNull();
    expect((await api().get(`/api/clubs/${clubId}`)).body.Members).toHaveLength(1);
  });
  test('admins cannot delete themselves', async () => {
    expect((await api().delete(`/api/admin/users/${admin.id}`).set(admin.auth)).status).toBe(400);
  });
  test('GET /api/admin/clubs and DELETE /api/admin/clubs/:id', async () => {
    const { clubId } = await makeClub();
    const list = await api().get('/api/admin/clubs').set(admin.auth);
    expect(list.body[0].Officers).toEqual(['leader Test']);
    expect((await api().delete(`/api/admin/clubs/${clubId}`).set(admin.auth)).status).toBe(200);
  });
  test('admins can edit any club through the normal endpoint', async () => {
    const { clubId } = await makeClub();
    const res = await api().put(`/api/clubs/${clubId}`).set(admin.auth).send({ UserId: admin.id, Name: 'Renamed' });
    expect(res.status).toBe(200);
  });
});
