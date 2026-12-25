(() => {
  const NAMES = { thief: 'Thieves', bodyguard: 'Bodyguard', inspector: 'Inspector', guest: 'Guests' };
  Host.game('heist', {
    html(v, app) {
      const name = (id) => app.player(id).name; const E = app.esc; const line = (k, html) => `<div class="hhr"><b class="hhk">${k}</b><span>${html}</span></div>`; let h = HK.say(v.say);
      const who = (roles, isIn) => Object.keys(NAMES).map((r) => line(NAMES[r], Object.keys(roles).filter((id) => roles[id] === r).map((id) => (isIn(id) ? E(name(id)) : `<s>${E(name(id))}</s>`)).join(', '))).join('');
      const taps = (title, note) => HK.panel(`${v.did.length} of ${v.wait.length} ${title}`, HK.people(v.wait, (id) => v.did.includes(id)) + HK.muted(note));
      if (v.step === 'roles') h += taps('have looked at their card', 'Wait until everyone has peeked. Tap a name to be their phone if theirs is dead.');
      if (v.step === 'night') h += taps('have tapped', 'Morning comes when everyone has tapped and the thieves agree, or when the clock runs out.');
      if (v.step === 'day') h += taps('are ready to vote', 'The vote starts when the clock runs out or everyone is ready.');
      if (v.step === 'vote') h += taps('have voted', 'Nobody has to vote. Close it whenever you like.');
      if (v.step === 'tally') h += HK.panel('The votes', v.tally.rows.map((r) => `<div class="hhr"><b>${r.by.length}</b><b>${E(name(r.id))}</b><span>${r.by.map((id) => E(name(id))).join(', ')}</span></div>`).join('') || HK.muted('Nobody voted.'));
      if (v.away.length) h += HK.panel('', HK.muted(`${v.away.map(name).join(', ')}: marked away. The game carries on without waiting for them, and they can still be voted out.`));
      // Who is who, and what they picked last night, stay covered until the host holds the panel.
      if (v.secret) {
        const s = v.secret; const one = (role) => s.living.find((id) => s.roles[id] === role); let more = '';
        if (s.picks) { more += line('Thieves’ pick', s.living.filter((id) => s.roles[id] === 'thief').map((id) => `${E(name(id))}: ${s.picks[id] ? E(name(s.picks[id])) : '…'}`).join(', ') + (s.agreed ? ' (agreed)' : '')); const b = one('bodyguard'); more += line('Protecting', b ? (s.picks[b] ? E(name(s.picks[b])) : '…') : 'the bodyguard is out'); }
        else if ('target' in s) more += line('Last night', `The thieves picked ${s.target ? E(name(s.target)) : 'nobody'}. The bodyguard protected ${s.guard ? E(name(s.guard)) : 'nobody'}.`);
        h += HK.panel('Who’s who: for your eyes only', HK.secret(who(s.roles, (id) => s.living.includes(id)) + more));
      }
      if (v.step === 'end') h += HK.panel('Who was who', who(Object.fromEntries(v.people.map((p) => [p.id, p.was])), (id) => !v.people.find((p) => p.id === id).how)) + HK.panel('Points: each team’s average, doubled', app.teams.map((t) => `<div class="hhr">${HK.chip(t.id)}<b class="pos">${app.signed(v.sums[t.id] || 0)}</b></div>`).join(''));
      return h;
    },
  });
})();
