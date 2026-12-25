'use strict';
/* Holds the live show, its Undo history, and the revision the host's buttons are checked against. */
const HISTORY = 150;

function makeStore(core, { seed, saved } = {}) {
  let show = saved ? saved.show : core.create({ seed }); let history = saved ? saved.history || [] : [];
  let rev = saved ? saved.rev : 1; let hostRev = saved ? saved.hostRev : 1;
  const stale = () => { const e = new Error('The screen just changed. Check it and tap again.'); e.code = 'stale'; throw e; };
  const check = (r) => { if (r !== undefined && r !== null && Number(r) !== hostRev) stale(); };

  function tick(now) { const next = core.tick(show, now); if (!next) return false; show = next; rev += 1; hostRev += 1; return true; }
  function restore(i, now) {
    const old = history[i]; const seq = show.seq; history = history.slice(0, i); show = structuredClone(old.show); show.seq = Math.max(seq, show.seq); show.fx = null; show.stamp = null;
    // Clocks carry on from where they were when that screen was left.
    const G = show.game; const gone = now - old.at;
    if (G && G.timer && !G.timer.paused) G.timer.endsAt += gone;
    if (G && G.explain) { G.explain.startedAt += gone; if (G.explain.pausedAt) G.explain.pausedAt += gone; }
    rev += 1; hostRev += 1;
  }
  return {
    get show() { return show; }, get rev() { return rev; }, get hostRev() { return hostRev; }, get canUndo() { return history.length > 0; },
    tick,
    host(type, payload, r, now) {
      if (tick(now) && r !== undefined && r !== null) stale(); check(r);
      const next = core.host(show, type, payload, now); history.push({ show, at: now }); if (history.length > HISTORY) history.shift();
      show = next; rev += 1; hostRev += 1;
    },
    // A phone that moves the show on makes the host's buttons out of date, so a tap at the same moment can't skip a step.
    player(id, type, payload, now) { tick(now); const was = core.slide(show); show = core.player(show, id, type, payload, now); rev += 1; if (core.slide(show) !== was) hostRev += 1; },
    undo(r, now) { check(r); if (!history.length) throw Object.assign(new Error('Nothing to undo.'), { code: 'empty' }); restore(history.length - 1, now); },
    back(r, now) {
      check(r); const here = core.slide(show); let i = history.length - 1; while (i >= 0 && core.slide(history[i].show) === here) i -= 1;
      if (i < 0) throw Object.assign(new Error('Nothing to go back to.'), { code: 'empty' }); restore(i, now);
    },
    dump: (full) => ({ rev, hostRev, show, ...(full ? { history } : {}) }),
  };
}
module.exports = { makeStore };
