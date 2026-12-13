/* ============================== HOST ============================== */
function startHost(){
  $('#host').style.display = 'flex';
  // saved clue edits are used only if they were made from the current set of default clues
  let G = (() => { const g = ls.get('xj-clues', null); return g && g.version === DEFAULT_GAME.version ? g : DEFAULT_GAME })();
  const fresh = () => ({ code: rid(4), players: {}, round: 0, used: {}, bonus: [], phase: 'lobby', back: null, cur: null,
    answers: {}, marks: {}, wagers: {}, endsAt: 0, last: {}, settings: { secs: 30, penalty: false } });
  let S = ls.get('xj-host', null) || fresh();
  let peer = null, adjusting = false, autoT = null, showSB = false;
  const conns = new Map();
  const save = () => ls.set('xj-host', S);
  const R = () => G.rounds[S.round];
  const key = (r, c, i) => `${r}-${c}-${i}`;
  const PR = () => G.practice || DEFAULT_GAME.practice;
  const isFinal = () => S.phase.startsWith('final') || S.phase === 'end';
  const isPractice = () => !isFinal() && !!(S.cur && S.cur.p);
  const curClue = () => isFinal() ? G.final : isPractice() ? PR() : G.rounds[S.cur.r].cats[S.cur.c].clues[S.cur.i];
  const curKey = () => isFinal() ? 'final' : isPractice() ? 'practice' : key(S.cur.r, S.cur.c, S.cur.i);
  const curCat = () => isFinal() ? G.final.cat : isPractice() ? PR().cat : G.rounds[S.cur.r].cats[S.cur.c].name;
  const isBonus = () => !!S.cur && !isPractice() && S.bonus.includes(key(S.cur.r, S.cur.c, S.cur.i));
  const curValue = () => isPractice() ? 0 : G.rounds[S.cur.r].values[S.cur.i] * (isBonus() ? 2 : 1);
  const online = pid => { const c = conns.get(pid); return !!(c && c.open) };
  const ranked = () => Object.entries(S.players).map(([pid, p]) => ({pid, ...p})).sort((a, b) => b.score - a.score);
  const maxWager = p => Math.max(p.score, 500);
  const roundDone = () => R().cats.every((c, ci) => c.clues.every((_, i) => S.used[key(S.round, ci, i)]));
  const joinURL = () => location.origin + location.pathname + '?join=' + S.code;

  function pickBonus(r){
    const rd = G.rounds[r], opts = [];
    rd.cats.forEach((c, ci) => c.clues.forEach((_, i) => { if (i > 0) opts.push(key(r, ci, i)) }));
    opts.sort(() => Math.random() - .5); return opts.slice(0, rd.bonus || 0) }

  function commit(){ save(); render(); broadcast() }
  function startRound(r){
    // keep each round's hidden bonus tiles, so switching back and forth doesn't move them
    S.bonusBy = S.bonusBy || {}; if (!S.bonusBy[r]) S.bonusBy[r] = pickBonus(r);
    clearTimeout(autoT); S.round = r; S.bonus = S.bonusBy[r]; S.cur = null; S.answers = {}; S.marks = {}; S.back = null;
    S.phase = 'board'; S.last = {}; showSB = false; commit() }
  function openClue(c, i){ S.cur = { r: S.round, c, i }; S.answers = {}; S.marks = {}; S.phase = 'clue'; S.endsAt = Date.now() + S.settings.secs*1000; commit() }
  // time's up (or host locks): answers freeze, but nothing is shown until the host reveals
  function closeAnswers(){
    clearTimeout(autoT);
    if (S.phase !== 'clue' && S.phase !== 'final-clue') return;
    const clue = curClue(); S.marks = {};
    for (const [pid, t] of Object.entries(S.answers)) S.marks[pid] = matches(t, clue);
    S.phase = S.phase === 'clue' ? 'locked' : 'final-locked'; commit() }
  function revealAnswer(){
    if (S.phase !== 'locked' && S.phase !== 'final-locked') return;
    S.phase = S.phase === 'locked' ? 'reveal' : 'final-reveal'; commit() }
  function openPractice(){ S.cur = { p: true }; S.answers = {}; S.marks = {}; S.phase = 'clue'; S.endsAt = Date.now() + S.settings.secs*1000; commit() }
  function practiceDone(){ clearTimeout(autoT); S.cur = null; S.answers = {}; S.marks = {}; S.phase = 'lobby'; commit() }
  function scoreClue(){
    const v = curValue(); S.last = {};
    for (const pid of Object.keys(S.players)){
      if (S.answers[pid] == null) continue;
      const d = S.marks[pid] ? v : 0;
      S.players[pid].score += d; S.last[pid] = d }
    S.used[key(S.cur.r, S.cur.c, S.cur.i)] = 1; S.cur = null; S.phase = 'board'; commit() }
  function skipClue(){ if (isPractice()) return practiceDone(); S.used[key(S.cur.r, S.cur.c, S.cur.i)] = 1; S.cur = null; S.last = {}; S.phase = 'board'; commit() }
  function scoreFinal(){
    S.last = {};
    for (const [pid, p] of Object.entries(S.players)){
      if (S.wagers[pid] == null) continue;
      const d = S.marks[pid] ? S.wagers[pid] : -S.wagers[pid];
      p.score += d; S.last[pid] = d }
    S.phase = 'end'; commit() }
  function checkAll(){
    const on = Object.keys(S.players).filter(online);
    if (on.length && on.every(pid => S.answers[pid] != null)){ clearTimeout(autoT); autoT = setTimeout(closeAnswers, 900) } }

  // ---- networking ----
  function setNet(cls, txt){ const n = $('#hnet'); n.className = 'net ' + cls; n.innerHTML = '<b></b>' + esc(txt) }
  async function startPeer(){
    if (typeof Peer === 'undefined'){ setNet('err', 'phone link unavailable (offline?)'); return }
    try { peer && peer.destroy() } catch(e){}
    const opts = await peerOpts();
    peer = new Peer(PREFIX + S.code, opts);
    peer.on('open', () => setNet('on', 'phones can join · code ' + S.code));
    peer.on('disconnected', () => { setNet('err', 'reconnecting…'); try { peer.reconnect() } catch(e){} });
    peer.on('error', e => {
      if (e.type === 'unavailable-id'){ setNet('err', 'waiting for code ' + S.code + '…'); setTimeout(startPeer, 4000) }
      else if (e.type === 'network' || e.type === 'server-error' || e.type === 'socket-error'){ setNet('err', 'connection trouble, retrying…'); setTimeout(startPeer, 5000) }
    });
    peer.on('connection', conn => {
      conn.on('data', d => onMsg(conn, d));
      conn.on('close', () => { if (conns.get(conn.pid) === conn){ conns.delete(conn.pid); renderScores(); if (S.phase === 'lobby') render() } });
    });
  }
  function onMsg(conn, d){
    if (!d || typeof d !== 'object') return;
    const pid = String(d.pid || '').slice(0, 40); if (!pid) return;
    if (d.t === 'hello'){
      const name = String(d.name || '').trim().slice(0, 20) || 'Player';
      let p = S.players[pid];
      if (!p){ if (Object.keys(S.players).length >= 60) return; p = S.players[pid] = { name, score: 0 } } else p.name = name;
      const old = conns.get(pid); if (old && old !== conn) try { old.close() } catch(e){}
      conn.pid = pid; conns.set(pid, conn); save(); render(); sendTo(pid); return }
    if (!S.players[pid] || conns.get(pid) !== conn) return;
    if (d.t === 'answer' && (S.phase === 'clue' || S.phase === 'final-clue')){
      if (S.phase === 'final-clue' && S.wagers[pid] == null) S.wagers[pid] = 0;
      S.answers[pid] = String(d.text || '').trim().slice(0, 80); save(); render(); sendTo(pid); checkAll() }
    if (d.t === 'wager' && S.phase === 'final-wager'){
      const p = S.players[pid]; let w = Math.round(Number(d.amount) || 0);
      S.wagers[pid] = Math.max(0, Math.min(w, maxWager(p))); save(); render(); sendTo(pid) }
  }
  // rank: tied players share a place, same as the TV scoreboard
  function view(pid){
    const p = S.players[pid], rk = ranked();
    const v = { t: 'state', phase: S.phase, name: p.name, score: p.score, rank: 1 + rk.filter(x => x.score > p.score).length, count: rk.length, last: S.last[pid] ?? null };
    if (S.phase === 'clue' || S.phase === 'locked' || S.phase === 'reveal'){ const c = curClue(); v.clue = { key: curKey(), cat: curCat(), val: curValue(), q: c.q, img: c.img || '', bonus: isBonus(), practice: isPractice() } }
    if (isFinal()){ v.clue = { key: 'final', cat: G.final.cat, val: 0, q: S.phase === 'final-wager' ? '' : G.final.q }; v.wager = S.wagers[pid] ?? null; v.max = maxWager(p) }
    if (S.phase === 'clue' || S.phase === 'final-clue'){ v.left = Math.max(0, S.endsAt - Date.now()); v.mine = S.answers[pid] ?? null }
    if (S.phase === 'locked' || S.phase === 'final-locked') v.mine = S.answers[pid] ?? null;
    if (S.phase === 'reveal' || S.phase === 'final-reveal'){ v.answer = curClue().a; v.mine = S.answers[pid] ?? null; v.ok = !!S.marks[pid] }
    return v }
  // tell the phone it was removed (so it stops auto-reconnecting), then drop the connection
  function kick(pid){ const c = conns.get(pid); conns.delete(pid);
    if (c){ try { c.open && c.send({ t: 'kicked' }) } catch(e){} setTimeout(() => { try { c.close() } catch(e){} }, 400) } }
  function sendTo(pid){ const c = conns.get(pid); if (c && c.open) try { c.send(view(pid)) } catch(e){} }
  function broadcast(){ for (const pid of conns.keys()) if (S.players[pid]) sendTo(pid) }

  // ---- rendering ----
  function render(){
    $('#htitle').textContent = G.title || 'Christmas Jeopardy';
    $('#hround').textContent = isPractice() ? 'Practice question' : (S.phase === 'lobby' || S.phase === 'welcome') ? '' : isFinal() ? 'Final round' : R().name;
    $('#sbbtn').textContent = showSB ? 'Back to the game' : 'Scoreboard';
    const rb = $('#rndbtn'), inR2 = S.round >= 1 && !['lobby', 'welcome'].includes(S.phase);
    rb.style.display = G.rounds.length > 1 && !isFinal() ? '' : 'none';
    rb.textContent = inR2 ? 'Back to Round 1' : 'Go to Round 2';
    const st = $('#stage'), ph = S.phase;
    if (showSB) st.innerHTML = scoreboardHTML();
    else if (ph === 'lobby') st.innerHTML = lobbyHTML();
    else if (ph === 'welcome') st.innerHTML = welcomeHTML();
    else if (ph === 'board') st.innerHTML = boardHTML();
    else if (ph === 'clue' || ph === 'final-clue') st.innerHTML = clueHTML();
    else if (ph === 'locked' || ph === 'final-locked') st.innerHTML = lockedHTML();
    else if (ph === 'reveal' || ph === 'final-reveal') st.innerHTML = revealHTML();
    else if (ph === 'final-wager') st.innerHTML = wagerHTML();
    else if (ph === 'end') st.innerHTML = endHTML();
    if (ph === 'lobby' && !showSB) drawQR();
    tick(); renderScores() }
  function scoreboardHTML(){
    const r = ranked(); if (!r.length) return `<div class="sb"><h2>Scoreboard</h2><p style="color:var(--mut)">No players yet.</p></div>`;
    const cols = r.length > 8 ? 2 : 1, rows = Math.ceil(r.length / cols);
    let rank = 0, prev = null;
    const rowsH = r.map((p, k) => { if (p.score !== prev){ rank = k + 1; prev = p.score }
      const d = S.last[p.pid];
      const dl = d == null ? '<span class="dl"></span>' : `<span class="dl${d ? '' : ' zero'}">${d > 0 ? '+' : ''}${fmt(d)}</span>`;
      return `<div class="sbr${rank === 1 && p.score > 0 ? ' top' : ''}${online(p.pid) ? '' : ' off'}"><span class="rk">#${rank}</span><span class="nm">${esc(p.name)}</span>${dl}<b class="${p.score < 0 ? 'neg' : ''}">${fmt(p.score)}</b></div>` }).join('');
    return `<div class="sb"><h2>Scoreboard</h2><div class="sbl" style="grid-template-columns:repeat(${cols},minmax(0,1fr));grid-template-rows:repeat(${rows},auto)">${rowsH}</div>
      <div class="row"><button class="gold" data-act="sb">Back to the game</button></div></div>` }
  function welcomeHTML(){
    const started = Object.keys(S.used).length || S.round > 0 || S.back;
    const rules = [
      `<b>Join on your phone.</b> Scan the QR code on the join screen and type your name. Keep that page open all game.`,
      `<b>Everyone plays every clue.</b> Each clue pops up on the TV and on your phone at the same time, so no buzzers and no racing.`,
      `<b>Type your answer and tap “Lock it in.”</b> You can change it until the ${S.settings.secs}-second timer runs out.`,
      `<b>Just the answer.</b> No need to say “What is…” and small spelling slips are OK.`,
      `<b>Answers stay secret</b> until we reveal them on the TV. The host's ruling is final!`,
      `<b>Right answer: you win the clue's points. Wrong or blank: 0.</b> You never lose points on a clue.`,
      `<b>Watch for hidden Christmas Bonus tiles</b> worth double, and Round 2 doubles every value.`,
      `<b>Final round:</b> wager up to your score (or 500 if you're lower). Right adds your wager, wrong takes it away.`
    ].map((t, k) => `<li><span class="n">${k + 1}</span><span>${t}</span></li>`).join('');
    return `<div class="wel"><img src="hosts.jpg" alt="Your hosts for Christmas Jeopardy, dressed as Santa and an elf, holding microphones">
      <div><h2>Welcome to ${esc(G.title || 'Christmas Jeopardy')}!</h2>
      <p class="hi">Ho ho ho! Your hosts are ready, so grab your phone, get comfy, and let's find out who knows Christmas best.</p>
      <ul class="rules">${rules}</ul>
      <div class="row" style="justify-content:flex-start"><button class="gold" data-act="practice">Try a practice question</button>${started ? `<button class="pri" data-act="resume">Back to the game</button>` : `<button class="pri" data-act="start">Start the game</button>`}<button data-act="tolobby">Join screen</button></div></div></div>` }
  function picHTML(c, small){ return c && c.img ? `<img class="qimg${small ? ' small' : ''}" src="${esc(c.img)}" alt="Picture clue">` : '' }
  function metaHTML(){
    if (isFinal()) return `<span>Final · ${esc(G.final.cat)}</span>`;
    if (isPractice()) return `<span>${esc(PR().cat)}</span><span>Just for practice · no points</span>`;
    return `<span>${esc(curCat())}</span><span>$${curValue()}</span>` }
  function lockedHTML(){
    const fin = S.phase === 'final-locked', n = Object.keys(S.answers).length, tot = Object.keys(S.players).length;
    return `<div class="cs"><div class="meta">${metaHTML()}</div>
      ${picHTML(curClue())}<div class="q${curClue().img ? ' withimg' : ''}">${esc(curClue().q)}</div>
      <div class="lockmsg">Answers are locked in!</div>
      <div style="color:var(--mut)">${n} of ${tot} answered</div>${whoHTML()}
      <div class="row"><button class="pri" data-act="reveal">Reveal the answer</button>${fin ? '' : `<button data-act="skip">${isPractice() ? 'End practice' : 'Skip clue'}</button>`}</div></div>` }
  function lobbyHTML(){
    const chips = ranked().map(p => `<span style="${online(p.pid) ? '' : 'opacity:.45'}">${esc(p.name)}</span>`).join('') || '<span style="opacity:.5">Waiting for players…</span>';
    const fileWarn = location.protocol === 'file:' ? `<p class="warn">This file is open from your computer, so phones can't reach it. Put it online first (any free static host), then open that link on the TV.</p>` : '';
    const started = Object.keys(S.used).length || S.round > 0 || S.back;
    return `<div class="lobby"><img class="lobpic" src="hosts.jpg" alt="Your hosts for Christmas Jeopardy, dressed as Santa and an elf, holding microphones"><div>
      <h2>${esc(G.title || 'Christmas Jeopardy')}</h2>
      <p>Scan the code with your phone camera and type your name. Everyone answers every clue on their phone — no buzzers, no shouting (well, a little shouting).</p>
      ${fileWarn}<div class="chips">${chips}</div>
      <div class="row" style="justify-content:flex-start"><button class="gold" data-act="welcome">Welcome &amp; rules</button><button data-act="practice">Try a practice question</button>${started ? `<button class="pri" data-act="resume">Back to the game</button>` : `<button class="pri" data-act="start">Start the game</button>`}</div>
      <div class="row" style="justify-content:flex-start;margin-top:14px"><button data-act="scores">${adjusting ? 'Done removing' : 'Remove a player'}</button><button data-act="resetall">Reset everything</button></div>
    </div><div class="qrbox"><div id="qr"></div><div class="code">${esc(S.code)}</div><div class="url">${esc(joinURL())}</div></div></div>` }
  function drawQR(){ const el = $('#qr'); if (!el || typeof QRCode === 'undefined') return; el.innerHTML = '';
    new QRCode(el, { text: joinURL(), width: 512, height: 512, colorDark: '#0b3b2e', colorLight: '#ffffff', correctLevel: QRCode.CorrectLevel.M }) }
  function boardHTML(){
    const rd = R(), lights = `<span class="lights" aria-hidden="true">${'<b></b>'.repeat(7)}</span>`;
    let h = rd.cats.map(c => `<div class="cat">${lights}<span>${esc(c.name)}</span></div>`).join('');
    for (let i = 0; i < 5; i++) rd.cats.forEach((c, ci) => {
      const used = S.used[key(S.round, ci, i)];
      h += `<button class="tile${used ? ' used' : ''}" data-act="tile" data-c="${ci}" data-i="${i}" aria-label="${esc(c.name)} for ${rd.values[i]}">${used ? '' : '$' + rd.values[i]}</button>` });
    if (roundDone()){
      const next = S.round + 1 < G.rounds.length;
      h += `<div class="over"><div class="card"><h2>${esc(rd.name)} is done!</h2><p>${esc(leaderLine())}</p>
        <div class="row">${next ? `<button class="pri" data-act="next">Start ${esc(G.rounds[S.round+1].name)}</button>` : ''}<button class="gold" data-act="final">Go to the final round</button></div></div></div>` }
    return `<div class="board">${h}</div>` }
  function leaderLine(){ const r = ranked(); return r.length ? `${r[0].name} leads with ${fmt(r[0].score)}.` : 'No players joined yet.' }
  function whoHTML(){ return `<div class="who">${ranked().map(p => `<span class="${S.answers[p.pid] != null ? 'in' : ''}">${esc(p.name)}</span>`).join('')}</div>` }
  function clueHTML(){
    const fin = S.phase === 'final-clue', c = curClue(); const n = Object.keys(S.answers).length, tot = Object.keys(S.players).length;
    return `<div class="cs"><div class="meta">${metaHTML()}</div>${!fin && isBonus() ? '<div class="bonus">Christmas Bonus · double points</div>' : ''}
      ${picHTML(c)}<div class="q${c.img ? ' withimg' : ''}">${esc(c.q)}</div><div class="timer"><i id="tbar"></i></div>
      <div style="color:var(--mut)">${n} of ${tot} answered · <span id="tleft"></span></div>${whoHTML()}
      <div class="row"><button class="gold" data-act="close">Lock answers now</button><button data-act="more">+15 seconds</button>${fin ? '' : `<button data-act="skip">${isPractice() ? 'End practice' : 'Skip clue'}</button>`}</div></div>` }
  function revealHTML(){
    const fin = S.phase === 'final-reveal', c = curClue();
    const rows = ranked().map(p => {
      const a = S.answers[p.pid], w = fin ? S.wagers[p.pid] : null;
      if (a == null) return `<div class="r none"><div class="t"><small>${esc(p.name)}${fin && w != null ? ' · wagered ' + fmt(w) : ''}</small><span>no answer</span></div></div>`;
      const ok = !!S.marks[p.pid];
      return `<div class="r ${ok ? 'ok' : 'no'}"><div class="t"><small>${esc(p.name)}${fin ? ' · wagered ' + fmt(w || 0) : ''}</small><span>${esc(a) || '(blank)'}</span></div><button data-act="mark" data-p="${esc(p.pid)}" aria-label="Toggle correct">${ok ? '✓' : '✗'}</button></div>` }).join('');
    const btns = fin ? '<button class="pri" data-act="scorefinal">Score the final</button>'
      : isPractice() ? '<button class="pri" data-act="practicedone">Done practicing · back to join screen</button>'
      : '<button class="pri" data-act="score">Award points &amp; back to board</button><button data-act="skip">Skip without scoring</button>';
    return `<div class="cs"><div class="meta">${metaHTML()}</div>
      ${picHTML(c, true)}<div class="q small">${esc(c.q)}</div><div class="ans">${esc(c.a)}</div>
      <div style="color:var(--mut);font-size:15px">${isPractice() ? 'Practice only · nobody gets points. ' : 'Right answers get the points, wrong answers get 0. '}Tap ✓ / ✗ to fix any marking first.</div>
      <div class="resp">${rows || '<p style="color:var(--mut)">No players yet.</p>'}</div>
      <div class="row">${btns}</div></div>` }
  function wagerHTML(){
    const n = Object.keys(S.wagers).length, tot = Object.keys(S.players).length;
    return `<div class="cs"><div class="meta"><span>Final round</span></div><div class="q">${esc(G.final.cat)}</div>
      <p style="font-size:clamp(18px,1.8vw,28px);color:var(--mut);margin:0">Make your wager on your phone — up to your score (or 500 if you're lower).</p>
      <div style="color:var(--mut)">${n} of ${tot} wagered</div><div class="who">${ranked().map(p => `<span class="${S.wagers[p.pid] != null ? 'in' : ''}">${esc(p.name)}</span>`).join('')}</div>
      <div class="row"><button class="gold" data-act="finalclue">Show the final clue</button></div></div>` }
  function endHTML(){
    const r = ranked(), top = [r[1], r[0], r[2]];
    const pod = top.map((p, k) => p ? `<div style="padding-top:${[50, 90, 30][k]}px">${esc(p.name)}<b>${fmt(p.score)}</b></div>` : '').join('');
    return `<div class="cs"><div class="q">Merry Christmas!</div><div class="ans">${r[0] ? esc(r[0].name) + ' wins' : ''}</div><div class="pod">${pod}</div>
      <div class="row"><button data-act="newgame">New game</button></div></div>` }
  function renderScores(){
    // the strip only appears while adjusting; the Scoreboard button is the room-facing view
    if (!adjusting){ $('#scores').innerHTML = ''; return }
    $('#scores').innerHTML = ranked().map(p => `<div class="sc${online(p.pid) ? '' : ' off'}"><span>${esc(p.name)}</span><b class="${p.score < 0 ? 'neg' : ''}">${fmt(p.score)}</b>${adjusting ?
      `<button data-act="adj" data-p="${esc(p.pid)}" data-d="-100">−100</button><button data-act="adj" data-p="${esc(p.pid)}" data-d="100">+100</button><button data-act="kick" data-p="${esc(p.pid)}" aria-label="Remove">✕</button>` : ''}</div>`).join('') }
  function tick(){
    if (S.phase !== 'clue' && S.phase !== 'final-clue') return;
    const left = Math.max(0, S.endsAt - Date.now()), tot = (S.phase === 'final-clue' ? 60 : S.settings.secs) * 1000;
    const b = $('#tbar'), t = $('#tleft');
    if (b) b.style.width = Math.min(100, left / tot * 100) + '%';
    if (t) t.textContent = Math.ceil(left / 1000) + 's left';
    if (left <= 0) closeAnswers() }
  setInterval(tick, 250);

  // ---- controls ----
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act;
    if (a === 'start'){ if (!Object.keys(S.players).length && !confirm('No phones have joined yet. Start anyway?')) return; startRound(0) }
    else if (a === 'resume'){ S.phase = S.back || 'board'; S.back = null; commit() }
    else if (a === 'welcome'){ showSB = false; S.phase = 'welcome'; commit() }
    else if (a === 'tolobby' || (a === 'lobby' && S.phase === 'welcome')){ showSB = false; S.phase = 'lobby'; commit() }
    else if (a === 'lobby'){ if (S.phase !== 'lobby'){ S.back = S.phase; S.phase = 'lobby'; commit() } }
    else if (a === 'tile') openClue(+b.dataset.c, +b.dataset.i);
    else if (a === 'close') closeAnswers();
    else if (a === 'reveal') revealAnswer();
    else if (a === 'sb'){ showSB = !showSB; render() }
    else if (a === 'practice'){ showSB = false; openPractice() }
    else if (a === 'practicedone') practiceDone();
    else if (a === 'more'){ S.endsAt = Math.max(S.endsAt, Date.now()) + 15000; commit() }
    else if (a === 'skip') skipClue();
    else if (a === 'mark'){ const p = b.dataset.p; S.marks[p] = !S.marks[p]; commit() }
    else if (a === 'score') scoreClue();
    else if (a === 'next') startRound(S.round + 1);
    else if (a === 'round'){
      const to = S.round >= 1 && !['lobby', 'welcome'].includes(S.phase) ? 0 : 1;
      const open = ['clue', 'locked', 'reveal'].includes(S.phase) && !isPractice();
      if (open && !confirm('A clue is still open. Leave it without scoring and go to ' + G.rounds[to].name + '?')) return;
      startRound(to) }
    else if (a === 'final'){ S.phase = 'final-wager'; S.wagers = {}; S.answers = {}; S.marks = {}; S.last = {}; commit() }
    else if (a === 'finalclue'){ S.phase = 'final-clue'; S.endsAt = Date.now() + 60000; S.answers = {}; commit() }
    else if (a === 'scorefinal') scoreFinal();
    else if (a === 'scores'){ adjusting = !adjusting; render() }
    else if (a === 'adj'){ const p = S.players[b.dataset.p]; if (p){ p.score += +b.dataset.d; commit() } }
    else if (a === 'kick'){ const p = S.players[b.dataset.p]; if (p && confirm('Remove ' + p.name + ' from the game?')){ kick(b.dataset.p); delete S.players[b.dataset.p]; commit() } }
    else if (a === 'resetall'){ if (confirm('Reset everything? This removes every player, clears all scores, and makes a new join code. Everyone will need to scan the new QR code.')){
      for (const pid of [...conns.keys()]) kick(pid);
      const set = S.settings; S = fresh(); S.settings = set; showSB = false; adjusting = false; commit(); startPeer() } }
    else if (a === 'newgame'){ if (confirm('Start a new game? Scores reset; players stay joined.')){ const keep = S.code, pl = S.players, set = S.settings;
      S = fresh(); S.code = keep; S.settings = set; for (const k in pl) S.players[k] = { name: pl[k].name, score: 0 }; commit() } }
    else if (a === 'setup'){ $('#cluejson').value = JSON.stringify(G, null, 2); $('#secs').value = String(S.settings.secs);$('#jsonerr').textContent = ''; $('#setup').style.display = 'flex' }
    else if (a === 'closesetup') $('#setup').style.display = 'none';
    else if (a === 'resetclues'){ $('#cluejson').value = JSON.stringify(DEFAULT_GAME, null, 2) }
    else if (a === 'savesetup'){
      S.settings.secs = +$('#secs').value || 30; S.settings.penalty = false;
      try { const g = JSON.parse($('#cluejson').value);
        if (!Array.isArray(g.rounds) || !g.rounds.length || !g.final) throw new Error('Needs "rounds" and "final".');
        g.rounds.forEach((r, ri) => { if (!Array.isArray(r.values) || r.values.length !== 5) throw new Error(`Round ${ri+1} needs 5 values.`);
          (r.cats || []).forEach(c => { if (!c.clues || c.clues.length !== 5) throw new Error(`"${c.name}" needs exactly 5 clues.`) }) });
        G = g; ls.set('xj-clues', g); $('#setup').style.display = 'none'; commit()
      } catch(err){ $('#jsonerr').textContent = 'Not saved: ' + err.message } }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') $('#setup').style.display = 'none' });
  if (S.round >= G.rounds.length) S.round = 0;
  render(); startPeer();
  window.addEventListener('load', () => { if (S.phase === 'lobby') drawQR() });
}
