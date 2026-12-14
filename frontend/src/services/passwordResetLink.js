// Never put reset credentials in query strings, storage, analytics or logs.
export function consumePasswordResetLink(location, history) {
  if (!location.hash.startsWith('#reset-password=')) return '';
  const match = /^#reset-password=([A-Za-z0-9_-]{43})$/.exec(location.hash);
  history.replaceState(null, '', location.pathname + location.search);
  return match ? match[1] : '';
}
