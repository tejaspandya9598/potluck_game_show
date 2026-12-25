(() => {
  const letter = (k) => 'ABCDEFGHI'[k];
  Host.game('snow', {
    html(v, app) {
      const plan = ['write', 'points', 'funny'].includes(v.step) && v.plan.length ? HK.panel('What each question is worth', `<div class="hsjp">${v.plan.map((q) => `<i class="${q.n === v.round ? 'now' : ''} m${q.mult}">${q.n}<b>x${q.mult}</b></i>`).join('')}</div>${HK.muted('The last question is always triple. One that has started keeps its value.')}`) : '';
      if (v.step === 'funny') return HK.say(v.say) + HK.panel('', 'The curtain opens by itself, so take your time. If everybody wants more, add a question with + before you finish.') + plan;
      const names = (o) => (o.truth ? 'The real answer' : o.by.length ? o.by.map((b) => app.player(b.id).name + (b.lent ? ' (our lie, half)' : '')).join(' and ') : 'Ours, for nobody'); const votes = (o) => o.votes.map((id) => app.player(id).name).join(', ');
      const list = (key, extra) => v.answers.map((o) => `<div class="hsj ${o.hidden ? 'gone' : ''}" data-k="${key}${o.key}">${v.step === 'check' ? '' : `<b>${letter(o.key)}</b>`}<span>${app.esc(o.text)}</span>${extra(o)}</div>`).join('');
      const open = v.step === 'truth' || v.step === 'points'; const table = v.answers.length ? list('s', (o) => `<em class="${o.truth ? 'pos' : ''}">${app.esc(names(o))}${o.votes.length ? `<small>${v.step === 'vote' ? '' : 'Fooled '.repeat(!o.truth) + 'Found by '.repeat(o.truth)}${app.esc(votes(o))}</small>` : ''}</em>`) : '';
      const who = table ? HK.panel(['check', 'vote'].includes(v.step) ? 'Who wrote what' : 'Who wrote what, and who picked it', open ? table : HK.secret(table)) : '';
      const wait = v.waitFor.length ? HK.panel(v.step === 'write' ? 'Writing now' : 'Voting now', HK.people(v.waitFor, (id) => v.done.includes(id)) + HK.muted(v.step === 'write' ? 'It moves on when everyone’s in. If somebody runs out of time, we add a lie of our own.' : 'A name turns solid once they’ve voted. Tap a name to vote for them.')) : '';
      const site = v.source ? 'Source: ' + v.source.replace(/^https?:\/\/(www\.)?([^/]+).*/, '$2') + (v.checked ? ', checked ' + v.checked : '') : '';
      const answer = open ? '' : HK.panel('', `${['write', 'vote'].includes(v.step) ? '<h2>The real answer</h2>' : `<div class="q">${app.esc(v.q)}</div>`}${HK.secret(`<div class="ans">${app.esc(v.a)}</div><div class="mut">${app.esc(v.note)}</div>`)}${HK.muted(site)}`);
      if (v.step === 'write') return HK.say(v.say) + wait + answer + plan;
      if (v.step === 'check') return HK.say(v.say) + HK.panel('Hide anything you don’t want on the big screen', `<div class="hsjr">${list('c', (o) => HK.btn(o.hidden ? 'Put it back' : 'Hide', 'HIDE', { key: o.key }, 'line'))}</div>${HK.muted('The real answer is in there too. It can’t be hidden.')}`) + answer + who;
      if (v.step === 'vote') return HK.say(v.say) + HK.panel('', `<div class="q">${app.esc(v.q)}</div><div class="hsjr">${list('r', () => '')}</div>`) + wait + answer + who;
      const pace = v.step === 'lie' ? HK.panel('', `<b>Lie ${v.at} of ${v.of}.</b> ${v.at < v.of ? `${v.of - v.at} more, then the truth.` : 'Next comes the truth.'} The paper turns over by itself after three seconds.`) : v.step === 'in' && v.of ? HK.panel('', `One tap for each lie: <b>${v.of}</b>. Then the truth, then the points.`) : '';
      const rows = v.rows.length ? HK.panel(v.demo ? 'They would have scored' : 'Points', v.rows.map((r) => `<div class="row" data-k="r${r.id}" style="margin-bottom:8px">${HK.chip(r.id)}<span class="grow">${r.found} of ${r.size} found the truth, ${r.fooled} of ${r.rivals} rivals fooled</span><b class="pos">${app.signed(r.points)}</b></div>`).join('')) : '';
      return HK.say(v.say) + pace + rows + plan + answer + who;
    },
  });
})();
