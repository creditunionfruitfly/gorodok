# Городок

[Play on GitHub Pages](https://creditunionfruitfly.github.io/gorodok/) · [Production targets](SPEC.md) · [Contributor guide](AGENTS.md) · [Credits](CREDITS.md)

Aleksei gets off a bus outside Tomsk in the middle of winter. His first clue is a patch of open water that should have frozen months ago. Follow Maria, Ivan, Olga, Sergey and Elena through seven chapters, investigate the missing records, and decide how the computing center can return heat to the town.

![Aleksei arrives at the bus stop](docs/station.webp)

## Play

Click **Начать игру**. Hover over Russian to see English or tap **РУ** to switch the display. Choose a reply by clicking it. The small speaker beside a reply lets you hear Aleksei before committing.

| Action | Desktop | Touch |
| --- | --- | --- |
| Move | WASD or arrow keys, Shift to run | Left stick |
| Look | Drag the view or turn with left and right arrows | Swipe the scene |
| Approach a quest | G or click the gold marker or quest | Tap the marker or quest |
| Talk or inspect | E or click | Tap the action or an object |
| Notebook | B | Book icon |
| Pause and save | Esc | Menu icon |
| Skip a film | Space or the skip button | Пропустить |

The village clock pauses during conversations and notebook use. Ivan works from 07:00 to 19:00. Wait at a bench for an hour, four hours or until morning. The game keeps a resume snapshot, morning checkpoint and three manual slots on this browser. Clearing site storage removes them.

### Russian on a walk

![Maria greets Aleksei in Russian. Replay her line, listen to a word or choose what to say.](docs/maria.webp)

Click a building, tree, sign or chore object to hear a Russian word. An object's name appears first, with an English gloss on early encounters. Speaker controls allow normal and slower playback. Some items carry a pair of sentences contrasting identification with action. Each chapter adds 150 items. Click the district name to explore that area's words and practice listening. Correct answers in context or in listening practice count toward mastery. A word needs three successful uses separated by increasing review intervals. Extra dialogue options reward practice. Clean up at the lake before asking Maria about it to take a temperature reading you can publish together later. Open the notebook and choose Дела → Озеро to find the nearest job there.

Daily work includes sorting five waste streams, watering planters, repairing benches, cleaning graffiti and unblocking drains. Each job improves the district by a quarter. Clear paths, flowers and wildlife mark recovery. Daily jobs return at midnight. Tokens keep score.

## Build and test

Use Node 24 and npm. Everything required to play ships in the repository. No runtime service, speech account or API key is required.

```sh
npm ci
npm run dev
npm test
npm run build
npx playwright install --with-deps --only-shell chromium
npm run smoke
node tests/story.mjs
LAKE_ROUTE=1 node tests/story.mjs
```

The smoke test serves the built site itself. Set GAME_URL to check a deployed copy instead. Set CHROMIUM_PATH to use an existing Chromium executable. The long story test disables draw calls and advances the simulation clock for continuous navigation testing. Its second route cleans up the lakeshore, shares the temperature reading and unlocks the greenhouse ending. The smoke test exercises the real WebGL renderer, conversation, recycling, vocabulary, save and load paths. The Pages workflow runs on pushes to main and can be started manually. Set Settings → Pages → Source to GitHub Actions.

## Scope of this version

The 3D streets, lake, old house and energy facility form an eight-district block. Interiors use the original illustrated location plates at interaction points. The village uses painted WebP textures with photorealistic wood, snow, brick and granite detail maps and stylized geometry. Thirteen Blender characters have skinned, Draco-compressed meshes. Their gestures include talking and dynamic jaw movement. The nine ten-second films run in the game engine. The story adapts the original outline with new dialogue and recovers the two lead portraits and lake scene from the reference recording. Nikolai appears in the archive in a laboratory flashback with a portrait and written transcript.

The curriculum has 1,050 unique words across 70 topics. Those words share 14 WebP label atlases. A subset has distinct physical props and case pairs. Audio includes 1,050 word readings, 120 case prompts and 98 character cues. Speech is synthesized and can vary in emphasis or pronunciation. There is no phoneme-level lip sync. Spoken cues use mono Ogg Opus and WebM Opus at 32 kbps, with M4A AAC fallback. The source rate for encoding is 24 kHz. Opus decoders may report a 48 kHz clock. The music, ambience and foley use separate stereo banks.

### Asset maintenance

* Run `python tools/vocab.py` and `node tools/vocab-atlas.mjs` to recompile vocabulary. Preserve IDs when changing the curriculum.
* Run `blender -b --factory-startup -t 4 -P tools/characters.py` after npm ci to rebuild the cast.
* Run `node tools/script.mjs` to refresh cue metadata. Changing words or timing requires recording new takes. `python tools/speech.py --cast DIRECTORY` consumes the script JSON and corresponding WAVs. Supply your own recordings. Private source takes and voice profiles are excluded.
* To rebuild the word banks, install piper-tts, scipy, numpy and FFmpeg and pass `--model PATH` to the same script with Irina medium and the adjacent .onnx.json file. Validate pronunciation after regeneration.
* The primary modules under src cover state, audio, quests, movement, scanning, village construction, actors, props and the cutscene director. Static media lives under public.
