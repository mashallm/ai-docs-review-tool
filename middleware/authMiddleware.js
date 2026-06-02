const PUBLIC_PATHS = ['/login', '/auth/', '/access-denied', '/api/public/'];

function requireAuth(req, res, next) {
  const isPublic = PUBLIC_PATHS.some(p => req.path === p || req.path.startsWith(p));
  if (isPublic) return next();

  if (req.session && req.session.user) return next();

  req.session.returnTo = req.originalUrl;
  res.redirect('/login');
}

module.exports = { requireAuth };
