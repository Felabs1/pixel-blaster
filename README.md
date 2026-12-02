# Pixel Blaster

A top-down pixel-art shooter that runs in the browser, written in plain JavaScript and HTML5 canvas with no frameworks or build step.

Fight through **5 sectors** against **4 enemy types** and finish with a **boss fight**.

## Play

Open `index.html` in a browser, or serve the folder:

```bash
npx serve .
```

**Controls:** move with WASD or the arrow keys, aim with the mouse, shoot by clicking.

## Code layout

| File | What's in it |
|---|---|
| `js/constants.js` | Tuning values and the 5 sector (level) definitions |
| `js/entities.js` | Player, enemies, boss, bullets and their behaviour |
| `js/game.js` | Input handling, the `requestAnimationFrame` game loop, collisions, level progression |
