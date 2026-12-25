# How to build a game

Read `games/jeopardy/` first: it is the model. Then read this, then your game's section in `../docs/2026-12-24-christmas-showdown-design.md` (the design is the authority on rules and points).

A game is one folder. You may only create or change files in `games/<your ids>/` and `content/<your ids>.json`. Never edit `engine/`, `public/`, `server.js`, `tests/` or another game. If the shared code is missing something or has a bug, say so in your report with the exact change you want. Do not run git commands that change anything. No npm packages, no network at run time, no paid services.

| File | Runs in | Job |
|---|---|---|
| `logic.js` | server | Rules, scoring, and what each screen may see |
| `screen.js` | big screen, 1600 by 900 | Drawing. Optional `art.js` is loaded before it, for big drawings |
| `phone.js` | phones, 360 by 640 and up | Controls |
| `host.js` | iPad, 1024 by 768 | What to say, the answer, buttons |
| `style.css` | all three | Prefix every rule with `.g-<id>` (`.body.g-<id>` for phones) |
| `test.js` | node | One test for every scoring line and rule in the design |

## logic.js

The core already handles: door, explainer, seating, demo intro, demo, "this one counts", results, Undo, pausing, saving, late answers, reconnecting. You write only what happens while playing. The demo is your same logic with `content.demo` merged over `content`, `ctx.demo === true`, and points that don't count. **Keep the demo under a minute: one or two short rounds.**

- `g` is plain JSON. Always have `g.step` (a word) and `g.i` (which question). Change `g` in place.
- Every host step needs a way forward with `NEXT`. End with `g.done = true` and `finished(g) => g.done`. The core then shows the points, so don't add your own totals screen.
- `host(ctx, g, type, p)`, `player(ctx, g, id, type, p)` and `timeUp(ctx, g, key)` may change things. `screen`, `hostView`, `phone`, `scoring` and `secrets` may not: `rand`, `award`, `fx` and `timer.start` throw there. Decide random things in `init` or an action and store them in `g`.
- Refuse with `ctx.fail('Plain words for the player.')`. Check every payload: phones can send anything. Clean text with `ctx.text(value, max)`; it returns `''` for junk. Never use a payload string as an object key without checking it is a real id.
- **Rounds are required.** The host can add or remove rounds at any time, and ask for one more from the results. Keep `g.round` (from 1) and `g.rounds`; have `settings.rounds: { label, unit, value, min, max }` where `unit` is one lower-case word such as `'glass'`; write `nextRound(ctx, g)`, which adds 1 to `g.round` and sets up everything for it; start with `round: 0` and call `nextRound` from `init`. When a round ends: `if (g.round < g.rounds) this.nextRound(ctx, g); else g.done = true;`. `mostRounds(ctx, g)` returns the highest total the questions allow, usually `g.round + ctx.left('facts')`. Optional: `roundsChanged(ctx, g)` when a change affects something already set up; `scoresAtEnd: true` if points are awarded once at the end, so that asking for one more takes them back first. Never read `ctx.settings.rounds` after `init`, and never deal all rounds in advance.
- **Questions come from `ctx.deal(listName, where?)`,** which returns a position in `ctx.content[listName]` and never repeats one in a night. `ctx.left(listName)` says how many are left. Don't shuffle content yourself.
- **People can be away.** `ctx.playersOf(team)` and `ctx.active` leave them out; use those for turns, averages and "has everyone answered". `ctx.players` is everyone, for names only.
- Each answer counts once. Decide whether a player may change it, and test that.
- When everyone has answered, move on or shorten the wait. Never make people watch a clock for nothing.
- `ctx.timer.start(key, seconds)`, `.clear()`, `.left()` in ms, `.key()`. Moving to a new step should start or clear a clock.
- `ctx.award(teamId, points, reason)` rounds to the nearest 5. Add up a team's fractions first and award once.
- `ctx.fair`: `average(list)`, `upNext(ctx, teamId, turn)`, `sameNumberUp(ctx, turn, { even })`, `pairShare(answers, same)`, `spread(ctx, errorsByTeam, top)`, `lastFirst(ctx)`, `round5(n)`.
- `ctx.fx(name)`: whoosh, start, end, reveal, right, wrong, lock, tick, time, drum, fanfare, buzz, bank, spin, night, pop, clink.
- `ctx.hostName` is what everyone must call the host.
- `settings`: `{ key: { label, value, min, max, step } }`; `value` may be `(ctx) => ...` so it follows the team sizes. Read `ctx.settings.key`.
- `secrets(ctx, g)`: what must not leak right now, as `['text', ...]` or `[{ text, except: ['screen', playerId] }]`. The robots check every view against it. Be thorough: roles, the vodka glass, answers, who voted for what.
- `bot(ctx, g, id)` returns a sensible `{ type, payload }` or `null`. `hostBot(ctx, g)` returns the host's next action. Together they must be able to finish the game and reach every step.
- Works for 2 to 6 teams, 4 to 18 players, any sizes from 2 up.

## Big screen

`Screen.game(id, { html(view, app), after(el, view, before, app) })`. `html` returns a string drawn into a 1408 by 710 area at the top; the score tags sit below it and the clock covers the top right 130 by 130. Updates are merged in, so CSS entrance animations play once per element. Give elements `data-k="..."` when they should be treated as new or tracked. Mark areas you draw yourself (canvas, spinning wheels) with `data-keep` and draw them in `after`.

- `UI.card(html, cls)`, `UI.title`, `UI.note`, `UI.chip(team, text)`, `UI.options([{ label, key, state: 'right' | 'dim' }])`, `UI.people([{ id, name, color, on }])`, `UI.columns([{ id, name, color, html }])`, `UI.points(n)`, `Icon(id)`, `Mark(true | false)`, `app.team(id)`, `app.player(id)`, `app.teams`, `app.esc`, `app.list(names)`.
- Always `app.esc()` names, answers and content. `data-fit` shrinks text until it fits its box; the box needs a set height or `max-height`.
- Smallest text 32 px. People read this from a sofa.
- Style: cut paper. Flat card colours from `base.css` (`--snow`, `--ink`, `--teal`, `--red`, `--mustard`, `--plum`, `--blue`, `--pine`, `--lamp`), hard paper shadows, slight tilts, Londrina Solid (`--cut`) for headings and Averia (`--read`) for reading. **No gradients, glass, glows, rounded cards, emoji or pill badges.** Draw pictures as flat SVG shapes with a paper shadow. Make the key moment of your game a real piece of theatre: that is the part people remember.
- Animate `transform` and `opacity` only, so it stays at 60 frames per second.

## Explainer

Already made: `public/films/<id>.js`, approved by the host. Don't change it. Your rules and points must match its words and its scoring rows exactly; say so in your report if they can't. `Film.glass`, `Film.mask` and the other drawing helpers in `public/js/film.js` are loaded on the big screen, so you can reuse its art: `Film.person(color, i, { mood, pose, brow })` is a drawn person about 240 by 320 inside an `<svg>`, and `Puppet.person(color, i, { mood })` is a small ready-made `<svg>`.

## Phones

`Phone.game(id, { html(view, app), after })`. Return a string, or `{ body, foot }`, where `foot` is one short line of what to do now.

- `Kit.big`, `Kit.head`, `Kit.say`, `Kit.small`, `Kit.buzzer(label, act, 'live' | 'dead' | 'on')`, `Kit.button(label, act, payload, { cls, sub, on, off })`, `Kit.choices(options, act, { two, chosen, locked })` (sends `{ value }`), `Kit.text(id, act, { hint, max, button })` (sends `{ value }`), `Kit.number(id, act, { before, dot, max })` (sends `{ value: Number }`), `Kit.done(title, sub, mine)`, `Kit.result(ok, title, sub)`, `Kit.rest(sub)`, `Kit.look(text)`, `Kit.act(type, payload)` for your own buttons (`data-now` acts on touch rather than release), `Phone.send(type, payload)` from scripts.
- `Kit.text` and `Kit.number` ids must differ for every question and for demo and play, such as `` `snow-${demo}-${i}` ``, or old typing comes back.
- Tap targets at least 56 px. Must fit 360 by 640 without scrolling where possible.
- Every state needs something to look at: waiting, locked in, resting, result. Say what happened and what's next.

## iPad

`Host.game(id, { html(view, app, game) })`. Order: what to say, the answer, controls, who has answered. `HK.say(lines)`, `HK.answer(q, a, note)` (the answer is covered until the host holds it), `HK.secret(html)` for anything else guests mustn't see over the host's shoulder, such as roles or the vodka glass, `HK.panel(title, html)`, `HK.btn(label, act, payload, cls)` with cls `good red gold line lg`, `HK.people(ids, isIn)` (tapping a name lets the host play for them), `HK.chip(teamId)`, `HK.row(...)`, `HK.muted(text)`, `HK.act`. The big Next button uses `hostView().next` as its label: say what will happen, such as "Show the answer". Tap targets at least 44 px.

## Words

Short, plain and funny where it fits. Sentence case. American spelling. Say `they` for any player. Never "phone users", "submit" or "loading".

## Check your work

```sh
node --test games/<id>/                                  # your rules
node tests/simulate.js <id>                              # robots, all team mixes, leak checks
node tests/browser/game.mjs <id> 2,2,3                   # plays it by real taps, writes shots/<id>-223.png
node tests/browser/game.mjs <id> 3,3,3,3,3,3             # the crowded version
node tests/browser/game.mjs <id> 2,2,3 --demo            # the demo round
```

Run one browser command at a time. **Open every sheet with the Read tool and look at it properly**, then the full-size pictures in `shots/<id>-223/` for anything that matters. Fix what looks cramped, empty, dull, unclear or templated, not only what the checker reports. Done means: all commands pass, every step looks good on all three screens, and every line of the design's section for the game is covered by a test.

## Content files

| File | Shape |
|---|---|
| `bank` | `{ questions: [{ q, a, level: 1..3 }], demo: { questions } }` |
| `price` | `{ closest: [{ name, detail, price, source, checked }], under: [same], demo: { closest, under: [] } }` |
| `wheel` | `{ puzzles: [{ category, phrase }], demo: { puzzles } }` capitals, A to Z, spaces and `' - & , . ! ?`, words up to 14 letters, 4 rows of 14 |
| `higher` | `{ facts: [{ topic, q, line, value, unit, reveal, level: 1..3, source, checked }], demo: { facts } }` `q` ends with the line, value never equals it |
| `friends` | `{ questions: [{ q, a, accept? }], demo: { questions } }` very easy, one-word answers of 4 to 7 letters; `accept` lists other right answers |
| `brain` | `{ prompts: ['Name something ...'], demo: { prompts } }` |
| `snow` | `{ facts: [{ text: 'A sentence with ____ in it.', answer, accept: [], decoys: [3 funny lies], note, source, checked }], demo: { facts } }` |
| `vodka` | `{ questions: ['Questions to ask the drinkers'] }` |
