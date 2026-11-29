// Fills the database with real UCF student organizations and sample events
// (general body meetings, socials, workshops, games) so the demo has something to show.
//
//   cd server && node scripts/seed-ucf.js                      add the sample data
//   cd server && node scripts/seed-ucf.js --officer leader1    also make "leader1" an officer of every club
//   cd server && node scripts/seed-ucf.js --reset              remove the sample data again
//
// The organizations are real UCF clubs. The events, times and descriptions are made up
// for the demo. Running it twice is safe: clubs and events that already exist are skipped.
// Sample people get logins starting with "demo_" and a random password nobody knows,
// so they can't be logged in to. An admin can still edit them from the Admin page.
require('dns').setServers(['8.8.8.8', '8.8.4.4']);
require('dotenv').config({ quiet: true });
const crypto = require('crypto');
const bcrypt = require('bcrypt');
const mongoose = require('mongoose');
const User = require('../models/User');
require('../routes/clubs'); // registers the Club model
require('../routes/events'); // registers the Event, RSVP and Comment models

const { Club, Event, RSVP, Comment } = mongoose.models;

// ---------- Sample data ----------

const OFFICERS = [
  ['Maya', 'Torres'], ['Jordan', 'Nguyen'], ['Aaliyah', 'Brooks'], ['Diego', 'Ramirez'],
  ['Priya', 'Patel'], ['Marcus', 'Reid'], ['Sofia', 'Delgado'], ['Ethan', 'Kim'],
  ['Hannah', 'Lopez'], ['Caleb', 'Washington'], ['Isabella', 'Cruz'], ['Noah', 'Bennett'],
  ['Olivia', 'Santos'],
];
const STUDENTS = [
  ['Ava', 'Mitchell'], ['Liam', 'Herrera'], ['Zoe', 'Chen'], ['Mateo', 'Alvarez'],
  ['Chloe', 'Johnson'], ['Elijah', 'Ortiz'], ['Grace', 'Park'], ['Lucas', 'Rivera'],
  ['Mia', 'Thompson'], ['Daniel', 'Flores'], ['Layla', 'Morgan'], ['Gabriel', 'Diaz'],
];

// day = days from today (negative = already happened), at = local Orlando time "HH:MM", hours = length
const CLUBS = [
  {
    Name: 'Knight Hacks', Category: 'Tech', Emoji: '💻', Theme: 'confetti',
    Description: 'UCF’s hackathon and software development club. We run weekly workshops and hack nights, and host Knight Hacks, the largest hackathon at UCF.',
    events: [
      { Title: 'General Body Meeting: Intro to Git & GitHub', day: 2, at: '19:00', hours: 1.5, Location: 'Harris Engineering Center (HEC) 101', Emoji: '📚', Description: 'Bring a laptop. We’ll set up Git, make your first repo, and open a pull request together. No experience needed.' },
      { Title: 'Hack Night', day: 6, at: '18:00', hours: 3, Location: 'Engineering II, Room 102', Emoji: '🍕', Description: 'Work on side projects, get help from officers, and eat free pizza.' },
      { Title: 'Resume Review with Industry Mentors', day: 13, at: '18:30', hours: 1.5, Location: 'Student Union, Key West Ballroom', Emoji: '☕', Description: 'Get your tech resume reviewed by engineers before internship season.' },
      { Title: 'Smash Bros Social', day: -5, at: '19:00', hours: 2, Location: 'Student Union, Room 218', Emoji: '🎮', Description: 'End-of-month social. Controllers provided.' },
    ],
  },
  {
    Name: 'Hack@UCF', Category: 'Tech', Emoji: '🤖', Theme: 'midnight',
    Description: 'UCF’s cybersecurity club (Collegiate Cyber Defense Club). Weekly meetings on offensive and defensive security, capture-the-flag practice, and competition teams.',
    events: [
      { Title: 'General Body Meeting: Intro to CTFs', day: 3, at: '19:30', hours: 1.5, Location: 'Classroom Building 1 (CB1) 120', Emoji: '📚', Description: 'What a capture-the-flag competition is and how to solve your first web and crypto challenges.' },
      { Title: 'Cyber Defense Practice', day: 10, at: '18:00', hours: 2, Location: 'Engineering I, Room 286', Emoji: '🎮', Description: 'Practice round for the CCDC team. Defend a live network against the red team.' },
      { Title: 'Hack@UCF Game Night', day: 17, at: '20:00', hours: 2, Location: 'Student Union, Room 316', Emoji: '🪩', Description: 'Board games, snacks, and meeting other members outside of meetings.' },
    ],
  },
  {
    Name: 'SHPE UCF', Category: 'Academic', Emoji: '⭐', Theme: 'citrus',
    Description: 'Society of Hispanic Professional Engineers at UCF. Professional development, mentorship, and familia for Hispanic students in STEM.',
    events: [
      { Title: 'General Body Meeting: Internship Panel', day: 4, at: '18:00', hours: 1.5, Location: 'Engineering II, Room 102', Emoji: '☕', Description: 'Members who interned at Lockheed Martin, Siemens Energy and Disney share how they got the offer.' },
      { Title: 'LinkedIn Headshots', day: 9, at: '12:00', hours: 3, Location: 'Student Union, 1st Floor Atrium', Emoji: '📸', Description: 'Free professional headshots. Dress business casual.' },
      { Title: 'Familia Social at Lake Claire', day: 15, at: '16:00', hours: 3, Location: 'Lake Claire Recreation Area', Emoji: '🌮', Description: 'Food, music and volleyball. Bring a friend.' },
    ],
  },
  {
    Name: 'Society of Women Engineers', Category: 'Academic', Emoji: '⭐', Theme: 'bubblegum',
    Description: 'SWE at UCF supports women in engineering and computer science through outreach, mentorship and professional events.',
    events: [
      { Title: 'General Body Meeting: Career Fair Prep', day: 5, at: '18:30', hours: 1, Location: 'Harris Engineering Center (HEC) 125', Emoji: '📚', Description: 'Elevator pitches, what to bring, and which companies are coming.' },
      { Title: 'Big/Little Mentorship Mixer', day: 12, at: '19:00', hours: 2, Location: 'Student Union, Garden Key', Emoji: '☕', Description: 'Meet your mentor or mentee. Coffee and dessert provided.' },
    ],
  },
  {
    Name: 'Pre-Medical AMSA', Category: 'Academic', Emoji: '🌱', Theme: 'lagoon',
    Description: 'The pre-medical chapter of the American Medical Student Association at UCF. MCAT prep, application guidance, shadowing and service for future physicians.',
    events: [
      { Title: 'General Body Meeting: MCAT Study Strategies', day: 2, at: '18:00', hours: 1, Location: 'Health Sciences I (HS1) 101', Emoji: '📚', Description: 'Second-year medical students share study schedules and resources that worked.' },
      { Title: 'Physician Panel', day: 11, at: '18:30', hours: 1.5, Location: 'Burnett School of Biomedical Sciences, Room 101', Emoji: '☕', Description: 'Ask local physicians about specialties, residency and work-life balance.' },
      { Title: 'Clean the World Volunteer Shift', day: 18, at: '09:00', hours: 3, Location: 'Clean the World, Orlando (carpool from the Student Union)', Emoji: '🌱', Description: 'Sort and recycle hotel soap for communities in need. Counts toward service hours.' },
    ],
  },
  {
    Name: 'Filipino Student Association', Category: 'Cultural', Emoji: '🌍', Theme: 'citrus',
    Description: 'FSA shares Filipino culture with the UCF campus and Central Florida through dance, food, service and community.',
    events: [
      { Title: 'General Body Meeting: Kultura Night', day: 3, at: '19:00', hours: 1.5, Location: 'Student Union, Pegasus Ballroom', Emoji: '🎶', Description: 'Games, Filipino snacks and a preview of this year’s dance showcase.' },
      { Title: 'Showcase Dance Practice', day: 7, at: '20:00', hours: 2, Location: 'Recreation and Wellness Center (RWC), Studio B', Emoji: '🪩', Description: 'Open practice for the spring dance showcase. All levels welcome.' },
      { Title: 'Lake Claire BBQ', day: 20, at: '13:00', hours: 4, Location: 'Lake Claire Recreation Area', Emoji: '🌮', Description: 'Our yearly cookout. Food is free for members.' },
    ],
  },
  {
    Name: 'Knight-Thon', Category: 'Service', Emoji: '🤝', Theme: 'confetti',
    Description: 'UCF’s largest student-run philanthropy. We raise money year-round for Orlando Health Arnold Palmer Hospital for Children, ending in a dance marathon.',
    events: [
      { Title: 'Morale Captain Info Session', day: 4, at: '19:00', hours: 1, Location: 'Student Union, Room 221', Emoji: '🎉', Description: 'Find out how to lead a team of dancers at this year’s marathon.' },
      { Title: 'Fundraising Kickoff Social', day: 8, at: '18:00', hours: 2, Location: 'Memory Mall', Emoji: '🎉', Description: 'Set up your fundraising page, meet your team, and win prizes.' },
      { Title: 'Canning Weekend Sign-Ups', day: 14, at: '11:00', hours: 3, Location: 'Student Union, 1st Floor Atrium', Emoji: '📚', Description: 'Pick a shift for canning weekend around Orlando.' },
    ],
  },
  {
    Name: 'Volunteer UCF', Category: 'Service', Emoji: '🤝', Theme: 'moss',
    Description: 'Connects UCF students with service opportunities in the Orlando community, from food insecurity to the environment.',
    events: [
      { Title: 'General Body Meeting: Service Fair', day: 1, at: '17:30', hours: 1, Location: 'Student Union, Key West Ballroom', Emoji: '🤝', Description: 'Meet our community partners and sign up for service trips.' },
      { Title: 'Knights Pantry Volunteer Shift', day: 6, at: '10:00', hours: 2, Location: 'Knights Pantry, Ferrell Commons', Emoji: '🌱', Description: 'Stock shelves and help students shop at UCF’s on-campus food pantry.' },
      { Title: 'Lake Claire Cleanup', day: -3, at: '09:00', hours: 2, Location: 'Lake Claire Recreation Area', Emoji: '🏕️', Description: 'Gloves and bags provided.' },
    ],
  },
  {
    Name: 'Campus Activities Board', Category: 'Other', Emoji: '🎭', Theme: 'bubblegum',
    Description: 'CAB plans concerts, comedy shows, movie nights and other free entertainment for UCF students.',
    events: [
      { Title: 'Movie Night on Memory Mall', day: 2, at: '20:00', hours: 2.5, Location: 'Memory Mall', Emoji: '🎬', Description: 'Free popcorn and a new release on the big screen. Bring a blanket.' },
      { Title: 'Comedy Knight', day: 9, at: '20:00', hours: 2, Location: 'Student Union, Pegasus Ballroom', Emoji: '🎉', Description: 'Stand-up from a touring comedian, with student openers.' },
      { Title: 'Trivia Night', day: 16, at: '19:00', hours: 2, Location: 'Student Union, Room 218', Emoji: '🍕', Description: 'Teams of up to five. Winners get Knights gear.' },
    ],
  },
  {
    Name: 'UCF Men’s Club Rugby', Category: 'Sports', Emoji: '⚽', Theme: 'midnight',
    Description: 'UCF’s men’s rugby club, established in 1988. We compete in USA Rugby college play. No experience needed to try out.',
    events: [
      { Title: 'Open Practice for New Players', day: 1, at: '17:00', hours: 2, Location: 'RWC Park, Field 3', Emoji: '🏀', Description: 'Learn the basics with the team. Wear cleats if you have them.' },
      { Title: 'Home Match vs. USF', day: 10, at: '13:00', hours: 2, Location: 'RWC Park, Field 1', Emoji: '🏀', Description: 'Come cheer on the Knights!' },
      { Title: 'Team Dinner Social', day: -6, at: '19:00', hours: 2, Location: 'Knightro’s, Student Union', Emoji: '🌮', Description: 'Post-season dinner for players and families.' },
    ],
  },
  {
    Name: 'UCF Rock Climbing', Category: 'Sports', Emoji: '🧗', Theme: 'moss',
    Description: 'Climbers of every level. We train together at the RWC wall and compete in the USA Climbing Collegiate Series.',
    events: [
      { Title: 'Beginner Belay Clinic', day: 3, at: '18:00', hours: 1.5, Location: 'Recreation and Wellness Center (RWC), Climbing Wall', Emoji: '🏕️', Description: 'Get belay certified with our officers. Shoes and harnesses provided.' },
      { Title: 'Bouldering Social', day: 12, at: '19:00', hours: 2, Location: 'Recreation and Wellness Center (RWC), Climbing Wall', Emoji: '🎶', Description: 'Set problems, swap beta and hang out.' },
    ],
  },
  {
    Name: 'UCF Ultimate', Category: 'Sports', Emoji: '⚽', Theme: 'lagoon',
    Description: 'UCF’s men’s and women’s ultimate teams. Pickup is open to everyone; travel teams compete in USA Ultimate college play.',
    events: [
      { Title: 'Pickup Ultimate', day: 2, at: '17:30', hours: 2, Location: 'Memory Mall', Emoji: '🏀', Description: 'All skill levels. We’ll teach you the rules.' },
      { Title: 'Hat Tournament', day: 19, at: '10:00', hours: 5, Location: 'RWC Park, Fields 5–6', Emoji: '🎉', Description: 'Random teams, food trucks and an end-of-day final.' },
    ],
  },
  {
    Name: 'Transfer Knights', Category: 'Other', Emoji: '⭐', Theme: 'confetti',
    Description: 'A community for students who transferred to UCF, including DirectConnect students. Meet people and learn your way around campus.',
    events: [
      { Title: 'General Body Meeting: Welcome Transfers', day: 1, at: '18:00', hours: 1, Location: 'Student Union, Room 316', Emoji: '🎉', Description: 'Meet the officers and other new Knights. Free food.' },
      { Title: 'Downtown Orlando Social', day: 13, at: '18:30', hours: 3, Location: 'Meet at the Student Union bus stop', Emoji: '🌮', Description: 'Dinner and a walk around Lake Eola.' },
    ],
  },
];

const COMMENTS = [
  'Is this open to non-members?',
  'Can’t wait!',
  'Will there be food?',
  'See everyone there 🙌',
  'Is there parking nearby?',
];

// ---------- Helpers ----------

// Orlando local time -> Date, handling EST/EDT whatever time zone the server is in.
function orlando(dayOffset, hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  const now = new Date();
  const base = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + dayOffset, h, m));
  const name = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', timeZoneName: 'shortOffset' })
    .formatToParts(base).find((p) => p.type === 'timeZoneName').value; // e.g. "GMT-5"
  const offsetHours = Number(name.replace('GMT', '')) || 0;
  return new Date(base.getTime() - offsetHours * 3600 * 1000);
}

const code = () => crypto.randomBytes(4).toString('hex').slice(0, 6);
const pick = (arr, n, seed) => arr.filter((_, i) => (i * 7 + seed) % arr.length < n);
const slug = (first, last) => `demo_${first}${last}`.toLowerCase();

async function upsertPerson([first, last], role) {
  const Login = slug(first, last);
  const existing = await User.findOne({ Login });
  if (existing) return existing;
  return User.create({
    FirstName: first,
    LastName: last,
    Login,
    Email: `${Login}@example.com`,
    Password: await bcrypt.hash(crypto.randomBytes(24).toString('hex'), 10),
    Role: role,
    Verified: true,
  });
}

async function newEventCode() {
  for (;;) {
    const c = code();
    if (!(await Event.exists({ Code: c }))) return c;
  }
}

// ---------- Commands ----------

async function reset() {
  const clubs = await Club.find({ Name: { $in: CLUBS.map((c) => c.Name) } }, '_id');
  const clubIds = clubs.map((c) => c._id);
  const eventIds = (await Event.find({ ClubId: { $in: clubIds } }, '_id')).map((e) => e._id);
  const demoUsers = (await User.find({ Login: /^demo_/ }, '_id')).map((u) => u._id);
  await RSVP.deleteMany({ $or: [{ EventId: { $in: eventIds } }, { UserId: { $in: demoUsers } }] });
  await Comment.deleteMany({ $or: [{ EventId: { $in: eventIds } }, { UserId: { $in: demoUsers } }] });
  await Event.deleteMany({ _id: { $in: eventIds } });
  await Club.deleteMany({ _id: { $in: clubIds } });
  await Club.updateMany({}, { $pull: { Members: { UserId: { $in: demoUsers } } } });
  await User.deleteMany({ _id: { $in: demoUsers } });
  console.log(`Removed ${clubIds.length} clubs, ${eventIds.length} events and ${demoUsers.length} sample people.`);
}

async function seed(officerLogin) {
  let extraOfficer = null;
  if (officerLogin) {
    extraOfficer = await User.findOne({ Login: officerLogin });
    if (!extraOfficer) throw new Error(`No user with login "${officerLogin}". Create it first (Admin page → Add User).`);
  }

  const officers = [];
  for (const p of OFFICERS) officers.push(await upsertPerson(p, 'leader'));
  const students = [];
  for (const p of STUDENTS) students.push(await upsertPerson(p, 'student'));

  let newClubs = 0;
  let newEvents = 0;
  for (const [i, def] of CLUBS.entries()) {
    const officer = officers[i % officers.length];
    let club = await Club.findOne({ Name: def.Name });
    if (!club) {
      const members = pick(students, 6, i);
      club = await Club.create({
        Name: def.Name,
        Description: def.Description,
        Category: def.Category,
        Emoji: def.Emoji,
        Theme: def.Theme,
        CreatedBy: officer._id,
        Members: [
          { UserId: officer._id, Role: 'officer' },
          ...members.map((s) => ({ UserId: s._id, Role: 'member' })),
        ],
      });
      newClubs++;
    }
    if (extraOfficer) {
      const m = club.Members.find((x) => String(x.UserId) === String(extraOfficer._id));
      if (m) m.Role = 'officer';
      else club.Members.push({ UserId: extraOfficer._id, Role: 'officer' });
      await club.save();
    }

    const memberIds = club.Members.filter((m) => m.Role === 'member').map((m) => m.UserId);
    for (const [j, e] of def.events.entries()) {
      if (await Event.exists({ ClubId: club._id, Title: e.Title })) continue;
      const Start = orlando(e.day, e.at);
      const ev = await Event.create({
        Code: await newEventCode(),
        ClubId: club._id,
        CreatedBy: officer._id,
        Title: e.Title,
        Emoji: e.Emoji,
        Theme: def.Theme,
        Start,
        End: new Date(Start.getTime() + e.hours * 3600 * 1000),
        Location: e.Location,
        Description: e.Description,
      });
      newEvents++;
      // A few RSVPs and a comment so the guest list and comments aren't empty
      const statuses = ['going', 'going', 'maybe', 'going', 'no'];
      for (const [k, uid] of memberIds.slice(0, 4 + (j % 2)).entries()) {
        await RSVP.create({ EventId: ev._id, UserId: uid, Status: statuses[k % statuses.length], PlusOnes: k === 0 ? 1 : 0 });
      }
      if (memberIds.length) {
        await Comment.create({ EventId: ev._id, UserId: memberIds[(i + j) % memberIds.length], Text: COMMENTS[(i + j) % COMMENTS.length] });
      }
    }
  }
  console.log(`Added ${newClubs} clubs and ${newEvents} events (${CLUBS.length} clubs in the sample set).`);
  if (extraOfficer) console.log(`${extraOfficer.FirstName} ${extraOfficer.LastName} (${extraOfficer.Login}) is an officer of every sample club.`);
}

async function main() {
  const args = process.argv.slice(2);
  const i = args.indexOf('--officer');
  await mongoose.connect(process.env.MONGO_URI);
  try {
    if (args.includes('--reset')) await reset();
    else await seed(i >= 0 ? args[i + 1] : null);
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  main().catch((err) => { console.error(err.message); process.exit(1); });
}

module.exports = { seed, reset, CLUBS };
