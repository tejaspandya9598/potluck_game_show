(() => {
  const P = Explain.Puppet; const cells = (on) => `<div class="exj">${Array.from({ length: 12 }, (_, i) => `<i class="${i === on ? 'on' : ''}">${[25, 50, 75, 100][Math.floor(i / 3)]}</i>`).join('')}</div>`;
  Explain.game('jeopardy', [
    { say: 'One team picks a question. Bigger number, harder question.', seconds: 5.5, art: (a) => P.row(P.person(a.teams[0].color, 0), cells(7)) },
    { say: 'Know it? Hit BUZZ on your own phone. The first team answers out loud.', seconds: 6.5, art: (a) => P.row(...a.teams.slice(0, 3).map((t, i) => P.phone(t.color, P.btn('BUZZ', i === 1 ? 'press' : ''), i === 1 ? 'hop' : '') )) },
    { say: 'Right wins the points. The first team to get it wrong loses them.', seconds: 6, art: (a) => P.row(P.col(P.person(a.teams[1].color, 1), P.points('+75', 0.8)), P.col(P.person(a.teams[0].color, 0, { mood: 'oh' }), P.points('−75', 2.2, 'neg'))) },
    { say: 'Then a second team can buzz for free. On bigger teams, someone rests each question.', seconds: 6.5, art: (a) => P.row(P.phone(a.teams.at(-1).color, P.btn('BUZZ', 'press')), P.phone(a.teams.at(-1).color, '<b style="font-size:34px">Sit this one out</b>')) },
  ]);
})();
