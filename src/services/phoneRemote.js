import { getDatabase, ref, onChildAdded, onValue, onDisconnect, push, remove, set, serverTimestamp } from 'firebase/database';

export const actions = ['nextServer','play','pause','toggle','forward','rewind','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter','home','back','search','queue','games','watch','disconnect'];
const encode = value => new TextEncoder().encode(value);
const hex = bytes => Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2,'0')).join('');
export const newSecret = () => hex(crypto.getRandomValues(new Uint8Array(24)));
export const validSecret = value => typeof value === 'string' && /^[a-f0-9]{48}$/.test(value);

export async function pair(secret, receive, status, error) {
  if (!validSecret(secret)) throw Error('Invalid pairing link');
  const key = await crypto.subtle.importKey('raw', encode(secret), {name:'HMAC',hash:'SHA-256'}, false, ['sign','verify']);
  const id = hex(await crypto.subtle.digest('SHA-256',encode(secret)));
  const root = 'movie_app/remotes/' + id;
  const db = getDatabase();
  const commands = ref(db, root + '/commands');
  const signal = ref(db, root + '/online');
  const stops = [];
  let closed = false;
  const sign = async text => hex(await crypto.subtle.sign('HMAC',key,encode(text)));
  const verify = async (text,mac) => typeof mac === 'string' && /^[a-f0-9]{64}$/.test(mac) &&
    crypto.subtle.verify('HMAC', key, Uint8Array.from(mac.match(/../g), v => parseInt(v,16)), encode(text));
  let offset = 0;
  stops.push(onValue(ref(db,'.info/serverTimeOffset'),snap => {offset = snap.val() || 0;}));
  if (receive) {
    const room = ref(db,root);
    let last = 0;
    stops.push(onValue(ref(db,'.info/connected'), async snap => {
      status(!!snap.val());
      if (!snap.val()) return;
      try {
        await onDisconnect(room).remove();
        if (!closed) await set(signal, {at: serverTimestamp(),mac: await sign('online')});
      } catch (_) { error(); }
    }));
    let chain = Promise.resolve();
    stops.push(onChildAdded(commands, snap => {
      chain = chain.then(async () => {
        const packet = snap.val();
        if (!packet || typeof packet.body !== 'string' || packet.body.length > 800 ||
            !await verify(packet.body, packet.mac)) return;
        const {action,value,time} = JSON.parse(packet.body);
        if (closed || !actions.includes(action) || !Number.isFinite(time) || time <= last ||
            Math.abs(Date.now()+offset-time)>15000 || typeof value !== 'string') return;
        last = time;
        receive(action,value);
        await remove(snap.ref);
      }).catch(error);
      return chain;
    },error));
    stops.push(() => remove(room).catch(() => {}));
  } else {
    let online = false, connected = false;
    stops.push(onValue(ref(db,'.info/connected'), s => { connected = !!s.val(); status(online && connected); }));
    stops.push(onValue(signal, async snap => {
      online = !!snap.val() && await verify('online',snap.val().mac);
      if (!closed) status(online && connected);
    },error));
  }
  let sent = 0;
  return {
    close() { closed = true; stops.forEach(stop => stop()); },
    async send(action,value='') {
      if (closed || !actions.includes(action)) return;
      sent = Math.max(sent+1, Date.now()+offset);
      const body = JSON.stringify({action,value:String(value).slice(0,160),time:sent});
      const mac = await sign(body);
      if (!closed) await push(commands,{body,mac});
    },
  };
}
