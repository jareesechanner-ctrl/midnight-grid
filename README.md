# Midnight Grid

A browser racing game about running a team. You make the calls; the drivers decide whether to listen.

- Race weekends: pace, tyres, pit stops, moves, combos and one-race parts
- Rumours, rivals and lessons in decision making
- The midnight run: a traffic race with police, and a drag strip

## Run it

It is plain HTML, CSS and JavaScript, with no build step.

    python3 -m http.server 8000

Then open http://localhost:8000. It needs a browser with WebGL2. Fonts load from Google Fonts.
Progress is saved in your browser, so a copy on another address starts a new save.

## Files

| File | What it does |
|---|---|
| `sim.js` | Race rules |
| `traffic.js` | Traffic run rules |
| `gl.js`, `models.js`, `tuner.js`, `art.js` | Drawing |
| `people.js`, `rivals.js`, `gossip.js`, `loadout.js` | Drivers, rivals, rumours, race plans |
| `story.js`, `storydata.js`, `coach.js`, `lessons.js` | Story, Pops and lessons |
| `game.js`, `look.css`, `sound.js` | Screens, styles, sound |
