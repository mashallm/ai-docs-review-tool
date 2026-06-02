/**
 * startup.js — Bootstrap data files on first launch.
 *
 * Copies each file from data/sample/ into data/ only if the
 * destination does not already exist. This means:
 *   - First launch on a fresh clone: all sample files are copied in.
 *   - Subsequent restarts: existing live data is never touched.
 */

const fs   = require('fs');
const path = require('path');

const SAMPLE_DIR = path.join(__dirname, 'data', 'sample');
const DATA_DIR   = path.join(__dirname, 'data');

const FILES = [
  'requests.json',
  'change-log.json',
  'team.json',
  'folders.json',
  'documents.json',
];

function bootstrap() {
  FILES.forEach(file => {
    const dest   = path.join(DATA_DIR, file);
    const source = path.join(SAMPLE_DIR, file);

    if (fs.existsSync(dest)) {
      console.log(`  [startup] ${file} — already exists, skipping.`);
    } else {
      fs.copyFileSync(source, dest);
      console.log(`  [startup] ${file} — copied from sample.`);
    }
  });
}

module.exports = bootstrap;
