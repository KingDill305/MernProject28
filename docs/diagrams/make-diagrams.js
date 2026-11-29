// Draws the presentation diagrams as SVG (and PNG for PowerPoint) from plain data below.
//
//   node docs/diagrams/make-diagrams.js          writes the .svg files
//   node docs/diagrams/make-diagrams.js --png    also writes 2x .png files (uses your installed Chrome)
//
// Edit the data (e.g. GANTT tasks and dates) and run it again to redraw.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const OUT = __dirname;
const C = {
  ink: '#1B1530', sub: '#5E5873', line: '#6B6484', soft: '#F3F0FF', border: '#C9C2E8',
  accent: '#5B2EFF', teal: '#00727D', pink: '#C2255C', gold: '#B7791F', white: '#FFFFFF',
};
const FONT = "'Segoe UI', Arial, sans-serif";

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const t = (x, y, s, a = {}) => {
  const attrs = Object.entries({ 'font-size': 15, fill: C.ink, ...a })
    .map(([k, v]) => `${k}="${v}"`).join(' ');
  return `<text x="${x}" y="${y}" ${attrs}>${esc(s)}</text>`;
};
const poly = (pts, a = '') => `<path d="M${pts.map((p) => p.join(' ')).join(' L')}" fill="none" ${a}/>`;

function doc(w, h, title, subtitle, body, defs = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="${FONT}">
<defs>${defs}</defs>
<rect width="${w}" height="${h}" fill="${C.white}"/>
${t(50, 54, title, { 'font-size': 32, 'font-weight': 700 })}
${t(50, 84, subtitle, { 'font-size': 17, fill: C.sub })}
${body}
</svg>`;
}

// ====================================================================================
// 1. ERD
// ====================================================================================
function erd() {
  const HEAD = 36, ROW = 22;
  const defs = `
    <marker id="many" viewBox="0 0 22 22" refX="22" refY="11" markerWidth="22" markerHeight="22" markerUnits="userSpaceOnUse" orient="auto-start-reverse">
      <path d="M22 3 L6 11 L22 19 M6 11 H22" fill="none" stroke="${C.line}" stroke-width="2"/></marker>
    <marker id="one" viewBox="0 0 22 22" refX="22" refY="11" markerWidth="22" markerHeight="22" markerUnits="userSpaceOnUse" orient="auto-start-reverse">
      <path d="M12 3 V19 M17 3 V19" fill="none" stroke="${C.line}" stroke-width="2"/></marker>`;

  const rowsSvg = (x, y, w, rows) => rows.map(([tag, name, type], i) => {
    const by = y + i * ROW + 16;
    return (tag ? t(x + 12, by, tag, { 'font-size': 11, 'font-weight': 700, fill: C.accent }) : '')
      + t(x + 44, by, name, { 'font-size': 14.5 })
      + t(x + w - 12, by, type, { 'font-size': 13, fill: C.sub, 'text-anchor': 'end' });
  }).join('');

  const entity = (x, y, w, name, rows, extra = null) => {
    let h = HEAD + rows.length * ROW + 10;
    let inner = '';
    if (extra) {
      const sy = y + h - 2, sh = 30 + extra.rows.length * ROW + 8;
      inner = `<rect x="${x + 14}" y="${sy}" width="${w - 28}" height="${sh}" rx="8" fill="${C.soft}" stroke="${C.border}"/>`
        + t(x + 26, sy + 21, extra.name, { 'font-size': 13.5, 'font-weight': 700, fill: C.accent })
        + rowsSvg(x + 14, sy + 30, w - 28, extra.rows);
      h += sh + 12;
    }
    const svg = `<g><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${C.white}" stroke="${C.border}" stroke-width="1.5"/>
      <path d="M${x} ${y + HEAD} V${y + 10} Q${x} ${y} ${x + 10} ${y} H${x + w - 10} Q${x + w} ${y} ${x + w} ${y + 10} V${y + HEAD} Z" fill="${C.accent}"/>
      ${t(x + 14, y + 24, name, { 'font-size': 17, 'font-weight': 700, fill: C.white })}
      ${rowsSvg(x, y + HEAD, w, rows)}${inner}</g>`;
    return { svg, h };
  };

  const users = entity(60, 250, 360, 'users', [
    ['PK', '_id', 'ObjectId'], ['', 'FirstName', 'String'], ['', 'LastName', 'String'],
    ['UQ', 'Login', 'String'], ['', 'Password', 'bcrypt hash'], ['', 'Email', 'String'],
    ['', 'Role', 'student | leader | admin'], ['', 'Verified', 'Boolean'], ['', 'VerifyToken', 'String'],
    ['', 'VerifyExpires', 'Date'], ['', 'ResetToken', 'String'], ['', 'ResetExpires', 'Date'],
  ]);
  const clubs = entity(620, 110, 360, 'clubs', [
    ['PK', '_id', 'ObjectId'], ['', 'Name', 'String'], ['', 'Description', 'String'],
    ['', 'Category', 'String'], ['', 'Emoji', 'String'], ['', 'Theme', 'String'],
    ['FK', 'CreatedBy', '→ users'], ['', 'createdAt', 'Date'],
  ], { name: 'Members[ ]  (stored inside the club)', rows: [['FK', 'UserId', '→ users'], ['', 'Role', 'officer | member'], ['', 'JoinedAt', 'Date']] });
  const events = entity(1180, 110, 360, 'events', [
    ['PK', '_id', 'ObjectId'], ['UQ', 'Code', 'String (link code)'], ['FK', 'ClubId', '→ clubs'],
    ['FK', 'CreatedBy', '→ users'], ['', 'Title', 'String'], ['', 'Start', 'Date'], ['', 'End', 'Date'],
    ['', 'Location', 'String'], ['', 'Description', 'String'], ['', 'Emoji', 'String'],
    ['', 'Theme', 'String'], ['', 'Cancelled', 'Boolean'],
  ]);
  const rsvps = entity(620, 620, 360, 'rsvps', [
    ['PK', '_id', 'ObjectId'], ['FK', 'EventId', '→ events'], ['FK', 'UserId', '→ users'],
    ['', 'Status', 'going | maybe | no'], ['', 'PlusOnes', 'Number (0–5)'],
  ]);
  const comments = entity(1180, 620, 360, 'comments', [
    ['PK', '_id', 'ObjectId'], ['FK', 'EventId', '→ events'], ['FK', 'UserId', '→ users'],
    ['', 'Text', 'String'], ['', 'createdAt', 'Date'],
  ]);
  const cards = entity(60, 660, 360, 'cards  (class example)', [
    ['PK', '_id', 'ObjectId'], ['', 'PlayerName', 'String'], ['', 'TeamName', 'String'],
    ['', 'CardValue', 'Number'], ['', 'Publisher', 'String'], ['FK', 'UserId', '→ users'],
  ]);

  const rowMid = (y, i) => y + HEAD + i * ROW + 11;
  const link = (pts, label, lx, ly, anchor = 'middle') =>
    poly(pts, `stroke="${C.line}" stroke-width="2" marker-start="url(#one)" marker-end="url(#many)"`)
    + t(lx, ly, label, { 'font-size': 13.5, fill: C.sub, 'font-style': 'italic', 'text-anchor': anchor });

  const membersY = 110 + HEAD + 8 * ROW + 10 - 2 + 30 + 11; // first row inside Members[]
  const body = [
    users.svg, clubs.svg, events.svg, rsvps.svg, comments.svg, cards.svg,
    link([[420, rowMid(110, 6)], [620, rowMid(110, 6)]], 'creates', 520, rowMid(110, 6) - 8),
    link([[420, membersY], [634, membersY]], 'member of', 527, membersY - 8),
    link([[980, rowMid(110, 2)], [1180, rowMid(110, 2)]], 'hosts', 1080, rowMid(110, 2) - 8),
    link([[1210, 416], [1210, 520], [1080, 520], [1080, rowMid(620, 1)], [980, rowMid(620, 1)]], 'receives', 1145, 510),
    link([[1360, 416], [1360, 620]], 'has', 1372, 524, 'start'),
    link([[420, 500], [540, 500], [540, rowMid(620, 2)], [620, rowMid(620, 2)]], 'responds', 480, 490),
    link([[420, 540], [520, 540], [520, 880], [1300, 880], [1300, 776]], 'writes', 910, 870),
    link([[240, 560], [240, 660]], 'owns', 252, 616, 'start'),
    t(620, 820, 'One RSVP per person per event (unique EventId + UserId).', { 'font-size': 13.5, fill: C.sub }),
    // legend
    poly([[1080, 46], [1150, 46]], `stroke="${C.line}" stroke-width="2" marker-end="url(#one)"`),
    t(1160, 51, 'exactly one', { 'font-size': 14, fill: C.sub }),
    poly([[1290, 46], [1360, 46]], `stroke="${C.line}" stroke-width="2" marker-end="url(#many)"`),
    t(1370, 51, 'many', { 'font-size': 14, fill: C.sub }),
    t(1080, 80, 'PK primary key · FK reference · UQ unique', { 'font-size': 14, fill: C.sub }),
  ].join('\n');

  return doc(1600, 930, 'Entity-Relationship Diagram',
    'MongoDB Atlas collections (Mongoose schemas). Club members are stored inside each club document.', body, defs);
}

// ====================================================================================
// 2. Use case diagram
// ====================================================================================
function actor(cx, cy, label) {
  return `<g stroke="${C.ink}" stroke-width="2.5" fill="none">
    <circle cx="${cx}" cy="${cy - 46}" r="16" fill="${C.white}"/>
    <path d="M${cx} ${cy - 30} V${cy + 10} M${cx - 26} ${cy - 16} H${cx + 26} M${cx} ${cy + 10} L${cx - 20} ${cy + 44} M${cx} ${cy + 10} L${cx + 20} ${cy + 44}"/></g>`
    + t(cx, cy + 70, label, { 'font-size': 17, 'font-weight': 700, 'text-anchor': 'middle' });
}
function useCases() {
  const RX = 175, RY = 30;
  const ellipse = (cx, cy, label, fill = C.soft) =>
    `<ellipse cx="${cx}" cy="${cy}" rx="${RX}" ry="${RY}" fill="${fill}" stroke="${C.accent}" stroke-width="1.8"/>`
    + t(cx, cy + 5, label, { 'font-size': 15, 'text-anchor': 'middle' });
  const assoc = (a, b) => poly([a, b], `stroke="${C.line}" stroke-width="1.8"`);
  const defs = `
    <marker id="open" viewBox="0 0 14 14" refX="13" refY="7" markerWidth="14" markerHeight="14" markerUnits="userSpaceOnUse" orient="auto">
      <path d="M1 1 L13 7 L1 13" fill="none" stroke="${C.line}" stroke-width="1.8"/></marker>
    <marker id="gen" viewBox="0 0 20 20" refX="19" refY="10" markerWidth="20" markerHeight="20" markerUnits="userSpaceOnUse" orient="auto">
      <path d="M1 1 L19 10 L1 19 Z" fill="${C.white}" stroke="${C.ink}" stroke-width="2"/></marker>`;

  const SX = 500, sy = [200, 290, 380, 470, 560, 650, 740, 830];
  const student = ['Register and verify email', 'Reset forgotten password', 'Log in', 'Browse and search clubs',
    'Join or leave a club', 'View the event feed', 'RSVP: Going / Maybe / Can’t Go', 'Comment on an event'];
  const RXC = 1110;
  const leader = [[330, 'Start a club'], [410, 'Post, edit or cancel events'], [490, 'Make a member an officer']];
  const admin = [[620, 'View site stats'], [700, 'Add, edit or delete users'], [780, 'Grant or revoke club leader'], [860, 'Delete any club']];

  const parts = [
    `<rect x="300" y="110" width="1000" height="830" rx="14" fill="none" stroke="${C.ink}" stroke-width="2"/>`,
    t(322, 142, 'Quad (web and mobile app)', { 'font-size': 18, 'font-weight': 700 }),
    ...student.map((s, i) => ellipse(SX, sy[i], s)),
    ellipse(RXC, 190, 'Send email (verification / reset)', '#EEF7F8'),
    ...leader.map(([y, s]) => ellipse(RXC, y, s)),
    ...admin.map(([y, s]) => ellipse(RXC, y, s)),
    actor(140, 515, 'Student'),
    ...sy.map((y) => assoc([172, 500], [SX - RX, y])),
    actor(1460, 410, 'Club Leader'),
    ...leader.map(([y]) => assoc([1428, 395], [RXC + RX, y])),
    actor(1460, 750, 'Admin'),
    ...admin.map(([y]) => assoc([1428, 735], [RXC + RX, y])),
    `<rect x="1385" y="160" width="190" height="62" rx="8" fill="#EEF7F8" stroke="${C.teal}" stroke-width="2"/>`,
    t(1480, 186, '«system»', { 'font-size': 13, fill: C.teal, 'text-anchor': 'middle' }),
    t(1480, 208, 'Email service (Resend)', { 'font-size': 15, 'font-weight': 700, 'text-anchor': 'middle' }),
    assoc([1385, 190], [RXC + RX, 190]),
    // includes
    poly([[SX + RX, 200], [RXC - RX, 192]], `stroke="${C.line}" stroke-width="1.8" stroke-dasharray="7 5" marker-end="url(#open)"`),
    t(805, 186, '«include»', { 'font-size': 14, fill: C.sub, 'text-anchor': 'middle' }),
    poly([[SX + RX - 6, 282], [RXC - RX + 30, 212]], `stroke="${C.line}" stroke-width="1.8" stroke-dasharray="7 5" marker-end="url(#open)"`),
    t(860, 282, '«include»', { 'font-size': 14, fill: C.sub, 'text-anchor': 'middle' }),
    // Admin is a Club Leader
    poly([[1460, 678], [1460, 486]], `stroke="${C.ink}" stroke-width="2" marker-end="url(#gen)"`),
    t(1472, 590, 'is a', { 'font-size': 14, fill: C.sub }),
    // note
    `<path d="M693 600 H911 L931 620 V800 H693 Z" fill="#FFF8E6" stroke="${C.gold}" stroke-width="1.5"/>`,
    t(708, 630, 'Roles build on each other:', { 'font-size': 14.5, 'font-weight': 700 }),
    ...['A Club Leader can do', 'everything a Student can.', 'An Admin can do everything', 'a Club Leader can, plus', 'manage users and clubs.']
      .map((line, i) => t(708, 658 + i * 26, line, { 'font-size': 14.5 })),
  ];
  return doc(1600, 960, 'Use Case Diagram', 'Who can do what in Quad. Roles: Student, Club Leader, Admin.', parts.join('\n'), defs);
}

// ====================================================================================
// 3. Class diagram
// ====================================================================================
function classDiagram() {
  const HEAD = 40, ROW = 21;
  const box = (x, y, w, name, attrs, ops, stereo = '') => {
    const aH = attrs.length * ROW + 12, oH = ops.length * ROW + 12;
    const h = HEAD + aH + oH;
    const out = [
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${C.white}" stroke="${C.accent}" stroke-width="1.8"/>`,
      `<rect x="${x}" y="${y}" width="${w}" height="${HEAD}" rx="6" fill="${C.soft}" stroke="${C.accent}" stroke-width="1.8"/>`,
      stereo ? t(x + w / 2, y + 15, stereo, { 'font-size': 12, fill: C.sub, 'text-anchor': 'middle' }) : '',
      t(x + w / 2, y + (stereo ? 33 : 26), name, { 'font-size': 17, 'font-weight': 700, 'text-anchor': 'middle' }),
      ...attrs.map((a, i) => t(x + 12, y + HEAD + 20 + i * ROW, a, { 'font-size': 14 })),
      `<line x1="${x}" x2="${x + w}" y1="${y + HEAD + aH}" y2="${y + HEAD + aH}" stroke="${C.accent}" stroke-width="1.2"/>`,
      ...ops.map((o, i) => t(x + 12, y + HEAD + aH + 20 + i * ROW, o, { 'font-size': 14 })),
    ];
    return { svg: out.join(''), h };
  };
  const defs = `
    <marker id="diamond" viewBox="0 0 24 14" refX="0" refY="7" markerWidth="24" markerHeight="14" markerUnits="userSpaceOnUse" orient="auto">
      <path d="M0 7 L12 1 L24 7 L12 13 Z" fill="${C.ink}"/></marker>
    <marker id="arrow" viewBox="0 0 14 14" refX="13" refY="7" markerWidth="14" markerHeight="14" markerUnits="userSpaceOnUse" orient="auto">
      <path d="M1 1 L13 7 L1 13" fill="none" stroke="${C.line}" stroke-width="1.8"/></marker>`;
  const line = (pts, extra = '') => poly(pts, `stroke="${C.line}" stroke-width="1.8" ${extra}`);
  const m = (x, y, s, anchor = 'start') => t(x, y, s, { 'font-size': 14, fill: C.sub, 'text-anchor': anchor });

  const user = box(50, 110, 360, 'User', [
    '+ _id: ObjectId', '+ FirstName: String', '+ LastName: String', '+ Login: String {unique}',
    '+ Password: String (bcrypt hash)', '+ Email: String', '+ Role: student | leader | admin',
    '+ Verified: Boolean', '+ VerifyToken, VerifyExpires', '+ ResetToken, ResetExpires',
  ], ['+ register()', '+ verifyEmail(token)', '+ login(): JWT', '+ forgotPassword(email)', '+ resetPassword(token, password)']);
  const club = box(620, 110, 360, 'Club', [
    '+ _id: ObjectId', '+ Name: String', '+ Description: String', '+ Category: String',
    '+ Emoji: String', '+ Theme: String', '+ CreatedBy: User', '+ Members: Member[ ]',
  ], ['+ create()', '+ update()', '+ delete()', '+ join(user)', '+ leave(user)', '+ setRole(member, role)']);
  const event = box(1190, 110, 360, 'Event', [
    '+ _id: ObjectId', '+ Code: String {unique}', '+ ClubId: Club', '+ CreatedBy: User', '+ Title: String',
    '+ Start, End: Date', '+ Location: String', '+ Description: String', '+ Emoji, Theme: String', '+ Cancelled: Boolean',
  ], ['+ create()', '+ update()', '+ cancel()', '+ rsvp(user, status)', '+ addComment(user, text)']);
  const member = box(620, 550, 360, 'Member', ['+ UserId: User', '+ Role: officer | member', '+ JoinedAt: Date'], [], '«embedded in Club»');
  const rsvp = box(1020, 600, 260, 'RSVP', ['+ EventId: Event', '+ UserId: User', '+ Status: going | maybe | no', '+ PlusOnes: 0..5'], []);
  const comment = box(1300, 600, 250, 'Comment', ['+ EventId: Event', '+ UserId: User', '+ Text: String', '+ createdAt: Date'], []);
  const card = box(50, 560, 360, 'Card', ['+ PlayerName: String', '+ TeamName: String', '+ CardValue: Number', '+ Publisher: String', '+ UserId: String'], [], '«class example»');
  const auth = box(620, 760, 360, 'auth', ['- SECRET: JWT_SECRET'], ['+ signToken(user): JWT', '+ requireAuth(req)', '+ requireAdmin(req)', '+ canCreateClubs(user): Boolean', '+ roleOf(user): Role'], '«middleware module»');

  const parts = [
    user.svg, club.svg, event.svg, member.svg, rsvp.svg, comment.svg, card.svg, auth.svg,
    line([[410, 230], [620, 230]]), m(418, 222, '1'), m(612, 222, '0..*', 'end'), m(515, 252, 'creates', 'middle'),
    line([[800, 110 + club.h], [800, 550]], 'marker-start="url(#diamond)"'), m(810, 110 + club.h + 38, '1'), m(810, 540, '0..*'),
    line([[620, 610], [470, 610], [470, 430], [410, 430]]), m(612, 602, '0..*', 'end'), m(418, 422, '1'), m(478, 520, 'member', 'start'),
    line([[980, 230], [1190, 230]]), m(988, 222, '1'), m(1182, 222, '0..*', 'end'), m(1085, 252, 'hosts', 'middle'),
    line([[1230, 110 + event.h], [1230, 600]]), m(1240, 110 + event.h + 22, '1'), m(1240, 590, '0..*'),
    line([[1430, 110 + event.h], [1430, 600]]), m(1440, 110 + event.h + 22, '1'), m(1440, 590, '0..*'),
    line([[1150, 600 + rsvp.h], [1150, 965], [30, 965], [30, 300], [50, 300]]), m(1160, 600 + rsvp.h + 22, '0..*'), m(36, 290, '1'),
    line([[1425, 600 + comment.h], [1425, 985], [15, 985], [15, 340], [50, 340]]), m(1435, 600 + comment.h + 22, '0..*'), m(22, 330, '1'),
    m(600, 958, 'RSVP → User', 'end'), m(600, 980, 'Comment → User', 'end'),
    line([[230, 110 + user.h], [230, 560]]), m(240, 110 + user.h + 22, '1'), m(240, 550, '0..*'), m(150, 528, 'owns', 'middle'),
    line([[620, 850], [440, 850], [440, 455], [410, 455]], 'stroke-dasharray="7 5" marker-end="url(#arrow)"'), m(448, 760, '«uses»'),
  ];
  return doc(1600, 1010, 'Class Diagram',
    'Server data classes (Mongoose models) and the login middleware. Operations are what the API lets you do.', parts.join('\n'), defs);
}

// ====================================================================================
// 4. Sequence diagram: sign up, verify email, log in
// ====================================================================================
function sequence() {
  const P = [
    { id: 'S', x: 190, name: 'Student', actor: true },
    { id: 'A', x: 450, name: 'Web / mobile app', sub: 'React · React Native' },
    { id: 'API', x: 790, name: 'Express API', sub: 'Node.js on DigitalOcean' },
    { id: 'DB', x: 1110, name: 'MongoDB Atlas', sub: 'users collection' },
    { id: 'E', x: 1430, name: 'Resend', sub: 'email service' },
  ];
  const X = Object.fromEntries(P.map((p) => [p.id, p.x]));
  const msgs = [
    { sec: '1. Sign up' },
    ['S', 'A', 'Fill in the sign-up form'],
    ['A', 'API', 'POST /api/register  {name, login, email, password}'],
    ['API', 'DB', 'Is the login or email already taken?'],
    ['DB', 'API', 'No', 'reply'],
    ['API', 'API', 'Hash password (bcrypt), make a 24-hour verify token', 'self'],
    ['API', 'DB', 'Save user  (Verified: false)'],
    ['API', 'E', 'Send verification email with link'],
    ['API', 'A', '201 Created: “Check your email”', 'reply'],
    { sec: '2. Verify email' },
    ['E', 'S', 'Email: “Verify your Quad account” (link)', 'reply'],
    ['S', 'A', 'Click the link  /verify-email?token=…'],
    ['A', 'API', 'POST /api/verify-email  {token}'],
    ['API', 'DB', 'Find user by token (not expired); set Verified: true'],
    ['API', 'A', '200 Email verified', 'reply'],
    { sec: '3. Log in' },
    ['S', 'A', 'Enter username and password'],
    ['A', 'API', 'POST /api/login  {Login, Password}'],
    ['API', 'DB', 'Find user by Login'],
    ['API', 'API', 'bcrypt.compare; 403 if email not verified', 'self'],
    ['API', 'A', '200 {id, Role, token (JWT)}', 'reply'],
    ['A', 'A', 'Save token; send “Authorization: Bearer” on every request', 'self'],
  ];
  const defs = `
    <marker id="solid" viewBox="0 0 14 14" refX="13" refY="7" markerWidth="14" markerHeight="14" markerUnits="userSpaceOnUse" orient="auto">
      <path d="M1 1 L13 7 L1 13 Z" fill="${C.ink}"/></marker>
    <marker id="openh" viewBox="0 0 14 14" refX="13" refY="7" markerWidth="14" markerHeight="14" markerUnits="userSpaceOnUse" orient="auto">
      <path d="M1 1 L13 7 L1 13" fill="none" stroke="${C.ink}" stroke-width="1.8"/></marker>`;

  let y = 268;
  const out = [];
  const bands = [];
  let band = null;
  for (const m of msgs) {
    if (m.sec) {
      if (band) { band.end = y - 14; bands.push(band); }
      band = { label: m.sec, start: y - 8 };
      y += 30;
      continue;
    }
    const [from, to, label, kind] = m;
    if (kind === 'self') {
      const x = X[from];
      out.push(poly([[x, y], [x + 46, y], [x + 46, y + 26], [x + 2, y + 26]], `stroke="${C.ink}" stroke-width="1.8" marker-end="url(#solid)"`));
      out.push(t(x + 56, y + 18, label, { 'font-size': 14.5 }));
      y += 62;
    } else {
      const x1 = X[from], x2 = X[to];
      const dir = Math.sign(x2 - x1);
      out.push(poly([[x1, y], [x2 - dir * 2, y]], kind === 'reply'
        ? `stroke="${C.ink}" stroke-width="1.6" stroke-dasharray="7 5" marker-end="url(#openh)"`
        : `stroke="${C.ink}" stroke-width="1.8" marker-end="url(#solid)"`));
      out.push(t((x1 + x2) / 2, y - 8, label, { 'font-size': 14.5, 'text-anchor': 'middle' }));
      y += 46;
    }
  }
  band.end = y - 14; bands.push(band);
  const H = y + 40;

  const header = P.map((p) => p.actor
    ? actor(p.x, 168, '') + t(p.x, 234, p.name, { 'font-size': 17, 'font-weight': 700, 'text-anchor': 'middle' })
    :`<rect x="${p.x - 125}" y="140" width="250" height="62" rx="10" fill="${C.soft}" stroke="${C.accent}" stroke-width="1.8"/>`
      + t(p.x, 167, p.name, { 'font-size': 17, 'font-weight': 700, 'text-anchor': 'middle' })
      + t(p.x, 190, p.sub, { 'font-size': 13.5, fill: C.sub, 'text-anchor': 'middle' })).join('');
  const lifelines = P.map((p) => `<line x1="${p.x}" x2="${p.x}" y1="${p.actor ? 242 : 202}" y2="${H - 20}" stroke="${C.border}" stroke-width="2" stroke-dasharray="8 6"/>`).join('');
  const bandSvg = bands.map((b, i) => `<rect x="20" y="${b.start}" width="1560" height="${b.end - b.start}" rx="10" fill="${i % 2 ? '#FAFAFD' : '#F6F3FF'}"/>`
    + t(34, b.start + 22, b.label, { 'font-size': 15, 'font-weight': 700, fill: C.accent })).join('');

  return doc(1600, H, 'Sequence Diagram: Sign Up, Verify Email, Log In',
    'How a new student gets an account. Solid arrows are requests, dashed arrows are answers.',
    bandSvg + lifelines + header + out.join('\n'), defs);
}

// ====================================================================================
// 5. Gantt chart (dates from the team's GitHub history; the last bar is planned)
// ====================================================================================
const PEOPLE = { Kaushal: C.accent, Jonathan: C.teal, Arvin: C.pink, Team: C.ink };
const GANTT = {
  start: '2026-10-26', end: '2026-12-06',
  tasks: [
    ['Plan the app, pick the stack', 'Team', '2026-10-26', '2026-10-29'],
    ['Repo setup, register and login API', 'Kaushal', '2026-10-29', '2026-11-03'],
    ['Web frontend (React + Vite)', 'Jonathan', '2026-10-31', '2026-11-05'],
    ['Clubs, events, RSVP and comments API', 'Kaushal', '2026-11-02', '2026-11-05'],
    ['Email verification and password reset', 'Kaushal', '2026-11-05', '2026-11-16'],
    ['Deploy to DigitalOcean with a domain', 'Kaushal', '2026-11-08', '2026-11-16'],
    ['Mobile app (React Native / Expo)', 'Arvin', '2026-11-08', '2026-11-19'],
    ['Android APK build', 'Arvin', '2026-11-17', '2026-11-19'],
    ['Admin page and club-leader roles', 'Kaushal', '2026-11-26', '2026-11-28'],
    ['Unit tests for every endpoint', 'Kaushal', '2026-11-27', '2026-11-28'],
    ['UCF sample data, polish, Lighthouse', 'Kaushal', '2026-11-28', '2026-11-29'],
    ['Slides and rehearsal', 'Team', '2026-11-29', '2026-12-04', 'planned'],
  ],
  milestones: [['First commit', '2026-10-29'], ['Live on DigitalOcean', '2026-11-16'], ['Feature complete', '2026-11-28']],
};
function gantt() {
  const d = (s) => new Date(`${s}T00:00:00Z`).getTime();
  const DAY = 86400000;
  const x0 = 600, x1 = 1550, s = d(GANTT.start), e = d(GANTT.end) + DAY;
  const X = (ms) => x0 + ((ms - s) / (e - s)) * (x1 - x0);
  const top = 150, RH = 50;
  const rows = GANTT.tasks.length;
  const bottom = top + rows * RH + 70;

  const parts = [];
  for (let ms = s; ms <= e; ms += DAY) {
    const day = new Date(ms);
    if (day.getUTCDay() === 1) {
      parts.push(`<line x1="${X(ms)}" x2="${X(ms)}" y1="${top - 20}" y2="${bottom}" stroke="#E6E2F3" stroke-width="1.5"/>`);
      parts.push(t(X(ms) + 4, top - 28, day.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }), { 'font-size': 14, fill: C.sub }));
    }
  }
  GANTT.tasks.forEach(([name, who, a, b, planned], i) => {
    const y = top + i * RH;
    if (i % 2 === 0) parts.push(`<rect x="40" y="${y}" width="1520" height="${RH}" fill="#FAF9FE"/>`);
    parts.push(t(56, y + 23, name, { 'font-size': 16, 'font-weight': 600 }));
    parts.push(t(56, y + 42, who, { 'font-size': 13.5, fill: PEOPLE[who] }));
    const bx = X(d(a)), bw = Math.max(X(d(b) + DAY) - bx, 10);
    parts.push(planned
      ? `<rect x="${bx}" y="${y + 12}" width="${bw}" height="26" rx="6" fill="url(#hatch)" stroke="${PEOPLE[who]}" stroke-width="2" stroke-dasharray="6 4"/>`
      : `<rect x="${bx}" y="${y + 12}" width="${bw}" height="26" rx="6" fill="${PEOPLE[who]}"/>`);
  });
  const my = top + rows * RH + 30;
  parts.push(t(56, my + 6, 'Milestones', { 'font-size': 16, 'font-weight': 600 }));
  GANTT.milestones.forEach(([label, day], i) => {
    const cx = X(d(day) + DAY / 2);
    parts.push(`<path d="M${cx} ${my - 12} L${cx + 12} ${my} L${cx} ${my + 12} L${cx - 12} ${my} Z" fill="${C.gold}"/>`);
    parts.push(t(cx, my + 34 + (i % 2) * 0, label, { 'font-size': 14, fill: C.sub, 'text-anchor': 'middle' }));
  });
  const ly = bottom + 50;
  let lx = 56;
  for (const [who, color] of Object.entries(PEOPLE)) {
    parts.push(`<rect x="${lx}" y="${ly - 14}" width="22" height="16" rx="4" fill="${color}"/>`, t(lx + 30, ly, who, { 'font-size': 15 }));
    lx += 150;
  }
  parts.push(`<rect x="${lx}" y="${ly - 14}" width="22" height="16" rx="4" fill="url(#hatch)" stroke="${C.ink}" stroke-dasharray="4 3"/>`, t(lx + 30, ly, 'Planned', { 'font-size': 15 }));
  parts.push(t(1550, ly, 'Based on the team’s GitHub commit history.', { 'font-size': 14, fill: C.sub, 'text-anchor': 'end' }));
  const defs = `<pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
    <rect width="8" height="8" fill="#F1EEF8"/><line x1="0" y1="0" x2="0" y2="8" stroke="#BDB5D6" stroke-width="3"/></pattern>`;
  return doc(1600, ly + 40, 'Gantt Chart', 'Quad project timeline, October to December 2026', parts.join('\n'), defs);
}

// ====================================================================================
const files = {
  'erd.svg': erd(),
  'use-case.svg': useCases(),
  'class-diagram.svg': classDiagram(),
  'sequence-signup-login.svg': sequence(),
  'gantt.svg': gantt(),
};
for (const [name, svg] of Object.entries(files)) {
  fs.writeFileSync(path.join(OUT, name), svg);
  console.log('wrote', name);
}

if (process.argv.includes('--png')) {
  const chrome = process.env.CHROME_PATH || [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
  ].find((p) => fs.existsSync(p));
  if (!chrome) { console.error('No Chrome found. Set CHROME_PATH.'); process.exit(1); }
  for (const name of Object.keys(files)) {
    const svg = files[name];
    const [, w, h] = svg.match(/width="(\d+)" height="(\d+)"/);
    const png = path.join(OUT, name.replace('.svg', '.png'));
    execFileSync(chrome, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=2',
      `--window-size=${w},${h}`, `--screenshot=${png}`, 'file:///' + path.join(OUT, name).replace(/\\/g, '/')], { stdio: 'ignore' });
    console.log('wrote', path.basename(png));
  }
}
