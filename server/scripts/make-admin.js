// Promote an existing account to admin (run once to create the first admin):
//   cd server && node scripts/make-admin.js <login>
// Pass --role leader or --role student to set a different role.
require('dns').setServers(['8.8.8.8', '8.8.4.4']);
require('dotenv').config({ quiet: true });
const mongoose = require('mongoose');
const User = require('../models/User');

const args = process.argv.slice(2);
const login = args.find((a) => !a.startsWith('--'));
const roleIdx = args.indexOf('--role');
const role = roleIdx >= 0 ? args[roleIdx + 1] : 'admin';

if (!login || !['student', 'leader', 'admin'].includes(role)) {
  console.error('Usage: node scripts/make-admin.js <login> [--role admin|leader|student]');
  process.exit(1);
}

mongoose.connect(process.env.MONGO_URI).then(async () => {
  const user = await User.findOneAndUpdate({ Login: login }, { Role: role, Verified: true }, { new: true });
  if (!user) console.error(`No user with login "${login}". Register on the site first.`);
  else console.log(`${user.FirstName} ${user.LastName} (${user.Login}) is now ${role}.`);
  await mongoose.disconnect();
  process.exit(user ? 0 : 1);
});
