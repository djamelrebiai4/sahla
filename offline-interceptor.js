const originalFetch = window.fetch;
const originalXHR = window.XMLHttpRequest;

try {
  localStorage.setItem('user', JSON.stringify({ _id: 'offline_user', plan: 'pro_max', isPro: true, premium: true, role: 'pro', status: 'active' }));
  localStorage.setItem('token', 'offline_local_session');
} catch {}

function localApiPath(url) {
  const parsed = new URL(url, window.location.origin);
  const name = parsed.pathname.split('/').filter(Boolean).pop();
  if (!name) return null;
  if (/^teil[123]$/.test(name)) return `/data/${name}.json`;
  if (/^spteil[12]$/.test(name)) return `/data/${name}.json`;
  if (/^sprechenTeil[123]$/.test(name)) return `/data/${name}.json`;
  if (/^horen(satz)?$/.test(name) || name === 'horen') return `/data/${name}.json`;
  if (name === 'horensatz') return '/data/horensatz.json';
  if (name === 'schreiben') return '/data/schreiben.json';
  if (name === 'lesenThemen') return '/data/lesenThemen.json';
  if (name === 'notifications') return '/data/notifications.json';
  return null;
}

window.fetch = function(input, init) {
  let url = input instanceof Request ? input.url : String(input);
  if (url.includes('/api/')) {
    const local = localApiPath(url);
    if (url.includes('/api/users/') || url.includes('/api/notifications')) {
      return Promise.resolve(new Response(JSON.stringify(url.includes('/api/notifications') ? { notifications: [] } : { plan: 'pro_max', isPro: true, premium: true, role: 'pro', status: 'active' }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    }
    if (local) return originalFetch(local, { cache: 'no-store' });
  }
  if (url.includes('.mp3')) {
    const filename = decodeURIComponent(url.substring(url.lastIndexOf('/') + 1));
    return originalFetch(`/media/${filename}`, { cache: 'no-store' });
  }
  return input instanceof Request ? originalFetch(input, init) : originalFetch(url, init);
};

window.XMLHttpRequest = function() {
  const xhr = new originalXHR();
  const open = xhr.open;
  xhr.open = function(method, url, ...rest) {
    let finalUrl = url;
    if (typeof url === 'string' && url.includes('/api/')) {
      const local = localApiPath(url);
      if (local) finalUrl = local;
    } else if (typeof url === 'string' && url.includes('.mp3')) {
      finalUrl = `/media/${decodeURIComponent(url.substring(url.lastIndexOf('/') + 1))}`;
    }
    return open.call(xhr, method, finalUrl, ...rest);
  };
  return xhr;
};
