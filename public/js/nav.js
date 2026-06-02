(async function () {
  const currentPath = window.location.pathname;
  const nav = document.getElementById('main-nav');
  if (!nav) return;

  let user = null;
  try {
    const res = await fetch('/api/me', { redirect: 'manual' });
    if (res.ok) user = await res.json();
  } catch { /* network error */ }

  const isAdmin = user && Array.isArray(user.roles) && user.roles.includes('Admin');
  const roleLabel = user ? user.roles.join(', ') : '';
  const displayName = user ? user.name : '';

  function active(path) {
    return currentPath === path ? 'active' : '';
  }

  nav.innerHTML = `
    <div class="demo-banner">
      &#9670; Demo Mode &mdash; Fork this repo to use for your own organization
      <a href="https://github.com/mashalmalik/ai-docs-review-tool" target="_blank" rel="noopener">View on GitHub</a>
    </div>
    <header class="navbar">
      <div class="logo">&#9670; <span>AI Docs</span> Review</div>
      <nav>
        <a href="/"                   class="${active('/')}">Submit Request</a>
        <a href="/my-requests"        class="${active('/my-requests')}">My Requests</a>
        <a href="/reviewer-dashboard" class="${active('/reviewer-dashboard')}">Reviewer Dashboard</a>
        <a href="/documents"          class="${active('/documents')}">Documents</a>
        <a href="/change-log"         class="${active('/change-log')}">Change Log</a>
        ${isAdmin ? `<a href="/admin" class="${active('/admin')}" style="color:var(--accent);">&#9881; Admin</a>` : ''}
      </nav>
      <div class="nav-user">
        ${displayName ? `<span class="nav-user-name" title="${roleLabel}">${displayName}</span>` : ''}
        <a href="/logout" class="nav-signout-btn">Sign out</a>
      </div>
    </header>
  `;
})();
