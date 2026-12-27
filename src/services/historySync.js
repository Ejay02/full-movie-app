const prefix = 'ej-movie-continue-watching';
export function mergeHistory(previous, changes) {
  const items = {...previous};
  for (const item of Object.values(changes || {})) {
    if (!item || !/^(movie|tv)-[1-9]\d{0,9}$/.test(item.id) || !Number.isFinite(item.watchedAt)) continue;
    if (!item.removed && (item.id !== item.mediaType + '-' + item.mediaId || !['movie','tv'].includes(item.mediaType) || typeof item.title !== 'string')) continue;
    if (!items[item.id] || item.watchedAt > items[item.id].watchedAt) items[item.id] = item;
  }
  return items;
}

export function syncHistory(store, cloud, user) {
  const key = prefix + ':' + user;
  let history = {};
  try {
    const old = localStorage.getItem(prefix);
    history = mergeHistory({}, JSON.parse(localStorage.getItem(key) || old || '{}'));
    if (old) {
      localStorage.setItem(key, JSON.stringify(history));
      localStorage.removeItem(prefix);
    }
  } catch (_) { /* Memory-only session */ }
  function refresh() {
    try { localStorage.setItem(key, JSON.stringify(history)); } catch (_) { /* Storage unavailable */ }
    store.commit('RESTORE_HISTORY', Object.values(history).filter(x => !x.removed).sort((a,b) => b.watchedAt - a.watchedAt).slice(0,12));
  }
  refresh();
  let active = true;
  const send = item => cloud.saveHistory(user, item).catch(() => console.warn('Resume point stored locally'));
  let initial = true;
  const unsubscribe = cloud.subscribeHistory(user, remote => {
    if (!active) return;
    history = mergeHistory(history, remote);
    refresh();
    if (initial) {
      initial = false;
      for (const item of Object.values(history)) {
        if (!remote[item.id] || item.watchedAt > remote[item.id].watchedAt) send(item);
      }
    }
  });
  const stop = store.subscribe(({type, payload}, state) => {
    let changes = [];
    if (type === 'RECORD_CONTINUE_WATCHING') changes = state.continueWatching.slice(0,1);
    if (type === 'REMOVE_CONTINUE_WATCHING' || type === 'CLEAR_CONTINUE_WATCHING') {
      changes = Object.keys(history).filter(id => !history[id].removed && (type === 'CLEAR_CONTINUE_WATCHING' || payload === id))
        .map(id => ({id, watchedAt: Date.now(), removed:true}));
    }
    if (!changes.length) return;
    history = mergeHistory(history, changes);
    refresh();
    changes.forEach(send);
  });
  return () => { active = false; unsubscribe(); stop(); };
}
