const express = require('express');
const path    = require('path');
const fs      = require('fs');

const router = express.Router();

const TEAM_FILE = path.join(__dirname, '../data/team.json');

function readTeam() { return JSON.parse(fs.readFileSync(TEAM_FILE, 'utf8')); }

router.get('/api/public/team', (req, res) => {
  const team = readTeam();
  res.json(team.map(m => ({ name: m.name, roles: m.roles })));
});

router.get('/login', (req, res) => {
  if (req.session.user) return res.redirect('/');
  res.sendFile(path.join(__dirname, '../views/login.html'));
});

router.post('/auth/login', (req, res) => {
  const { name } = req.body;
  if (!name) return res.redirect('/login?error=no_name');

  const team   = readTeam();
  const member = team.find(m => m.name === name);
  if (!member) return res.redirect('/login?error=unknown_user');

  req.session.user = {
    name:  member.name,
    email: member.email || '',
    roles: member.roles,
  };

  const dest = req.session.returnTo || '/';
  delete req.session.returnTo;
  res.redirect(dest);
});

router.get('/logout', (req, res) => {
  req.session.destroy(() => res.redirect('/login'));
});

router.get('/access-denied', (req, res) => {
  res.sendFile(path.join(__dirname, '../views/access-denied.html'));
});

module.exports = router;
