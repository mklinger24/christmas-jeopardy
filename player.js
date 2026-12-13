/* ============================== PLAYER ============================== */
function startPlayer(){
  $('#player').style.display = 'block';
  const P = { pid: ls.get('xj-pid', null) || 'p' + rid(10), name: ls.get('xj-name', ''), code: (params.get('join') || '').toUpperCase().replace(/[^A-Z]/g, '') };
  ls.set('xj-pid', P.pid);
  // "Correct answer!" / "Wrong answer!" pop-up shown when the host reveals the answer
  const POP_IMG = { right: 'correct.jpg?v=2', wrong: 'wrong.jpg?v=1' };   // bump ?v= when a picture is replaced
  try { for (const src of Object.values(POP_IMG)) (new Image()).src = src } catch(e){}   // load early so they appear instantly
  let popKey = '', popT = null;
  function hidePop(){ clearTimeout(popT); const e = $('#wrongpop'); if (e) e.remove() }
  function resultPop(v){
    if (v.mine == null) return hidePop();   // no answer: no picture
    const right = !!v.ok;
    const k = v.phase + '|' + (v.clue ? v.clue.key : '') + '|' + right; if (popKey === k) return; popKey = k;
    hidePop();
    const el = document.createElement('div'); el.id = 'wrongpop'; el.setAttribute('role', 'alert');
    el.innerHTML = `<img src="${right ? POP_IMG.right : POP_IMG.wrong}" alt="${right ? 'Correct answer!' : 'Wrong answer!'}"><p>Tap anywhere to close</p>`;
    el.addEventListener('click', hidePop); document.body.appendChild(el);
    try { navigator.vibrate && navigator.vibrate(right ? [60] : [120, 60, 120]) } catch(e){}
    popT = setTimeout(hidePop, 6000) }
  let peer = null, conn = null, st = null, lastKey = '', retryT = null, slowT = null, stallT = null, endLocal = 0, kicked = false;
  const main = $('#pmain'), net = t => { $('#pnet').textContent = t };

  function joinForm(msg){
    lastKey = 'join';
    main.innerHTML = `<h2>Join the game</h2><p class="lab">Christmas Jeopardy</p>
      <form id="jf" style="display:flex;flex-direction:column;gap:12px">
        <input id="jn" maxlength="20" placeholder="Your name" autocomplete="nickname" value="${esc(P.name)}">
        <input id="jc" maxlength="6" placeholder="Game code" autocapitalize="characters" value="${esc(P.code)}">
        <button class="pri" type="submit">Join</button></form><p class="stat">${esc(msg || '')}</p>`;
    $('#jf').addEventListener('submit', e => { e.preventDefault();
      const n = $('#jn').value.trim(), c = $('#jc').value.toUpperCase().replace(/[^A-Z]/g, '');
      if (!n || !c){ main.querySelector('.stat').textContent = 'Enter your name and the code on the TV.'; return }
      P.name = n.slice(0, 20); P.code = c; kicked = false; ls.set('xj-name', P.name);
      try { history.replaceState(null, '', '?join=' + c) } catch(err){}
      main.innerHTML = '<h2>Connecting…</h2><p class="stat">Finding the game on the TV.</p>'; connect() }) }

  async function connect(){
    clearTimeout(retryT); clearTimeout(slowT); clearTimeout(stallT);
    if (typeof Peer === 'undefined'){ net('Could not load the connection library. Check your internet and reload.'); return }
    conn = null; try { peer && peer.destroy() } catch(e){}
    const opts = await peerOpts(); if (kicked) return;
    const p = peer = new Peer(opts);
    // if the link hasn't opened, say so instead of hanging, then start over
    slowT = setTimeout(() => { if (!(conn && conn.open)) net('Still connecting… If this keeps up, try switching between Wi-Fi and cellular data.') }, 12000);
    stallT = setTimeout(() => { if (!(conn && conn.open) && !kicked){ net('Trying again…'); connect() } }, 30000);
    p.on('open', () => {
      if (p !== peer) return;
      const c = conn = p.connect(PREFIX + P.code, { reliable: true });
      c.on('open', () => { if (c !== conn) return; clearTimeout(slowT); clearTimeout(stallT); net('Connected'); c.send({ t: 'hello', pid: P.pid, name: P.name }) });
      c.on('data', d => { if (c !== conn) return; if (d && d.t === 'kicked') return removed(); onState(d) });
      c.on('close', () => { if (kicked || c !== conn) return; net('Lost connection — reconnecting…'); retry() });
      c.on('error', () => { if (c === conn) retry() }) });
    p.on('error', e => { if (kicked || p !== peer) return; net(e.type === 'peer-unavailable' ? `Can't find game ${P.code} yet — retrying…` : 'Connection trouble — retrying…'); retry() }) }
  function retry(){ if (kicked) return; clearTimeout(retryT); retryT = setTimeout(connect, 3000) }
  function removed(){
    kicked = true; clearTimeout(retryT); clearTimeout(slowT); clearTimeout(stallT); P.code = ''; st = null;
    try { peer && peer.destroy() } catch(e){}
    try { history.replaceState(null, '', location.pathname) } catch(e){}
    $('#pname').textContent = 'Christmas Jeopardy'; $('#pscore').textContent = ''; $('#prank').textContent = ''; net('');
    joinForm('The host removed you from the game. To join again, scan the new code on the TV.') }
  function send(m){ if (conn && conn.open){ conn.send({ ...m, pid: P.pid }); return true } net('Not connected — reconnecting…'); return false }

  function onState(v){
    if (!v || v.t !== 'state') return; st = v;
    $('#pname').textContent = v.name; $('#pscore').textContent = fmt(v.score); $('#prank').textContent = v.count ? `#${v.rank} of ${v.count} ·` : '';
    if (v.left != null) endLocal = Date.now() + v.left;
    const reveal = v.phase === 'reveal' || v.phase === 'final-reveal' || v.phase === 'end';
    const k = v.phase + '|' + (v.clue ? v.clue.key : '') + (reveal ? '|' + v.ok + v.mine + v.score : '') + (v.phase === 'board' || v.phase === 'lobby' ? '|' + v.last + v.score : '');
    if (k !== lastKey){ lastKey = k; draw(v) } else status(v) }
  function draw(v){
    const c = v.clue, ph = v.phase;
    if (ph !== 'reveal' && ph !== 'final-reveal') hidePop();
    if (ph === 'welcome'){
      main.innerHTML = `<h2>Welcome, ${esc(v.name)}!</h2><p class="lab">The rules are on the TV</p>
        <div class="pq">When a clue appears, type your answer here and tap <b>Lock it in</b>. Right answers win the points; wrong answers get 0. Answers are revealed on the TV.</div>
        <p class="stat">Keep this page open, and stay on the Wi-Fi.</p>` }
    else if (ph === 'lobby' || ph === 'board'){
      const l = v.last;
      main.innerHTML = `<h2>You're in, ${esc(v.name)}!</h2><p class="lab">Eyes on the TV</p>
        ${l != null ? `<div class="big ${l > 0 ? 'ok' : l < 0 ? 'no' : ''}">${l > 0 ? '+' : ''}${fmt(l)}</div><p class="stat">on the last clue</p>` : '<p class="stat">The next clue will pop up here.</p>'}` }
    else if (ph === 'clue' || ph === 'final-clue'){
      main.innerHTML = `<p class="lab">${esc(c.cat)}${c.val ? ' · $' + c.val : ''} <span class="ptime" id="pt"></span></p>${c.bonus ? '<div class="bonus" style="align-self:flex-start">Christmas Bonus · double points</div>' : ''}
        ${c.img ? `<img class="pimg" src="${esc(c.img)}" alt="Picture clue">` : ''}<div class="pq">${esc(c.q)}</div>
        <form id="af" style="display:flex;flex-direction:column;gap:12px"><input id="ai" maxlength="80" placeholder="Your answer" autocomplete="off" autocorrect="off" value="${esc(v.mine || '')}">
        <button class="pri" type="submit">Lock it in</button></form><p class="stat" id="as"></p>`;
      $('#af').addEventListener('submit', e => { e.preventDefault(); const t = $('#ai').value.trim(); if (!t) return;
        if (send({ t: 'answer', text: t })){ $('#as').textContent = 'Sending…'; $('#ai').blur() } });
      status(v) }
    else if (ph === 'locked' || ph === 'final-locked'){
      main.innerHTML = `<p class="lab">${esc(c.cat)}</p><div class="big">Answers locked</div>
        <p class="stat">Eyes on the TV — the host will reveal the answer.</p>
        ${c.img ? `<img class="pimg" src="${esc(c.img)}" alt="Picture clue">` : ''}<div class="pq">${esc(c.q)}</div><p class="stat">${v.mine != null ? 'Your answer: ' + esc(v.mine) : "You didn't answer this one."}</p>` }
    else if (ph === 'reveal' || ph === 'final-reveal'){
      const fin = ph === 'final-reveal';
      const verdict = v.mine == null ? '<div class="big">No answer</div>' : v.ok ? `<div class="big ok">Correct!</div>` : `<div class="big no">Not this time</div>`;
      const worth = fin ? (v.wager != null ? ` (${v.ok ? '+' : '−'}${fmt(v.wager)} when scored)` : '') : c.practice ? 'Practice only · no points' : (v.mine != null && v.ok ? ` (+${fmt(c.val)} when scored)` : '');
      main.innerHTML = `<p class="lab">${esc(c.cat)}</p>${verdict}<p class="stat">${esc(worth)}</p>
        <div class="pq"><span class="lab">Answer</span><br>${esc(v.answer)}</div>${v.mine != null ? `<p class="stat">You said: ${esc(v.mine)}</p>` : ''}`;
      resultPop(v) }
    else if (ph === 'final-wager'){
      main.innerHTML = `<h2>Final round</h2><p class="lab">Category</p><div class="pq">${esc(c.cat)}</div>
        <p class="stat">You have ${fmt(v.score)}. Wager anywhere from 0 to ${fmt(v.max)}.</p>
        <form id="wf" style="display:flex;flex-direction:column;gap:12px"><input id="wi" type="number" inputmode="numeric" min="0" max="${v.max}" step="100" placeholder="Your wager" value="${v.wager ?? ''}">
        <button class="gold" type="submit">Lock in wager</button></form><p class="stat" id="ws"></p>`;
      $('#wf').addEventListener('submit', e => { e.preventDefault(); const w = Math.round(Number($('#wi').value)); if (!(w >= 0)) return;
        if (send({ t: 'wager', amount: w })){ $('#ws').textContent = 'Sending…'; $('#wi').blur() } });
      status(v) }
    else if (ph === 'end'){
      main.innerHTML = `<h2>Merry Christmas!</h2><div class="big">${fmt(v.score)}</div><p class="stat">Final score · you placed #${v.rank} of ${v.count}${v.last != null ? ` · final clue ${v.last > 0 ? '+' : ''}${fmt(v.last)}` : ''}</p>` } }
  function status(v){
    const as = $('#as'), ws = $('#ws');
    if (as) as.textContent = v.mine != null ? `Locked in: "${v.mine}" — you can change it until answers lock.` : '';
    if (ws) ws.textContent = v.wager != null ? `Wager locked: ${fmt(v.wager)}. You can change it until the clue appears.` : '' }
  setInterval(() => { const t = $('#pt'); if (t && st && (st.phase === 'clue' || st.phase === 'final-clue')) t.textContent = '· ' + Math.max(0, Math.ceil((endLocal - Date.now()) / 1000)) + 's' }, 250);

  if (P.name && P.code){ main.innerHTML = '<h2>Connecting…</h2><p class="stat">Finding the game on the TV.</p>'; connect() } else joinForm() }
