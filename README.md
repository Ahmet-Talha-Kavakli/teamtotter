# Teamtotter

**[Open it](https://ahmet-talha-kavakli.github.io/teamtotter/)**

Splits a group of friends into two even teams, for football in the park, board games or a games night. The teams stand on a seesaw, so you can see at once whether it is fair.

![Two teams as red and blue blocks on a seesaw that leans to the red side](docs/cover.png)

- **Even.** Say roughly how good everyone is, or do not bother. It learns from who won, and whether it was close.
- **Everyone rests equally.** With too many people for two teams, those who rested least rest next. Arriving late does not count against you.
- **New company.** Even teams can be made in many ways; it picks one where people have not just played together.
- Keep two people apart (two goalkeepers, two siblings), swap anyone by hand and watch the seesaw move, undo anything.
- Send the teams to the group chat, or send a link that opens the whole group on another phone.
- No account and no server. The group stays in your browser. English and Turkish.

## Does it work?

It was simulated with 250 made-up groups of ten, each playing 25 games. The number is how often the stronger team would win: 50% is perfectly fair.

| | Games 1 to 5 | Games 21 to 25 |
| --- | --- | --- |
| Random teams | 77% | 77% |
| Teamtotter, nothing known about anyone | 77% | 69% |
| Teamtotter, with a rough guess for everyone | 66% | 64% |

So a rough guess helps at once, and learning from results alone takes many games. Real friends are not made of random numbers, so expect something different.

## How it works

| File | What it does |
| --- | --- |
| `js/strength.js` | Works out how strong everyone probably is |
| `js/teams.js` | Decides who plays, who rests and who is with whom |
| `js/group.js` | Checks, stores and packs the group |
| `js/app.js` | The page |

A side is worth the sum of its people, and the chance of winning is a logistic curve over the difference. Strengths are fitted again from all results after every game, starting from your guess. That is why the order of games does not matter and why deleting a result really removes its effect.

Up to 14 players, every possible split is compared. Above that, several random splits are improved by swapping people until no swap helps.

The link for another phone holds the group after the `#`, a part browsers do not send to a server. Whoever has the link can read the names and results in it.

## Run it yourself

```
npm start
```

Then open http://localhost:3000. You need Node 20 or newer. There is nothing to install and no build step. `npm test` runs the tests.

## Good to know

- Always two teams. Three or more are not supported.
- Clearing the browser's site data also clears the group. The link is a good backup.
- A pause of six hours starts a new day: old rests no longer count, but what was learned stays.
- Tried in Chrome, at computer and phone sizes. Other browsers and real phones have not been tried.

Made by [Ahmet Talha Kavaklı](https://github.com/Ahmet-Talha-Kavakli), founder of [Cantelia](https://cantelia.ai). MIT licence.
