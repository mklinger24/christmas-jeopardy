const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ls = {
  get(k, d){ try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d } catch(e){ return d } },
  set(k, v){ try { localStorage.setItem(k, JSON.stringify(v)) } catch(e){} },
  del(k){ try { localStorage.removeItem(k) } catch(e){} }
};
const params = new URLSearchParams(location.search);
const PREFIX = 'xmasjeop-';
/* Relay (TURN) so phones on cellular data can connect. Paste the Metered "TURN credentials" URL here,
   e.g. https://YOURAPP.metered.live/api/v1/turn/credentials?apiKey=XXXX  (free account at metered.ca) */
const TURN_URL = 'https://mklinger-xmas.metered.live/api/v1/turn/credentials?apiKey=ec689067755bd0f46d541a0381a4365b2f2e';
const STUN = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:global.stun.twilio.com:3478' }];
let iceCache = null;
async function peerOpts(){
  if (!iceCache){
    iceCache = STUN;
    if (TURN_URL) try {
      const r = await fetch(TURN_URL, { cache: 'no-store' }); const list = await r.json();
      if (Array.isArray(list) && list.length) iceCache = [...STUN, ...list];
    } catch(e){ iceCache = null }   // try again next time
  }
  return { debug: 0, config: { iceServers: iceCache || STUN } } }
const rid = n => Array.from({length:n}, () => 'BCDFGHJKLMNPQRSTVWXZ'[Math.floor(Math.random()*20)]).join('');
const fmt = n => (n < 0 ? '−' : '') + Math.abs(n).toLocaleString();

// snow
(() => { const box = $('#snow'); let h = '';
  for (let i = 0; i < 36; i++) { const z = Math.round(14 + Math.random()*16); h += `<i style="left:${Math.random()*100}%;width:${z}px;height:${z}px;animation-duration:${10+Math.random()*12}s;animation-delay:-${Math.random()*22}s;opacity:${.45+Math.random()*.45}"></i>` }
  box.innerHTML = h; })();

// answer checking
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/&/g, ' and ').replace(/[^a-z0-9 ]+/g, ' ')
  .replace(/^\s*(what|who|where|when)\s+(is|are|was|were)\s+/, ' ')
  .replace(/\b(the|a|an)\b/g, ' ').replace(/\s+/g, ' ').trim();
function lev(a, b){ const m = a.length, n = b.length; if (!m) return n; if (!n) return m;
  let p = Array.from({length:n+1}, (_, j) => j);
  for (let i = 1; i <= m; i++){ const c = [i]; for (let j = 1; j <= n; j++) c[j] = Math.min(p[j]+1, c[j-1]+1, p[j-1] + (a[i-1] === b[j-1] ? 0 : 1)); p = c }
  return p[n] }
function matches(text, clue){
  const t = norm(text); if (!t) return false;
  for (const acc of [clue.a, ...(clue.alt || [])]){
    const n = norm(acc); if (!n) continue;
    if (t === n) return true;
    if (n.length >= 4 && (' '+t+' ').includes(' '+n+' ')) return true;
    if (t.length >= 4 && n.includes(t) && t.length >= n.length * .5) return true;
    if (n.length >= 4 && lev(t, n) <= Math.floor(n.length / 5)) return true;
  }
  return false }
