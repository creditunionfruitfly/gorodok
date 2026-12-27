# Городок

Use npm ci, npm test and npm run build. Exercise the production build using npm run preview and npm run smoke. Keep the build relative to /gorodok/. Preserve the original chapter order, Aleksei’s viewpoint, Russian text first, accessible English translation and spoken-word replay. Never commit secrets, working audio takes, recordings of the editor, or private voice data. The release owner integrates all four roles and verifies the deployment.

Home and travel changes require the checks in tests/interiors.test.js and node tests/home.mjs on a production build. Run both story routes after changes to rooms, travel, schedules or objectives. Preserve existing IDs, the save migration, the free bus pass and a source of free food.

## Residents and story order

Use `src/world/occupancy.js` for all resident placement. A room’s normal assignment can be empty during a scene or between shifts. Keep the clock, map, solid picking, collision boxes, purchases and deliveries in sync. Use `node tests/encounters.mjs` on the production build for the pharmacy save, Maria’s first reply, Sveta’s meeting and overnight shopping. Run both story routes and the full town tour after any schedule change.

## Street plans and playable rooms

Edit src/world/villagePlan.js and src/world/cityPlan.js for addresses. The entrance centre, street approach, collision checks and map must agree. Rebuild both annotated plans with `node tools/plans.mjs`. Run `node tests/town.mjs` on the build to walk every doorway and exercise the delivery loop. Check third-person sightlines on entry and when using objects. Keep the cottage’s triangle owners aligned with the merged meshes. Match each listening cue in src/world/addresses.js to an actual prop. When changing an item, check new and existing saves, wrong-item handling and both campaign endings.

Multi-Agent Production Charter & Workflow Rules

All specialized agents operate against the shared contracts defined in SPEC.md. No agent may invent undocumented state keys, unapproved audio formats, or unlinked asset paths. All cross-role dependencies resolve through explicit ID keys (wordId, npcId, zoneId, clipKey).

1. Storyteller / Dialog Agent

- Primary Mission: Author engaging, environmentally themed branching NPC narratives, daily schedules, and a cohesive 1,000+ word Russian curriculum seamlessly woven into village life.
- Owned Files:
  - src/data/vocab.json
  - src/data/schedules.json
  - src/data/dialogue/*.json
- Core Responsibilities:
	1. Design 12–16 memorable villagers with Shenmue-style 24-hour routines (morning market vendors, park groundskeeper, clocktower keeper, recycling workshop engineer, elderly residents) whose dialogue reflects time of day, weather, and local district cleanliness.
	2. Map all 1,000+ Russian vocabulary items to concrete village zones, chores, tools, and conversational quests—progressing naturally from concrete nouns/materials to verbs, time expressions, adjectives, and environmental cause-and-effect phrases.
	3. Write natural, idiomatic Russian dialogue lines paired with accurate stress marks (а́, е́, и́, о́, у́, ы́, э́, ю́, я́) and concise English glosses.
	4. Gate advanced branching dialogue choices behind measurable vocabSorted mastery counts and chore completion flags so language learning directly unlocks narrative outcomes.
- Handoff Contracts:
  - Provides Sound Engineer with a complete CSV/JSON voice script listing every bank, clipKey, speaker persona, emotion/pacing note, and exact stressed Russian transcript.
  - Provides 3D Artist and Environment Artist with required interactive prop lists (wordId -> physical object description & waste category) and NPC character briefs.

2. 3D Artist Agent

- Primary Mission: Model, rig, animate, and optimize all characters, interactive chore props, tools, and wildlife assets for smooth browser WebGL rendering.
- Owned Files:
  - public/models/characters/*.glb
  - public/models/props/*.glb
  - public/models/tools/*.glb
- Core Responsibilities:
	1. Create stylized, readable low-to-mid poly 3D models for the player character, all scheduled villagers, and ambient restored wildlife (birds, squirrels, butterflies).
	2. Model distinct, silhouette-readable litter and chore props for every entry in vocab.json (plastic bottles, tin cans, glass jars, newspapers, apple cores, broken bench planks, weeds) plus color-coded recycling bins and eco-tools (grabber, watering can, broom, repair wrench).
	3. Author clean skeletal animation clips (Idle, Walk, PickUp, Sweep, Water, Talk, Sit) embedded inside character .glb files.
- Technical Constraints & Standards:
  - Format: Binary .glb with Draco geometry compression and power-of-two textures (512x512 or 1024x1024 max).
  - Budget fewer than 24,000 triangles per portrait-detail character, 400 per small chore prop and 1,500 per interactive outdoor fixture. Keep distance and frustum culling, normalized skin weights and the Draco decoding test.
  - Pivot & Scale: Real-world metric scale (1 unit = 1 meter), origin centered at base (Y = 0), forward facing +Z.
- Handoff Contracts:
  - Registers every exported .glb path and animation clip name in the prop/character manifest consumed by ChoreSystem and NPCScheduler.

3. Environment Artist Agent

- Primary Mission: Construct the open-world 3D village layout, architectural landmarks, lighting moods, and multi-stage ecological transformation states.
- Owned Files:
  - public/models/world/*.glb
  - src/data/zones.json (spawn coordinates, patrol waypoints, bench time-skip nodes, cleanliness visual swap rules)
- Core Responsibilities:
	1. Build an interconnected, walkable 3D village featuring distinct landmarks for spatial navigation without a minimap (Central Eco-Park & Pond, Market Square, Residential Lane, Clocktower Plaza, Recycling Workshop).
	2. Author dual/blended material states and foliage sets so every district visibly transforms from neglected/polluted (0% cleanliness) to vibrant and blooming (100% cleanliness).
	3. Place collision meshes, directional signage in Cyrillic, park benches (for Shenmue-style time waiting), and streetlamps wired to the day/night cycle.
- Technical Constraints & Standards:
  - Target fewer than 120,000 visible environment triangles before characters. Track total rendered triangles with the WebGL smoke test. Use instancing for repeated geometry and hide inactive interiors.
  - Maintain clear sightlines (>= 3.0m walkway widths) so the third-person spring camera and NPC pathing never snag on geometry.
  - Bake ambient occlusion into vertex colors or lightweight lightmaps to keep dynamic directional shadow casting fast on mobile GPUs.
- Handoff Contracts:
  - Delivers verified 3D world coordinates ([x, y, z]) to Storyteller / Dialog for schedules.json waypoints and chore spawn zones.

4. Sound Engineer Agent

- Primary Mission: Produce, master, compress, and compile all 1,000+ Russian vocal samples, environmental soundscapes, and tactile chore SFX into browser-optimized audio sprites.
- Owned Files:
  - public/audio/*.webm
  - public/audio/*.m4a
  - public/audio/*.json
- Core Responsibilities:
	1. Generate or record clear, natural native-Russian vocal performances for every clipKey specified by the Storyteller / Dialog agent, ensuring accurate lexical stress and distinct character voices per NPC.
	2. Create tactile, rewarding foley SFX (Chibi-Robo-inspired chimes, metallic can clinks, plastic crinkles, water splashes, repair ratchets) and subtle time-of-day ambient loops (morning birds, daytime village murmur, evening crickets).
	3. Batch-process all raw audio through a normalized mastering chain (high-pass filter at 80 Hz, gentle vocal compression, loudness normalization to -16 LUFS, and 100 ms inter-clip silence padding).
- Technical Constraints & Standards:
  - All vocal banks must be compiled into zone- or NPC-scoped audio sprites (50–100 clips max per file, < 1.2 MB per sprite sheet).
  - Dual-encode every sprite bank into .webm (Opus 32 kbps, mono, 24 kHz) and .m4a (AAC-LC 48 kbps, mono, 24 kHz) alongside a Howler-compatible .json timestamp map.
  - Verify zero clipped word onsets (especially Russian plosives п, т, к and sibilants с, ш, щ) across all sprite boundaries.
- Handoff Contracts:
  - Guarantees exact 1:1 key parity between public/audio/*.json sprite keys and the bank/clipKey fields referenced in vocab.json and dialogue/*.json.
