# Christmas Showdown

A Christmas game night for 4 to 18 people in 2 to 6 teams of any size. The laptop runs the show on a TV or projector, you host from an iPad, and everyone plays on their own phone. It needs Node.js and nothing else: no accounts, no internet, no cost.

## Start

1. Open a terminal in this folder and run `node server.js`. Leave that window open all night.
2. On the laptop, open **http://localhost:8080/screen**, move it to the TV, and click the red button once. That turns on sound and full screen. Press **F** if you lose full screen.
3. On the iPad, open the **Host** address from the terminal and enter the six-digit PIN from the terminal. It's new each night, so read it before the laptop shows on the TV.
4. The expected guests are filled in already. Add or remove names, say who doesn't drink, choose the number of teams, and pick the name they must call you. Teams are drawn at random, and people who don't drink are always kept apart.
5. Players scan the code on the TV and tap their own name.

## While you host

- **Answers are covered** on the iPad. Hold a finger on one to peek, or tap **Answers hidden** to show them all when nobody is behind you.
- **Rounds:** use − and + next to the round counter at any time, or **One more** on the results.
- **Left the game screen:** the iPad tells you when somebody's phone goes to another app while a clock is running. Tap **Charge** or **Fine**. It can't see a second phone.
- **Away:** tap a name in Menu, Teams, then **Away for a bit**. Their team isn't punished while they're gone.
- **Play a game again** from its open door. New questions come first.

**If phones can't open the page:** they must be on the same Wi-Fi as the laptop, not mobile data or a guest network. This laptop also has a firewall. The terminal prints one `sudo ufw allow ...` command that lets phones in. Run it once.

## Rehearse before the party

- [ ] Two real phones, at least one iPhone, join and buzz on the Wi-Fi you'll use.
- [ ] Sound comes out of the TV, including the music in an explainer.
- [ ] Play one demo round of each game you plan to use.
- [ ] Lock a phone, unlock it, and check it carries on.
- [ ] Close the terminal in the middle of a game, start it again, and check it picks up where it was. The clock waits for you to press Go.
- [ ] Laptop and iPad are plugged in with their own chargers. The TV page keeps the laptop awake while it's showing, but leave the lid open.
- [ ] Ask players to set their phone's auto-lock to 5 minutes or more.

## If something goes wrong

| Problem | Do this |
|---|---|
| Wrong button | **Undo**, or **Previous** to go back a whole screen |
| A phone dies | Menu, Teams, tap the name, **Use this iPad as their phone** |
| Someone changes phones | They tap their name, and you tap **Yes, let them in** on the iPad |
| Two people who don't drink can't be moved together | That's on purpose, for Vodka or Water. Swap one with someone else |
| Someone arrives late | Menu, Teams, **+ Add**. They join from the next game |
| A game isn't working out | Menu, Show, **Leave this game**. Its points are removed |
| The laptop restarts | Run `node server.js` again. Everything is saved after every tap |

## Change the questions

They are in `content/`, one file per game. Edit in any text editor, run `npm test` to check them, and restart the server. The expected guests are in `content/guests.json`, which isn't in the repo. To fill names in ahead of time, create it like this: `[{ "name": "Sam", "drinks": true }]`. `questions/` has the same questions in an easier form to read; run `node tools-questions.js` after a change to update it.

Music credits are in `public/music/CREDITS.md`.

## For the curious

`engine/` runs the show, `games/<name>/` holds each game, and `docs/GAME-GUIDE.md` explains how to add one. `npm test` runs the rule tests, and `node tests/simulate.js` lets robots play every game with six different sets of teams.
