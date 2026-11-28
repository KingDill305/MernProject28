// Admin-only API: manage users, hand out / take away club-leader access, and
// moderate clubs. Every route needs a valid token for a user whose Role is admin.
const express = require('express');
const bcrypt = require('bcrypt');
const mongoose = require('mongoose');
const User = require('../models/User');
const { ROLES, roleOf, requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();
router.use('/admin', requireAuth, requireAdmin);

const wrap = (fn) => (req, res) =>
  fn(req, res).catch((err) => {
    console.error(err);
    if (err.code === 11000) return res.status(409).json({ error: 'That login or email is already taken' });
    if (err.name === 'ValidationError' || err.name === 'CastError')
      return res.status(400).json({ error: err.message });
    res.status(500).json({ error: 'Server error' });
  });

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const cleanEmail = (e) => (e ? String(e).trim().toLowerCase() : '');

// Never send password hashes or tokens back to the browser.
const publicUser = (u, clubCounts = new Map()) => ({
  _id: u._id,
  FirstName: u.FirstName,
  LastName: u.LastName,
  Login: u.Login,
  Email: u.Email || '',
  Role: roleOf(u),
  Verified: u.Verified !== false,
  CreatedAt: u.createdAt || (u._id.getTimestamp ? u._id.getTimestamp() : null),
  OfficerOf: clubCounts.get(String(u._id)) || 0,
});

async function loadUser(id, res) {
  const user = mongoose.Types.ObjectId.isValid(id) ? await User.findById(id) : null;
  if (!user) res.status(404).json({ error: 'User not found' });
  return user;
}

const adminCount = () => User.countDocuments({ Role: 'admin' });

// GET /api/admin/stats
router.get(
  '/admin/stats',
  wrap(async (req, res) => {
    const { Club, Event } = mongoose.models;
    const [users, leaders, admins, unverified, clubs, events] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ Role: 'leader' }),
      User.countDocuments({ Role: 'admin' }),
      User.countDocuments({ Verified: false }),
      Club ? Club.countDocuments() : 0,
      Event ? Event.countDocuments({ Start: { $gte: new Date() }, Cancelled: { $ne: true } }) : 0,
    ]);
    res.json({ users, leaders, admins, unverified, clubs, upcomingEvents: events });
  })
);

// GET /api/admin/users?search&role
router.get(
  '/admin/users',
  wrap(async (req, res) => {
    const { search, role } = req.query;
    const filter = {};
    if (search) {
      const rx = { $regex: escapeRegex(String(search)), $options: 'i' };
      filter.$or = [{ FirstName: rx }, { LastName: rx }, { Login: rx }, { Email: rx }];
    }
    if (role === 'student') filter.Role = { $nin: ['leader', 'admin'] };
    else if (ROLES.includes(role)) filter.Role = role;

    const users = await User.find(filter).sort({ LastName: 1, FirstName: 1 }).lean();
    const counts = new Map();
    if (mongoose.models.Club) {
      const rows = await mongoose.models.Club.aggregate([
        { $unwind: '$Members' },
        { $match: { 'Members.Role': 'officer' } },
        { $group: { _id: '$Members.UserId', n: { $sum: 1 } } },
      ]);
      rows.forEach((r) => counts.set(String(r._id), r.n));
    }
    res.json(users.map((u) => publicUser(u, counts)));
  })
);

// POST /api/admin/users  { FirstName, LastName, Login, Password, Email?, Role? }
// Accounts made by an admin are trusted, so they skip email verification.
router.post(
  '/admin/users',
  wrap(async (req, res) => {
    const { FirstName, LastName, Login, Password, Email, Role = 'student' } = req.body || {};
    if (!FirstName || !LastName || !Login || !Password)
      return res.status(400).json({ error: 'FirstName, LastName, Login, and Password are required' });
    if (!ROLES.includes(Role)) return res.status(400).json({ error: 'Role must be student, leader, or admin' });
    if (String(Password).length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });

    const email = cleanEmail(Email);
    if (await User.findOne({ Login })) return res.status(409).json({ error: 'Login already exists' });
    if (email && (await User.findOne({ Email: email }))) return res.status(409).json({ error: 'Email already in use' });

    const user = await User.create({
      FirstName,
      LastName,
      Login,
      Email: email || undefined,
      Role,
      Password: await bcrypt.hash(Password, 10),
      Verified: true,
    });
    res.status(201).json({ message: 'User created', user: publicUser(user) });
  })
);

// PUT /api/admin/users/:id  { FirstName?, LastName?, Login?, Email?, Role?, Verified?, Password? }
router.put(
  '/admin/users/:id',
  wrap(async (req, res) => {
    const user = await loadUser(req.params.id, res);
    if (!user) return;
    const b = req.body || {};

    if (b.Role !== undefined) {
      if (!ROLES.includes(b.Role)) return res.status(400).json({ error: 'Role must be student, leader, or admin' });
      if (roleOf(user) === 'admin' && b.Role !== 'admin' && (await adminCount()) <= 1)
        return res.status(400).json({ error: 'There must always be at least one admin' });
      user.Role = b.Role;
    }
    for (const k of ['FirstName', 'LastName', 'Login']) {
      if (b[k] !== undefined) {
        if (!String(b[k]).trim()) return res.status(400).json({ error: `${k} can't be empty` });
        user[k] = String(b[k]).trim();
      }
    }
    if (b.Email !== undefined) {
      const email = cleanEmail(b.Email);
      if (email && (await User.findOne({ Email: email, _id: { $ne: user._id } })))
        return res.status(409).json({ error: 'Email already in use' });
      user.Email = email || undefined;
    }
    if (b.Login !== undefined && (await User.findOne({ Login: user.Login, _id: { $ne: user._id } })))
      return res.status(409).json({ error: 'Login already exists' });
    if (b.Verified !== undefined) {
      user.Verified = !!b.Verified;
      if (user.Verified) {
        user.VerifyToken = undefined;
        user.VerifyExpires = undefined;
      }
    }
    if (b.Password) {
      if (String(b.Password).length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });
      user.Password = await bcrypt.hash(b.Password, 10);
    }
    await user.save();
    res.json({ message: 'User updated', user: publicUser(user) });
  })
);

// PUT /api/admin/users/:id/role  { Role }   (shortcut used by the grant / revoke buttons)
router.put(
  '/admin/users/:id/role',
  wrap(async (req, res) => {
    const { Role } = req.body || {};
    if (!ROLES.includes(Role)) return res.status(400).json({ error: 'Role must be student, leader, or admin' });
    const user = await loadUser(req.params.id, res);
    if (!user) return;
    if (roleOf(user) === 'admin' && Role !== 'admin' && (await adminCount()) <= 1)
      return res.status(400).json({ error: 'There must always be at least one admin' });
    user.Role = Role;
    await user.save();
    res.json({ message: `${user.FirstName} is now a ${Role}`, user: publicUser(user) });
  })
);

// DELETE /api/admin/users/:id  (also removes their memberships, RSVPs and comments)
router.delete(
  '/admin/users/:id',
  wrap(async (req, res) => {
    if (String(req.params.id) === String(req.user._id))
      return res.status(400).json({ error: "You can't delete your own account" });
    const user = await loadUser(req.params.id, res);
    if (!user) return;
    if (roleOf(user) === 'admin' && (await adminCount()) <= 1)
      return res.status(400).json({ error: 'There must always be at least one admin' });

    const { Club, RSVP, Comment } = mongoose.models;
    if (Club) await Club.updateMany({ 'Members.UserId': user._id }, { $pull: { Members: { UserId: user._id } } });
    if (RSVP) await RSVP.deleteMany({ UserId: user._id });
    if (Comment) await Comment.deleteMany({ UserId: user._id });
    await user.deleteOne();
    res.json({ message: 'User deleted' });
  })
);

// GET /api/admin/clubs  (every club with its officers)
router.get(
  '/admin/clubs',
  wrap(async (req, res) => {
    const { Club, Event } = mongoose.models;
    const clubs = await Club.find().sort({ Name: 1 }).lean();
    const officerIds = clubs.flatMap((c) => c.Members.filter((m) => m.Role === 'officer').map((m) => m.UserId));
    const users = await User.find({ _id: { $in: officerIds } }, 'FirstName LastName').lean();
    const names = new Map(users.map((u) => [String(u._id), `${u.FirstName} ${u.LastName}`]));
    const eventCounts = new Map();
    if (Event) {
      const rows = await Event.aggregate([{ $group: { _id: '$ClubId', n: { $sum: 1 } } }]);
      rows.forEach((r) => eventCounts.set(String(r._id), r.n));
    }
    res.json(
      clubs.map((c) => ({
        _id: c._id,
        Name: c.Name,
        Category: c.Category,
        Emoji: c.Emoji,
        Theme: c.Theme,
        MemberCount: c.Members.length,
        EventCount: eventCounts.get(String(c._id)) || 0,
        Officers: c.Members.filter((m) => m.Role === 'officer').map((m) => names.get(String(m.UserId)) || 'Unknown'),
      }))
    );
  })
);

// DELETE /api/admin/clubs/:id  (removes the club with its events, RSVPs and comments)
router.delete(
  '/admin/clubs/:id',
  wrap(async (req, res) => {
    const { Club, Event, RSVP, Comment } = mongoose.models;
    const club = mongoose.Types.ObjectId.isValid(req.params.id) ? await Club.findById(req.params.id) : null;
    if (!club) return res.status(404).json({ error: 'Club not found' });
    const ids = (await Event.find({ ClubId: club._id }, '_id').lean()).map((e) => e._id);
    await RSVP.deleteMany({ EventId: { $in: ids } });
    await Comment.deleteMany({ EventId: { $in: ids } });
    await Event.deleteMany({ ClubId: club._id });
    await club.deleteOne();
    res.json({ message: 'Club deleted' });
  })
);

module.exports = router;
