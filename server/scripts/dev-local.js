// Run the API on your own computer with a throwaway practice database. No MONGO_URI,
// no internet database, nothing touches the live site. Everything is wiped when you stop it.
//
//   cd server && npm run dev:local        then, in a second terminal:   cd frontend && npm run dev
//   open http://localhost:5173
//
// It creates three practice accounts (all already email-verified), loads the sample
// UCF clubs and events, and prints the logins when it starts.
process.env.JWT_SECRET = process.env.JWT_SECRET || 'local-practice-only';
process.env.APP_URL = 'http://localhost:5173'; // links in printed emails open the local site
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const User = require('../models/User');
const { seed } = require('./seed-ucf');

// Practice-only accounts. They exist only in the in-memory database below.
const PRACTICE_PASSWORD = 'practice123';
const ACCOUNTS = [
  { Login: 'admin', FirstName: 'Boss', LastName: 'Man', Role: 'admin' },
  { Login: 'leader1', FirstName: 'Lena', LastName: 'Leader', Role: 'leader' },
  { Login: 'student1', FirstName: 'Sam', LastName: 'Student', Role: 'student' },
];

(async () => {
  console.log('Starting the practice database (the very first run downloads MongoDB, a few minutes)...');
  const mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri(), { runtimeAdapters: { os: require('os') } });

  const hash = await bcrypt.hash(PRACTICE_PASSWORD, 10);
  for (const a of ACCOUNTS) {
    await User.create({ ...a, Password: hash, Email: `${a.Login}@example.com`, Verified: true });
  }
  await seed('leader1');

  // Emails (verification, password reset) are printed here instead of being sent.
  const realFetch = global.fetch;
  global.fetch = async (url, opts) => {
    if (!String(url).includes('api.resend.com')) return realFetch(url, opts);
    const mail = JSON.parse(opts.body);
    console.log(`\n[email to ${mail.to}] ${mail.subject}\n${String(mail.html || mail.text || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()}\n`);
    return { ok: true, status: 200, json: async () => ({}), text: async () => '' };
  };

  const PORT = Number(process.env.PORT) || 5000;
  require('../app').listen(PORT, () => {
    console.log(`\nPractice API running on http://localhost:${PORT}`);
    console.log('Now start the website:  cd frontend && npm run dev   then open http://localhost:5173\n');
    console.log(`Practice logins (password for all three: ${PRACTICE_PASSWORD})`);
    for (const a of ACCOUNTS) console.log(`  ${a.Login.padEnd(9)} ${a.Role}`);
    console.log('\nPress Ctrl+C to stop. The practice data is wiped when you do.');
  });

  const stop = async () => { await mongoose.disconnect(); await mongo.stop(); process.exit(0); };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
})().catch((err) => { console.error(err); process.exit(1); });
