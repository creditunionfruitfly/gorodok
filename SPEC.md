# Городок · Production specification

Aleksei explores a winter village near Tomsk. The seven chapters follow the original arrival, friendship, old house, energy center, sabotage, bunker investigation and public hearing. The game runs directly in a browser without Twine. The targets below describe the production scope. See README.md for implemented features.

## Project additions

- Include the lake, forest, archive and AI energy center. Reuse the original illustrated backgrounds and portraits as keepsakes.
- Save images as WebP. Deliver Russian audio as Ogg Opus alongside the WebM and M4A variants below.
- Publish the tested site from main with GitHub Pages.

## Streets, interiors and inventory

- Measure the outdoor plans in metres, with north at negative Z. Four north–south streets and three cross streets form the village grid. The westward extension adds two blocks. The numbered map and the playable entrances use the same coordinates. Reserve a three-metre path from each entrance to its street. Allow no bench, planter or lamp on the approach.
- Provide 22 village and 12 Tomsk interiors. Keep the camera behind Aleksei during exploration. Use the first solid surface for picking. In the cottage, retain per-triangle ownership across batching and track moving fixtures. Walking to objects turns Aleksei to face them.
- Save the equipped item, owned items, servings, completed deliveries and applied quest items in `bag`. Recover story items from earlier `flags` on load. Keep address visits in `visits`, listening successes in `found` and the active prompt in `listeningAt`. A delivery removes the parcel and pays six tokens. The first successful listening challenge per address pays two.
- Add w1201–w1275 across five topics. Keep previous vocabulary, chapter and interaction IDs stable. The seven required items are the lens, plan, wrench, flash drive, safe key, cassette and report. No item requires spending tokens.

## Resident schedules and story continuity

- Resolve every resident through `whereabouts` in `src/world/occupancy.js`. An introduction or story event overrides a work shift. A shift overrides a street route. No fallback actor fills an absence. Use `hostAt` for the current occupant and `hostFor` for the normal assignment.
- Street scenes, room collision, picking, the directory, the notebook, sales and parcel handovers follow that same result. Release a resident’s previous interaction point when moving between areas or when a shift ends. A missing shift start means the story must advance.
- Keep contacts in `known`, first indoor greetings in `routines` by actor ID, and earned listening rewards in `found` by address. Preserve inventory and earned rewards when loading an old save that contains a premature encounter.
- Use `src/data/staff.json` for first visits, return visits, job explanations and walks. Use `asides.json` and `gathering.json` for story-dependent conversations. Keep their spoken keys aligned with the four staff banks.
- Aleksei meets Maria at the station before his first cleanup. The first meeting with Ivan unlocks the cottage. Maria’s message follows tea. Meet Olga before starting her deliveries. Inspect the garden and photograph before meeting Sergey. Verify the pump before meeting Sveta. Yuri helps during the repair. Maria joins the evening meal. Search the library and back up the report before entering the lab. Play the cassette before Elena appears. Keep the hearing participants together until the vote, then return Maria to the bus stop.
- In free exploration Sergey can work in the study and Elena in the lab. Keep the rest of the campaign cast on their normal shifts and street routes. Nikolai appears only in the archival film, portrait and transcript.

## Home and Tomsk expansion

- Keep all seven chapters. In chapter one, make tea and read Maria’s message at home. In chapter two, inspect the museum model. In chapter three, visit the study, request plans at the Tomsk archive and check the identifier at the university. Cook for volunteers in chapter four. Search the library and back up the report at home in chapter five. Recover the contract and tape inside the bunker in chapter six. Return to the village hearing in chapter seven.
- Store the current area in `area`. Store needs, pantry counts, meal, daily flags and cumulative activity counts under `life`. Default earlier saves to the village with a stocked house. Keep time, vocabulary, choices, album and village progress across areas.
- Use the local interaction and collision coordinates of each interior. Navigation uses a 25 cm grid indoors. The objective resolver selects an exit, bus, entrance or interaction according to the current area. Bus 17 has six stops, including Cedar Street. Round the next departure up to the next half hour and use the absolute difference in stop offsets as travel time. Skipping the scene has the same cost in game time.
- Extend w0001–w1050 with 75 domestic words and 75 travel and city words, preserving all previous keys. The house and Tomsk use separate lesson districts. Recipes listen for ingredients, deplete stock only on success and support replay and bilingual hints.
- Use the portrait-detail character budget in AGENTS.md. Compare the seven main models with the original artwork in docs/cast.webp and retain the independent tests for all 33 rigs.

1. Project Overview & Core Pillars

- Working Title: Eco-Village Russian (3D Open-World Language & Environmental Restoration RPG)
- Target Platform: Desktop & Mobile Web Browsers (WebGL 2.0 + Web Audio API)
- Engine Stack: Custom TypeScript/JavaScript Core Engine + Three.js Renderer + Howler.js Audio Manager + Data-Driven JSON Narrative & Schedule Runtime
- Core Design Pillars:
	1. Tactile Environmental Restoration (Chibi-Robo Loop): Physical park and village cleanup chores (picking up litter, sorting recyclables, watering flora, scrubbing graffiti, repairing fixtures) serve as the primary mechanical verb set and visibly heal the 3D environment.
	2. Living Village Simulation (Shenmue Cadence): A continuous 24-hour day/night clock governs dynamic sun/sky lighting, weather states, shop hours, and deterministic NPC daily routines.
	3. Contextual Russian Acquisition: Full 1,000+ word Russian vocabulary mastery is embedded directly into world props, chore verbs, tool UI, and gated branching dialogue—eliminating isolated flashcard screens.

2. Engine Architecture & Module Boundaries

The engine runs on a decoupled, deterministic architecture governed by a single central WorldState store and a lightweight publish/subscribe EventBus.

2.1 Core Runtime (src/core/)

- WorldState: The sole source of truth for all runtime data. Holds current day index, in-game time in minutes (0–1439), active weather state, district cleanliness percentages (0–100%), player currency (Eco-Tokens), equipped tool ID, unlocked tools, quest/world flags, NPC relationship tiers, and per-word Russian vocabulary mastery metrics.
- Simulation Loop: Decoupled fixed-timestep simulation update paired with a requestAnimationFrame Three.js render pass. Pauses world clock progression and player locomotion during DIALOGUE and NOTEBOOK states while keeping ambient scene animations (foliage sway, water ripples, particle effects) active.
- Persistence Layer: Serializes WorldState directly to browser localStorage and IndexedDB across three manual save slots plus one automatic morning wake-up slot.

2.2 3D World & Spatial Systems (src/world/)

- Scene & District Streaming: Compact, seamless open-world village divided into logical zones (Central Eco-Park, Town Square & Market, Residential Lane, Clocktower & Transit Stop, Recycling Workshop). Supports distance-based LOD and dynamic prop state swapping based on district cleanliness.
- Day/Night & Weather Controller: Maps timeMinutes to directional sun/moon elevation angles, color temperature curves (dawn, midday, golden hour, twilight, night), hemisphere fill intensity, exponential atmospheric fog density, and streetlamp emissive toggles.
- Third-Person Player Controller:
  - Locomotion: Camera-relative horizontal movement with smooth quaternion facing interpolation and waist-height raycast collision against static world geometry.
  - Camera Rig: Spring-damped orbit camera (yaw/pitch) during EXPLORE mode; automatically interpolates into an over-the-shoulder two-shot framing during DIALOGUE mode.
  - Hybrid Interaction Scanner: Combines a spherical proximity radius (2.6m), forward-facing dot-product alignment weighting, and line-of-sight raycasting to highlight the single best valid target (litter, recycling bin, tool station, bench, sign, or NPC) without requiring pixel-accurate mouse clicking.
- Chore & Ecological Restoration System:
  - Tracks spawned chore entities per district (sorted into five waste categories: Пластик, Металл, Бумага, Стекло, Органика) alongside multi-step restoration tasks (watering withered planters, repairing benches, clearing storm drains).
  - Drives visual world transformation: as district cleanliness crosses thresholds (25%, 50%, 75%, 100%), ground materials blend from polluted/muddy textures to lush grass/wildflowers and ambient wildlife entities (birds, squirrels, butterflies) spawn into the zone.
- NPC 24-Hour Scheduler: Evaluates time-keyed waypoint tables for every villager. Smoothly moves NPCs along zone paths during real-time play and deterministically snaps NPCs to exact scheduled coordinates, animations, and active dialogue entry nodes whenever the player skips time (e.g., waiting on a park bench or sleeping until morning).

2.3 Narrative & Pedagogical Systems (src/narrative/)

- JSON Branching Dialogue Runner: Executes node-based conversation trees per NPC. Evaluates entry rules and player response choices against WorldState conditions (time-of-day windows, district cleanliness thresholds, quest flags, and minimum Russian vocabulary mastery). Applies state mutations (token rewards, tool unlocks, flag updates) upon node entry.
- Spaced-Repetition Vocabulary Engine:
  - Tracks every Russian lexical item across four mastery tiers: Unseen, Encountered (scanned/heard), Practiced (1–2 correct chore applications), and Mastered (3+ correct applications).
  - Progressive Gloss Fading: Diegetic 3D-projected floating labels and dialogue subtitles always display stressed Cyrillic text and a replayable audio trigger. English translations appear automatically on Unseen/Encountered items, collapse into hover/button hints on Practiced items, and hide by default on Mastered items to enforce pure Russian recall.
  - Grammatical Case Exposure: Pairs distinct spoken audio clips for Nominative inspection prompts ("Это старая газета") and Accusative action prompts ("Выброси старую газету") so players internalize case morphology through repeated physical actions.
- Pocket Field Notebook (Блокнот): Auto-populates every scanned prop, recycling rule, tool manual, and NPC schedule clue with Cyrillic spelling, stress marks, English definition, and instant audio playback.

3. Audio Pipeline & Delivery Specification (src/audio/)

- Scale Target: 1,000+ distinct spoken Russian vocal samples (nouns, material adjectives, action verbs, time/weather announcements, and full NPC dialogue lines) plus UI chimes and ambient environmental loops.
- Encoding & Container Strategy:
  - Primary Format: Opus codec inside .webm containers (32 kbps, mono, 24 kHz sample rate) for crisp Russian sibilants (ш, щ, ц, ч, ж) and palatalized consonants at minimal file size (~7–10 MB total across the entire 1,000+ clip library).
  - Compatibility Fallback: AAC-LC inside .m4a containers (48 kbps, mono, 24 kHz) for legacy Safari/iOS support.
- Sprite Packaging & Memory Management:
  - Audio assets are compiled into thematic and NPC-scoped audio sprites (50–100 clips per sprite sheet with 100 ms silence padding between clips) paired with JSON timestamp maps.
  - Dynamic Streaming: Permanent UI/feedback sprites remain resident in RAM; district and NPC sprites preload asynchronously when the player enters a zone or approaches a character and unload when leaving the district to prevent mobile browser out-of-memory crashes.
  - Playback Features: Supports instant interruption/retriggering on rapid object scanning and 0.75x slow-pronunciation playback via Web Audio API playback rate scaling without duplicating source files.

4. Data Contracts & Directory Layout

- public/models/ — Compressed binary .glb assets (Draco mesh compression + KTX2/WebP textures).
- public/audio/ — Compiled .webm, .m4a, and .json sprite manifests grouped by ui_, zone_, and npc_ prefixes.
- src/data/vocab.json — Master lexicon mapping wordId to stressed Cyrillic, unstressed Cyrillic, English gloss, waste category, grammatical case variants, and audioBank/clipKey references.
- src/data/schedules.json — 24-hour waypoint, animation state, and active zone definitions per NPC.
- src/data/dialogue/*.json — Per-NPC branching conversation trees, condition gates, and state mutation effects.
