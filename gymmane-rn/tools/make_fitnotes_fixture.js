// Build a real FitNotes-shaped SQLite fixture with Node's built-in SQLite.
// Run: node --experimental-sqlite make_fitnotes.js <out.db>
const { DatabaseSync } = require('node:sqlite');
const fs = require('fs');

const out = process.argv[2];
try { fs.unlinkSync(out); } catch {}

const db = new DatabaseSync(out);
db.exec('PRAGMA journal_mode=DELETE');
db.exec(`
  CREATE TABLE Category(_id INTEGER PRIMARY KEY, name TEXT);
  CREATE TABLE exercise(_id INTEGER PRIMARY KEY, name TEXT, category_id INTEGER);
  CREATE TABLE training_log(_id INTEGER PRIMARY KEY, exercise_id INTEGER, reps INTEGER, metric_weight REAL, date TEXT);
  CREATE TABLE MeasurementUnit(_id INTEGER PRIMARY KEY, short_name TEXT);
  CREATE TABLE Measurement(_id INTEGER PRIMARY KEY, name TEXT, unit_id INTEGER);
  CREATE TABLE MeasurementRecord(_id INTEGER PRIMARY KEY, measurement_id INTEGER, value REAL, date TEXT);
`);

db.prepare('INSERT INTO Category(_id,name) VALUES(?,?)').run(1, 'Chest');
db.prepare('INSERT INTO Category(_id,name) VALUES(?,?)').run(2, 'Legs');
db.prepare('INSERT INTO exercise(_id,name,category_id) VALUES(?,?,?)').run(1, 'Bench Press', 1);
db.prepare('INSERT INTO exercise(_id,name,category_id) VALUES(?,?,?)').run(2, 'Squat', 2);

const log = db.prepare('INSERT INTO training_log(exercise_id,reps,metric_weight,date) VALUES(?,?,?,?)');
log.run(1, 5, 60.0, '2026-10-20 18:30:00');
log.run(1, 5, 62.5, '2026-10-20 18:40:00');
log.run(2, 5, 100.0, '2026-10-21 19:00:00');
log.run(1, 0, 0.0, '2026-10-22 10:00:00'); // reps=0 -> skipped

db.prepare('INSERT INTO MeasurementUnit(_id,short_name) VALUES(?,?)').run(1, 'kg');
db.prepare('INSERT INTO Measurement(_id,name,unit_id) VALUES(?,?,?)').run(1, 'Bodyweight', 1);
db.prepare('INSERT INTO MeasurementRecord(measurement_id,value,date) VALUES(?,?,?)').run(1, 75.5, '2026-10-01 07:00:00');

db.close();
const bytes = fs.readFileSync(out);
console.log('wrote', out, bytes.length, 'bytes; magic:', bytes.slice(0, 15).toString('latin1'));
