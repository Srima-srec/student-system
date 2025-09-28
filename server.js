const express = require('express');
const bodyParser = require('body-parser');
const mysql = require('mysql2');
const http = require('http');
const socketIO = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = socketIO(server);
const PORT = process.env.PORT || 3000;

app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));

const db = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: 'Srima@2007',
  database: 'studentdb',
});

db.connect((err) => {
  if (err) {
    console.error('MySQL connection error:', err);
    process.exit(1);
  }
  console.log('Connected to MySQL');
});

function calculateGrade(mark) {
  if (mark >= 90) return 'A+';
  if (mark >= 80) return 'A';
  if (mark >= 70) return 'B';
  if (mark >= 60) return 'C';
  return 'F';
}

// Get all students with latest marks and grades
app.get('/api/students', (req, res) => {
  const sql = `
    SELECT s.*, m.tamil, m.social, m.maths, m.science, m.english,
      IF(m.maths IS NOT NULL,
        ROUND((m.tamil + m.social + m.maths + m.science + m.english) / 5, 2),
        NULL) AS average,
      IF(m.maths IS NOT NULL,
        CASE
          WHEN ((m.tamil + m.social + m.maths + m.science + m.english) / 5) >= 90 THEN 'A+'
          WHEN ((m.tamil + m.social + m.maths + m.science + m.english) / 5) >= 80 THEN 'A'
          WHEN ((m.tamil + m.social + m.maths + m.science + m.english) / 5) >= 70 THEN 'B'
          WHEN ((m.tamil + m.social + m.maths + m.science + m.english) / 5) >= 60 THEN 'C'
          ELSE 'F'
        END, NULL) AS overallGrade
    FROM students s
    LEFT JOIN marks m ON s.id = m.studentId
    ORDER BY s.id DESC
  `;

  db.query(sql, (err, results) => {
    if (err) return res.status(500).json({ error: 'Database fetch error' });
    res.json(results);
  });
});

// Add new student
app.post('/api/students', (req, res) => {
  const {
    name,
    roll,
    dob,
    class: stuClass,
    section,
    parentName,
    parentPhone,
    parentEmail,
  } = req.body;
  const sql = `
    INSERT INTO students (name, roll, dob, class, section, parentName, parentPhone, parentEmail)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `;
  db.query(
    sql,
    [name, roll, dob, stuClass, section, parentName, parentPhone, parentEmail],
    (err, result) => {
      if (err) return res.status(500).json({ error: 'Database insert error' });
      io.emit('refreshStudents');
      res.json({ id: result.insertId });
    }
  );
});

// Save marks
app.post('/api/marks', (req, res) => {
  const { studentId, tamil, social, maths, science, english } = req.body;
  const sql = `
    INSERT INTO marks (studentId, tamil, social, maths, science, english)
    VALUES (?, ?, ?, ?, ?, ?)
  `;
  db.query(
    sql,
    [studentId, tamil, social, maths, science, english],
    (err, result) => {
      if (err) return res.status(500).json({ error: 'Database insert error' });
      io.emit('refreshStudents');
      res.json({ id: result.insertId });
    }
  );
});

io.on('connection', (socket) => {
  console.log('New client connected');
  socket.on('disconnect', () => {
    console.log('Client disconnected');
  });
});

server.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
