export function providerWatchUrl(type, id, season = 1, episode = 1) {
  if (!/^[1-9]\d{0,9}$/.test(String(id))) return '';
  if (type === 'movie') return `https://vixsrc.to/movie/${id}`;
  if (type === 'tv' && [season, episode].every(value => /^[1-9]\d{0,3}$/.test(String(value)))) {
    return `https://vixsrc.to/tv/${id}/${season}/${episode}`;
  }
  return '';
}

export function providerRoomUrl(type, id, season, episode) {
  const watchUrl = providerWatchUrl(type, id, season, episode);
  if (!watchUrl) return '';
  const url = new URL(new URL(watchUrl).pathname, 'https://vidlink.pro');
  url.searchParams.set('player', 'jw');
  return url.href;
}

export function playbackUrl(primary, alternate, origin) {
  const url = new URL(primary);
  if (alternate) {
    return new URL('/embed' + url.pathname, 'https://vidsrc.io');
  }
  if (origin) url.searchParams.set('fallback_url', new URL('/stream-failed.html', origin).href);
  return url;
}

export function failedEmbed(event, frame, origin) {
  return !!frame && event.source === frame.contentWindow && event.origin === origin &&
    event.data === 'stream-unavailable';
}

// Only remember a player after verified progress for this specific episode.
export function preferAlternate(playerUrl) {
  if (!playerUrl) return false;
  const path = new URL(playerUrl).pathname;
  try {
    const saved = localStorage.getItem('working-player:' + path);
    if (saved) return saved === 'alternate';
  } catch (_) { /* Private browsing */ }
  return path === '/tv/226174/1/13';
}

export function rememberPlayer(playerUrl, alternate) {
  if (!playerUrl) return;
  try {
    const key = 'working-player:' + new URL(playerUrl).pathname;
    const value = alternate ? 'alternate' : 'primary';
    if (localStorage.getItem(key) !== value) localStorage.setItem(key, value);
  } catch (_) { /* Private browsing */ }
}

export function nextEmbed(current, preferred, tried) {
  const candidates = current === null ? [preferred, !preferred] : [!current];
  return candidates.find(value => !tried.includes(value));
}

export function confirmedPosition(time, duration, target) {
  return Number.isFinite(time) && Number.isFinite(duration) && duration > 0 &&
    time >= Math.max(0, target - 3) && time <= duration + 1;
}

export function playerEvent(message) {
  if (message?.type !== 'PLAYER_EVENT' || !message.data) return null;
  const data = message.data;
  if (data.event) return data;
  const event = { playing:'timeupdate', paused:'pause', completed:'ended', seeked:'seeked' }[data.player_status];
  return { event, currentTime:data.player_progress, duration:data.player_duration };
}
