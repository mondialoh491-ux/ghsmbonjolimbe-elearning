const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const { UAParser } = require('ua-parser-js');

const app = express();
const PORT = process.env.PORT || 3000;

// ── DATA FILE (persistent JSON on Render disk)
const DATA_FILE = path.join(__dirname, 'data', 'sessions.json');

// Ensure data directory exists
if (!fs.existsSync(path.join(__dirname, 'data'))) {
  fs.mkdirSync(path.join(__dirname, 'data'), { recursive: true });
}

// Load or initialise data
function loadData() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    }
  } catch (e) {
    console.error('Error loading data:', e.message);
  }
  return { sessions: [], quizResults: [], structuredGrades: [] };
}

function saveData(data) {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
  } catch (e) {
    console.error('Error saving data:', e.message);
  }
}

// ── MIDDLEWARE
app.use(cors({ origin: '*' }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ── HELPERS
function parseDevice(ua) {
  const parser = new UAParser(ua);
  const result = parser.getResult();
  const browser = result.browser.name || 'Unknown Browser';
  const browserVer = result.browser.major || '';
  const os = result.os.name || 'Unknown OS';
  const osVer = result.os.version || '';
  const device = result.device.type || 'desktop';
  const deviceVendor = result.device.vendor || '';
  const deviceModel = result.device.model || '';

  // Friendly device label
  let deviceLabel = '';
  if (device === 'mobile') deviceLabel = `📱 Phone`;
  else if (device === 'tablet') deviceLabel = `📲 Tablet`;
  else deviceLabel = `💻 Computer`;

  if (deviceVendor) deviceLabel += ` (${deviceVendor}${deviceModel ? ' ' + deviceModel : ''})`;

  return {
    deviceType: device,
    deviceLabel,
    browser: `${browser}${browserVer ? ' ' + browserVer : ''}`,
    os: `${os}${osVer ? ' ' + osVer : ''}`,
    rawUA: ua.substring(0, 200)
  };
}

function getClientIP(req) {
  return (
    req.headers['x-forwarded-for']?.split(',')[0]?.trim() ||
    req.headers['x-real-ip'] ||
    req.connection?.remoteAddress ||
    req.socket?.remoteAddress ||
    'Unknown'
  ).replace('::ffff:', '');
}

// ════════════════════════════════════════
// API ROUTES
// ════════════════════════════════════════

// ── POST /api/login  — called when student logs in
app.post('/api/login', (req, res) => {
  const { cin, name } = req.body;
  if (!cin || !name) return res.status(400).json({ error: 'CIN and name required' });

  const ua = req.headers['user-agent'] || '';
  const ip = getClientIP(req);
  const deviceInfo = parseDevice(ua);

  const data = loadData();

  const session = {
    id: Date.now() + '_' + Math.random().toString(36).substr(2, 6),
    cin,
    name,
    loginTime: new Date().toISOString(),
    loginTimestamp: Date.now(),
    logoutTime: null,
    duration: null,
    ip,
    ...deviceInfo,
    location: req.body.location || null // from frontend geolocation if provided
  };

  data.sessions.push(session);
  saveData(data);

  res.json({ success: true, sessionId: session.id });
});

// ── POST /api/logout  — called when student exits
app.post('/api/logout', (req, res) => {
  const { sessionId, duration } = req.body;
  if (!sessionId) return res.status(400).json({ error: 'sessionId required' });

  const data = loadData();
  const session = data.sessions.find(s => s.id === sessionId);

  if (session) {
    session.logoutTime = new Date().toISOString();
    session.duration = duration || Math.round((Date.now() - session.loginTimestamp) / 1000);
    saveData(data);
  }

  res.json({ success: true });
});

// ── POST /api/location  — update location after geolocation resolves
app.post('/api/location', (req, res) => {
  const { sessionId, location } = req.body;
  if (!sessionId || !location) return res.status(400).json({ error: 'sessionId and location required' });

  const data = loadData();
  const session = data.sessions.find(s => s.id === sessionId);
  if (session) {
    session.location = location;
    saveData(data);
  }
  res.json({ success: true });
});

// ── POST /api/quiz  — save quiz result
app.post('/api/quiz', (req, res) => {
  const { cin, name, topic, score, correct, total } = req.body;
  if (!cin) return res.status(400).json({ error: 'CIN required' });

  const data = loadData();
  data.quizResults.push({
    id: Date.now(),
    cin, name, topic, score, correct, total,
    date: new Date().toISOString()
  });
  saveData(data);
  res.json({ success: true });
});

// ── POST /api/grade  — save structured question grade
app.post('/api/grade', (req, res) => {
  const { cin, name, qIndex, partIndex, grade, maxMarks } = req.body;
  const data = loadData();
  // Remove old grade for same student/question/part
  data.structuredGrades = data.structuredGrades.filter(
    g => !(g.cin === cin && g.qIndex === qIndex && g.partIndex === partIndex)
  );
  data.structuredGrades.push({
    cin, name, qIndex, partIndex, grade, maxMarks,
    date: new Date().toISOString()
  });
  saveData(data);
  res.json({ success: true });
});

// ── GET /api/admin  — full admin data (protected by token)
app.get('/api/admin', (req, res) => {
  const token = req.headers['x-admin-token'] || req.query.token;
  if (token !== 'ADMIN2026') return res.status(401).json({ error: 'Unauthorized' });

  const data = loadData();

  // Full class list — all 52 students always shown
  const ALL_STUDENTS = {
    "116285040":"ABIA LORDINHO LEE","116285033":"ACHARA RISA EMAKUN","116285090":"AFUH CARINE NGUM",
    "116285048":"AJEDMO NAMI SYLVIE INGEE","116285088":"AKWO DAMARIS EMMA","116285076":"ANCHI NADINE ANJA",
    "116285051":"ANDINE JOSOPHINE BABILA","116285001":"ASONGATABONG MBIANDJI DIEUDONNE EBI",
    "116285049":"ASSAH RUDOFF KEKUMI","116285046":"AVUMBOM FAVOUR",
    "116285026":"AWAH MIGUEL PRECIOUS WOTOH","116285056":"AYUK EGBE STACY",
    "116285027":"AZONG ACHAH OCHAL","116285019":"BANDJEM MKWESLEY TONIAN",
    "116285065":"BERN LEAH NDUM","116285061":"CHEFOR BRIGHTNEY NGONGEH",
    "116285062":"CHEFOR BURNSLEY FO'O-ZO","116285050":"CHIA RIHANNA MADAH SIH",
    "116285064":"CLAUDINE SHIWOME","116285099":"DAVID AKEM DISONGE",
    "116285007":"EBANI BLAISE ESOE","116285098":"EBOA STEPHEN BALIKI",
    "116285073":"ELUM FAVOUR OZEN","116285038":"ESUKWE KERA BOSEMEH",
    "116285020":"FOKOH CLARIS CLEAR","116285085":"GINAH MIKERA AFOR",
    "116285023":"KUM NELLY-BRIGHT BENG","116285103":"LAROMI CARINE GORROTI",
    "116285079":"LEKEAKA EMMANUELA ATEHNJU","116285089":"LUM LIZETTE",
    "116285002":"MBAH ASHELY ENGOH","116285066":"MBUBI CLERIJOYCE PANGMEH",
    "116285013":"MENSEH CHEALSE NAMON","116285036":"MOKOLI PENIEL NYAMA",
    "116285052":"NAMINA GLORY MALIKE","116285008":"NDITAH ALEXIM TAMENJOH",
    "116285022":"NDO VANESSA ONYA","116285075":"NEWEH TREVORE NGELON",
    "116285015":"NGOMBA SALOME","116285016":"NGUFOR BERLINE FLORE TAMETA",
    "116285035":"NGULEFAC DAVID ATEAWUNG","116285009":"NGWA PASCAL NJENJI",
    "116285068":"NGWESSE ROWLLINGS DIABE","116285031":"NKWENYI VICTORY NSANNEH",
    "116285094":"NOTO CHRISTIANA NYAMA","116285014":"NTOUBE SIANA MAROLE",
    "116285010":"NYAME FAVOUR DIONE","116285012":"PEWAKE GODWILL WOPENASE",
    "116285072":"ROBERT BETOTO MUDIKA","116285032":"SAMA ALCASIM FIAGMENYI",
    "116285058":"TAMPA DANIEL TABU","116285110":"VICTOR-BLOSSOM MAKAINLY",
    "116285000":"VELUYEN"
  };

  // Build activity map from sessions
  const studentMap = {};
  data.sessions.forEach(s => {
    if (!studentMap[s.cin]) {
      studentMap[s.cin] = { cin: s.cin, name: s.name, logins: 0, totalDuration: 0, sessions: [], devices: new Set(), lastSeen: null };
    }
    studentMap[s.cin].logins++;
    if (s.duration) studentMap[s.cin].totalDuration += s.duration;
    if (s.deviceLabel) studentMap[s.cin].devices.add(s.deviceLabel);
    studentMap[s.cin].sessions.push(s);
    if (!studentMap[s.cin].lastSeen || s.loginTime > studentMap[s.cin].lastSeen) {
      studentMap[s.cin].lastSeen = s.loginTime;
    }
  });

  // Merge ALL 52 students — never-logged-in ones get zeroes
  Object.entries(ALL_STUDENTS).forEach(([cin, name]) => {
    if (!studentMap[cin]) {
      studentMap[cin] = { cin, name, logins: 0, totalDuration: 0, sessions: [], devices: new Set(), lastSeen: null };
    }
  });

  // Attach quiz averages to all
  Object.values(studentMap).forEach(st => {
    const qrs = data.quizResults.filter(q => q.cin === st.cin);
    st.quizCount = qrs.length;
    st.quizAvg = qrs.length ? Math.round(qrs.reduce((s, r) => s + r.score, 0) / qrs.length) : null;
    st.devices = [...st.devices];
  });

  res.json({
    sessions: data.sessions.slice(-200).reverse(),
    quizResults: data.quizResults.slice(-200).reverse(),
    structuredGrades: data.structuredGrades,
    studentSummary: Object.values(studentMap),
    totals: {
      totalSessions: data.sessions.length,
      uniqueStudents: Object.keys(studentMap).length,
      quizzesTaken: data.quizResults.length,
      avgDuration: data.sessions.filter(s => s.duration).length
        ? Math.round(data.sessions.filter(s => s.duration).reduce((a, s) => a + s.duration, 0) / data.sessions.filter(s => s.duration).length)
        : 0
    }
  });
});

// ── GET /api/export  — download CSV
app.get('/api/export', (req, res) => {
  const token = req.headers['x-admin-token'] || req.query.token;
  if (token !== 'ADMIN2026') return res.status(401).json({ error: 'Unauthorized' });

  const data = loadData();
  let csv = 'Type,CIN,Name,Login Time,Logout Time,Duration(s),Device,Browser,OS,Location,IP\n';

  data.sessions.forEach(s => {
    const loc = s.location ? `"${s.location}"` : '"Unknown"';
    csv += `Login,"${s.cin}","${s.name}","${s.loginTime}","${s.logoutTime || '–'}","${s.duration || '–'}","${s.deviceLabel}","${s.browser}","${s.os}",${loc},"${s.ip}"\n`;
  });

  csv += '\nType,CIN,Name,Topic,Score(%),Correct,Total,Date\n';
  data.quizResults.forEach(r => {
    csv += `Quiz,"${r.cin}","${r.name}","${r.topic}","${r.score}","${r.correct}","${r.total}","${r.date}"\n`;
  });

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="GHSMbonjo_CS_AllData.csv"');
  res.send(csv);
});

// ── GET /api/grades/:cin  — get grades for a student
app.get('/api/grades/:cin', (req, res) => {
  const data = loadData();
  const grades = data.structuredGrades.filter(g => g.cin === req.params.cin);
  res.json(grades);
});

// ── DELETE /api/admin/clear  — clear all data
app.delete('/api/admin/clear', (req, res) => {
  const token = req.headers['x-admin-token'] || req.query.token;
  if (token !== 'ADMIN2026') return res.status(401).json({ error: 'Unauthorized' });

  const { type } = req.body;
  const data = loadData();
  if (type === 'sessions') data.sessions = [];
  else if (type === 'quiz') data.quizResults = [];
  else if (type === 'all') { data.sessions = []; data.quizResults = []; data.structuredGrades = []; }
  saveData(data);
  res.json({ success: true });
});

// ── Catch-all: serve index.html for all routes
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`GHS Mbonjo CS Platform running on port ${PORT}`);
  console.log(`Admin dashboard: http://localhost:${PORT}/index.html → login ADMIN2026`);
});
