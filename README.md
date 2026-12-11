# Teclazo

**A bilingual (Spanish / English) arcade typing game for the browser.** Enemy ships fall toward your ship, each carrying a word. Type the word to shoot it down before it reaches you.

Teclazo is inspired by ZType. It is written in plain JavaScript on a single `<canvas>`, with no frameworks, no build step and no dependencies. Every sound and the music are generated live with the Web Audio API, so the game ships no audio files.

> *Teclazo* is Spanish for a hard, sharp keystroke.

## Features

- **Two languages, full dictionaries.** About 103,000 Spanish words and 61,000 English words, built from open lexical sources (see [Dictionaries](#dictionaries)). Accents are ignored while typing: type `cancion` for *canción* and `n` for *ñ*.
- **One-handed modes.** You can play with only the left hand or only the right hand. In these modes every word can be typed with that hand on a QWERTY keyboard, and the title screen shows a keyboard map with the standard finger for each key. Enemies move 20 % slower in these modes, and each mode keeps its own high score.
- **Five enemy types:**
  - **Mines** fall straight at you.
  - **Destroyers** carry longer words and launch homing **missiles** with short words of their own.
  - **Oppressors** are heavy ships with very long words that shoot **plasma** bolts. Each bolt is a single letter.
- **Waves that get harder.** Enemies get faster, appear more often and carry longer words as the waves go on. Clearing a wave gives you an accuracy bonus.
- **EMP.** Press <kbd>Enter</kbd> to clear the screen in an emergency. In left-hand mode, press <kbd>Tab</kbd> instead. You can hold up to three EMPs and earn one more for each wave you clear.
- **Streak multiplier.** Every 20 correct keystrokes in a row raise the score multiplier, up to ×5.
- **End-of-game stats:** score, wave, words per minute, accuracy and kills. High scores are saved in `localStorage`.
- **Synthesized audio.** Arpeggiated music that gets more intense as the action builds, plus sound effects for every shot and explosion. Music and effects can be turned on and off separately.

## Play

The game is a static page. Serve the folder with any web server and open it:

```sh
git clone https://github.com/fercbrt/teclazo.git
cd teclazo
python3 -m http.server 8000
# then open http://localhost:8000
```

Opening `index.html` directly from the file system also works in most browsers.

### Controls

| Key | Title screen | In game |
| --- | --- | --- |
| Letters | — | Type the word on an enemy (the closest enemy starting with that letter is targeted) |
| <kbd>Enter</kbd> / <kbd>Space</kbd> | Start | <kbd>Enter</kbd> or <kbd>Tab</kbd>: fire an EMP |
| <kbd>↑</kbd> <kbd>↓</kbd> | Select option | — |
| <kbd>←</kbd> <kbd>→</kbd> | Change language / mode | — |
| <kbd>S</kbd> / <kbd>M</kbd> | Toggle sound effects / music | (from the pause menu) |
| <kbd>Esc</kbd> | — | Pause (<kbd>Q</kbd> in the pause menu quits to the title screen) |

## Project structure

```
index.html          Entry point: a single canvas and the scripts
css/style.css       Page styling
js/
  util.js           Math helpers, text normalization, localStorage wrapper
  keyboard.js       QWERTY layout and finger/hand map used by the one-handed modes
  words.js          Word bank: picks words by length and avoids repeated first letters
  dict-es.js        Generated Spanish dictionary (do not edit by hand)
  dict-en.js        Generated English dictionary (do not edit by hand)
  audio.js          Web Audio synthesizer: music and sound effects
  fx.js             Particles, starfield and other visual effects
  entities.js       Player, bullets and enemy classes
  game.js           Game loop, states, waves, input, HUD and UI text (ES/EN)
tools/
  build-dict.mjs    Regenerates the dictionaries
  dict-common.mjs   Shared helpers for the dictionary builders
  dict-es.mjs       Spanish rules and sources
  dict-en.mjs       English rules and sources
```

## Dictionaries

`js/dict-es.js` and `js/dict-en.js` are committed, so you only need to rebuild them if you change the filtering rules. You need Node.js 18 or later:

```sh
node tools/build-dict.mjs        # both languages
node tools/build-dict.mjs es     # Spanish only
node tools/build-dict.mjs en     # English only
```

On the first run, the source files are downloaded into `src/`, which is git-ignored.

- **Spanish:** [diccionario-espanol-txt](https://github.com/JorgeDuenasLerin/diccionario-espanol-txt) for the word list. Each word is tagged by part of speech with the [FreeLing](https://github.com/TALP-UPC/FreeLing) lexicon. The game keeps nouns, adjectives, infinitives, prepositions, articles and conjunctions. It drops conjugated verb forms, gerunds, participles, adverbs and proper nouns.
- **English:** [Open English WordNet 2025](https://en-word.net) (CC BY 4.0). The game keeps nouns, adjectives, base-form verbs, and hand-written lists of prepositions, conjunctions and articles. It drops adverbs, proper nouns, Roman numerals and abbreviations.

Words are grouped by length, and the words that can be typed with only one hand are pre-computed for the one-handed modes. If a dictionary file is missing, the game falls back to the short built-in word lists in `js/words.js`.

## Credits

- Gameplay inspired by [ZType](https://zty.pe) by Dominic Szablewski.
- Fonts: [Orbitron](https://fonts.google.com/specimen/Orbitron) and [Share Tech Mono](https://fonts.google.com/specimen/Share+Tech+Mono), from Google Fonts.
- English word list: Open English WordNet, CC BY 4.0.

## License

The code is released under the [MIT License](LICENSE).

The generated dictionaries keep the licenses of their sources: `js/dict-en.js` is derived from Open English WordNet (CC BY 4.0), and `js/dict-es.js` from the sources listed in [Dictionaries](#dictionaries).
