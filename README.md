# Dadi ki Chai

A browser rhythm game about making Indian chai with Dadi. You have 2:30 to pour as many glasses as you can.

No build step, no server and no dependencies. Open `index.html` in a browser to play.

## How to play

| Step | Touch or mouse | Keyboard |
| --- | --- | --- |
| Crush the ginger or cardamom | Tap on the beat | Space |
| Add tea, sugar, milk, masala | Tap the jars in Dadi's order | 1 to 4 |
| Boil | Hold, let go at the line | Hold Space |
| Pour | Tap as the kettle passes each glass | Space |

The first game starts with a practice batch while the clock waits.

Eight good moves in a row raise the points multiplier, up to x4. The music speeds up as the clock runs down. Esc pauses.

## Put it online with GitHub Pages

1. Create a repository on GitHub and upload everything in this folder, with `index.html` at the top level.
2. Open Settings, then Pages.
3. Under "Build and deployment", choose "Deploy from a branch", then `main` and `/ (root)`, and save.
4. The game appears at `https://<your-username>.github.io/<repository>/` after a minute or two.

## Files

- `js/game.js`: rules, timing, input and screens. Tempo, orders and scoring are at the top.
- `js/art.js`: all the drawing, on one canvas.
- `js/audio.js`: tabla, strings and effects, synthesised in the browser.
- `js/strings.js`: all the text, in English and Hindi.
- `fonts/`: Yatra One and Baloo 2, under the SIL Open Font License (included).

Inspired by [Sarmale ca la Bunica](https://sarmalerulez.ro/). The code, art and music here are original.
