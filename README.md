# Christmas Showdown

A Christmas game night for 4 to 18 people in 2 to 6 teams of any size. The laptop runs the show on a TV or projector, you host from an iPad, and everyone plays on their own phone. It needs Node.js and nothing else: no accounts, no internet, no cost.

## Start

1. Open a terminal in this folder and run `node server.js`. Leave that window open all night.
2. On the laptop, open **http://localhost:8080/screen**, move it to the TV, and click the red button once. That turns on sound and full screen. Press **F** if you lose full screen.
3. On the iPad, open the **Host** address from the terminal and enter the PIN (**2512**, change it in `config.json`).
4. Add everyone's names, choose the number of teams, and pick the name they must call you.
5. Players scan the code on the TV and tap their own name.

**If phones can't open the page:** they must be on the same Wi-Fi as the laptop, not mobile data or a guest network. This laptop also has a firewall. The terminal prints one `sudo ufw allow ...` command that lets phones in. Run it once.

## Rehearse before the party

- [ ] Two real phones, at least one iPhone, join and buzz on the Wi-Fi you'll use.
- [ ] Sound comes out of the TV.
- [ ] Play one demo round of each game you plan to use.
- [ ] Lock a phone, unlock it, and check it carries on.
- [ ] Close the terminal in the middle of a game, start it again, and check it picks up where it was. The clock waits for you to press Go.
- [ ] Laptop and iPad are plugged in, and the laptop is set not to sleep.
- [ ] Ask players to set their phone's auto-lock to 5 minutes or more.

## If something goes wrong

| Problem | Do this |
|---|---|
| Wrong button | **Undo**, or **Previous** to go back a whole screen |
| A phone dies | Menu, Teams, tap the name, **Use this iPad as their phone** |
| "Already playing on another phone" | Menu, Teams, tap the name, **Free the name for another phone** |
| Someone arrives late | Menu, Teams, **+ Add**. They join from the next game |
| A game isn't working out | Menu, Show, **Leave this game**. Its points are removed |
| The laptop restarts | Run `node server.js` again. Everything is saved after every tap |

## Change the questions

They are in `content/`, one file per game. Edit in any text editor, run `npm test` to check them, and restart the server.

## For the curious

`engine/` runs the show, `games/<name>/` holds each game, and `docs/GAME-GUIDE.md` explains how to add one. `npm test` runs the rule tests, and `node tests/simulate.js` lets robots play every game with six different sets of teams.
