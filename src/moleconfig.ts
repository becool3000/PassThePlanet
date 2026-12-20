// Molepeople deep dig: every speed, size, colour and timing for the cave, the cavern and the
// note-highway dig game. Distances in metres, times in seconds, beats at the song's tempo.
// Kept apart from config.ts (Wingdian) so both features can change without touching each other.
export const MOLE = {
  // Master switch: false removes the cave mouth, cavern and dig game entirely.
  enabled: true,

  cave: {
    // Direction (before normalising) of the cave mouth: the hillside behind and right of spawn.
    dir: [0.0306, 1, 0.0526] as [number, number, number],
    // Walk this close (metres) to the cave mouth to be led underground.
    radius: 2.2,
    // Seconds of the black loading card going down (the song decodes and the cavern warms up here).
    descentTime: 4,
    // Seconds of the black loading card going back up.
    ascentTime: 2.5,
    // Seconds the screen takes to fade to black and back.
    fadeTime: 0.45,
    // Colour of the warm glowing circle at the cave mouth.
    markColor: 0xffb347,
  },

  cavern: {
    // Direction (before normalising) of the cavern centre, deep under the hills behind spawn.
    dir: [0.08, 1, 0.15] as [number, number, number],
    // Altitude of the walkable ledges and paths (metres below sea level).
    floorAlt: -40,
    // Altitude of the pit floor below the narrow paths.
    pitAlt: -47,
    // Falling this far below the ledges starts the fall tell.
    fallDrop: 1.2,
    // Seconds of the fall tell (dim and rumble) before you are put back at the path start.
    fallTell: 0.6,
    // Radius of the cavern dome (horizontal) and its height scale.
    domeRadius: 34,
    domeSquash: 0.55,
    // Ledges [x, z, radius] in cavern metres. 0: Lamp Square (lift), 1-5: rock houses, 6: dig face.
    ledges: [
      [0, 0, 6],
      [-15, -7, 4.5],
      [-16, 10, 4.5],
      [14, -9, 4.5],
      [16, 9, 4.5],
      [0, 18, 4.5],
      [0, -25, 7.5],
      [-12.5, -27, 4.8],
      [12.5, -27, 4.8],
    ] as [number, number, number][],
    // Narrow paths over the drop, as pairs of ledge numbers.
    paths: [
      [0, 1],
      [1, 2],
      [2, 5],
      [0, 3],
      [3, 4],
      [4, 5],
      [0, 6],
      [6, 7],
      [6, 8],
    ] as [number, number][],
    // Width of every narrow path.
    pathWidth: 1.3,
    // Ledge numbers that carry a rock house.
    houseLedges: [1, 2, 3, 4, 5],
    // Spot of the lift back up (on Lamp Square) and its trigger radius.
    lift: [3.2, 2.2] as [number, number],
    liftRadius: 1.3,
    // Spot where the dig game starts (on the dig face ledge) and its trigger radius.
    digSpot: [0, -20] as [number, number],
    digRadius: 1.6,
    // Where you arrive from the surface.
    arrive: [-2.5, 1.5] as [number, number],
    // Where you stand while digging, the hit line in front of you, and the rock wall's near face.
    playSpot: [0, -18.2] as [number, number],
    hitZ: -19.6,
    wallZ: -31.2,
    // Dig camera position and look-at point, in cavern metres [x, height above the ledges, z].
    digCam: [0, 3.4, -13.6] as [number, number, number],
    digLook: [0, 0.2, -26] as [number, number, number],
    // Camera distance and pitch (radians) behind the explorer while walking underground.
    camDist: 5,
    camPitch: 0.42,
  },

  // Festival crowd at the dig face (owner ask 2026-12-19: "more molepeople ... festival feel, some
  // drink while some dig"). Drawn as one instanced mesh per body-part material, so the crowd size
  // barely changes draw calls. Low-detail blobs keep triangles inside the budget.
  festival: {
    // Master switch for the crowd and the festival dressing.
    enabled: true,
    // Grid the crowd stands on, on the dig face ledge: x columns (mirrored) and z rows.
    digLedgeX: [2.5, 3.7, 4.9, 6.1],
    digLedgeZ: [-20.5, -22.5, -24.5, -26.5, -28.5],
    // Keep crowd this far inside a ledge's edge, and this far in front of the rock wall.
    edgeMargin: 0.7,
    wallMargin: 1.4,
    // Spots per side ledge (festival terraces left and right of the dig face).
    perSideLedge: 9,
    // Side ledge numbers (from cavern.ledges) that hold crowd.
    sideLedges: [7, 8],
    // Roles in turn along the crowd: 0 digger (pick), 1 drinker (mug), 2 dancer.
    roleCycle: [1, 0, 2, 1, 2, 0, 1, 2],
    // Spots nearest the rail (|x| below this) are rail diggers that swing on DIG notes.
    railX: 3,
    // Size range of the crowd (share of the explorer-sized Moleperson).
    sizeMin: 0.85,
    sizeMax: 1.1,
    // Fur tones (varied per Moleperson) and scarf colours (explorer palette).
    furTones: [0x6b5446, 0x7d604c, 0x5a4538, 0x8a6a52],
    scarfColors: [0xff5622, 0xffbb38, 0xfff4dd],
    // Seconds the crowd cheers (jumps, arms up) when your multiplier goes up.
    cheerTime: 0.7,
    // Height of a cheer jump and of a dance bounce.
    cheerJump: 0.55,
    danceBounce: 0.3,
    // Lantern strings across the dig face: [z, height at the ends, sag] per string.
    lanternRows: [
      [-25, 7.4, 1.2],
      [-28.5, 7.2, 1.3],
      [-32, 7, 1.1],
    ] as [number, number, number][],
    // Half span (x) of each lantern string and lanterns per string.
    lanternSpan: 11,
    lanternsPerRow: 15,
    // Barrels of brew around the crowd [x, z].
    barrels: [
      [-6.6, -21.5],
      [6.6, -21.5],
      [-14.5, -24.5],
      [14.5, -24.5],
      [-10.5, -30],
      [10.5, -30],
    ] as [number, number][],
    // Barrel, cart and booth wood colour.
    wood: 0x8a5a3c,
    // Owner design 2026-12-19: "a mole person digging and cart come over with rock and a booth on the
    // right with a Molepeople bring beer to you".
    // Wall digger spot [x, z] at the far end of the DIG lane (fills the rock carts).
    wallDigger: [-0.9, -29.6] as [number, number],
    // Beer booth on the right at the far end of the DRINK lane: centre [x, z], counter width and depth.
    booth: [3.5, -29.4] as [number, number],
    boothWidth: 2.8,
    boothDepth: 1.1,
    // Crowd keeps clear of the booth: no crowd right of this x and beyond this z.
    boothClearX: 1.8,
    boothClearZ: -21.5,
    // Waiters (DRINK notes) step out from the booth side over the last share of the rail.
    waiterStepOut: 0.15,
    // Waiter walk bob (metres) and steps per second.
    waiterBob: 0.09,
    waiterSteps: 4,
  },

  // Cavern village (owner ask 2026-12-19: "populate both village with their own race and store,
  // reference to breath of fire"): named Molepeople by their houses you can talk to, and a stall
  // on Lamp Square that trades gear for ore dug in the song. Villagers join the instanced crowd.
  // Lines: leo-approved lore/villager_lines.json ("molepeople" key, by id), 2026-12-19.
  village: {
    // Master switch for villagers, talking and the shop.
    enabled: true,
    // Talk when the explorer is this close (metres) to a villager or the shop counter.
    talkRadius: 1.8,
    // Villagers are solid: the explorer is kept this far (metres) from each one.
    bodyRadius: 0.75,
    // Villager idle: sway angle (radians) and sway speed (cycles per second).
    sway: 0.18,
    swaySpeed: 0.35,
    // Villagers: id (matches villager_lines.json), name, spot [x, z], tool (0 none, 1 pick, 2 mug),
    // size, fur tone and scarf colour (indexes into festival.furTones / scarfColors), lines.
    npcs: [
      { id: "v0", name: "Gubbo", at: [-12.5, -7.7], tool: 1, size: 1.12, fur: 2, scarf: 0, lines: ["Rock walls hold if you set them right. Mine haven't cracked in forty years."] },
      { id: "v1", name: "Tenna", at: [-13.4, 10.4], tool: 0, size: 0.95, fur: 3, scarf: 1, lines: ["Glow-moss is the Light that Darkness kept. Tread gently around it."] },
      { id: "v2", name: "Old Marl", at: [11.4, -9.3], tool: 0, size: 0.9, fur: 1, scarf: 2, lines: ["Jamference poured Darkness deep into the earth, and we woke in it. Lucky us."] },
      { id: "v3", name: "Pip Shale", at: [13.4, 9.5], tool: 0, size: 0.72, fur: 3, scarf: 0, lines: ["Lamp oil coming through! Don't tell anyone I ran the narrow path."] },
      { id: "v4", name: "Granna Flint", at: [-1.7, 16], tool: 0, size: 0.92, fur: 0, scarf: 1, lines: ["Dig on the beat, sing with the choir. Stone listens to a good song."] },
      { id: "v5", name: "Kessa", at: [1.7, 16], tool: 2, size: 1.0, fur: 1, scarf: 0, lines: ["Drink my beer on the beat to fill your Brew, then Space pours it!"] },
      { id: "v6", name: "Loam", at: [2.5, -3.8], tool: 1, size: 1.05, fur: 2, scarf: 2, lines: ["Mind your feet on the narrow paths. The dark is deep and patient."] },
      { id: "v7", name: "Burrow-Bo", at: [4.8, 1], tool: 0, size: 1.08, fur: 0, scarf: 0, lines: ["The lift goes up to the bright place. Too much sun for my eyes."] },
      { id: "v8", name: "Dusk", at: [-12.5, -27], tool: 1, size: 1.1, fur: 2, scarf: 1, lines: ["Dark-born and kind-hearted, that's a Molepeople crew. Now grab a pick!"] },
      { id: "v9", name: "Grit", at: [12.5, -27], tool: 0, size: 1.0, fur: 3, scarf: 2, lines: ["Every cart of rock is ore for Mother Ore's stall. Keep them coming!"] },
    ] as { id: string; name: string; at: [number, number]; tool: number; size: number; fur: number; scarf: number; lines: string[] }[],
    // Shop on Lamp Square: stall centre [x, z] (counter faces the square), keeper spot, where you stand.
    shop: {
      id: "shop",
      name: "Mother Ore",
      stall: [0, 4.4] as [number, number],
      keeper: [0, 5.3] as [number, number],
      customer: [0, 3.2] as [number, number],
      // Counter width and depth, and the keeper's fur and scarf.
      width: 2.6,
      depth: 0.8,
      fur: 1,
      scarf: 1,
      greet: "Ore from the song, tools from my stall. What'll it be, dear?",
    },
    // Ore earned per metre dug in a song.
    orePerMetre: 10,
    // Shop stock (three rows in the shop panel): price in ore, the score rule it changes and the factor applied to it.
    items: [
      { id: "pick", name: "Stone Pick", price: 40, stat: "depthPerDig", factor: 1.15, desc: "Dig 15% deeper on every hit" },
      { id: "mug", name: "Big Mug", price: 30, stat: "brewPerPerfect", factor: 1.25, desc: "Brew fills 25% faster" },
      { id: "helmet", name: "Lamp Helmet", price: 50, stat: "staminaDig", factor: 0.6, desc: "Digging tires you 40% less" },
    ] as { id: string; name: string; price: number; stat: "depthPerDig" | "brewPerPerfect" | "staminaDig"; factor: number; desc: string }[],
    // Saved ore and owned items in local storage.
    shopKey: "mole.shop.v1",
  },

  // Underground lighting: the hemisphere light turns warm, the sun drops to a glow, fog closes in.
  light: {
    // Hemisphere sky colour underground (lamp light from above).
    skyColor: 0xffc58a,
    // Hemisphere ground colour underground.
    groundColor: 0x2a2440,
    // Hemisphere intensity underground.
    fill: 1.15,
    // Sun intensity underground (kept above zero so no light is ever at zero).
    sun: 0.12,
    // Background and fog colour underground.
    background: 0x0d0b12,
    // Fog density underground.
    fog: 0.022,
  },

  colors: {
    // Explorer palette (src/main.ts): cream, ink, orange, gold. All Molepeople art uses it.
    cream: 0xfff4dd,
    ink: 0x253853,
    orange: 0xff5622,
    gold: 0xffbb38,
    // Molepeople fur and snout.
    fur: 0x6b5446,
    snout: 0xf3a38f,
    // Rock for houses, ledges and the dig wall.
    rock: 0x6a6574,
    rockDark: 0x3d3a4a,
    // Cavern dome.
    dome: 0x2b2733,
    // Glowing edge strip along every narrow path (the visible tell for the drop).
    edge: 0xffb347,
    // Lamp glow (emissive cards stand in for extra lights).
    lamp: 0xffb347,
    // DIG lane and note colour.
    digLane: 0x9a93a8,
    // DRINK lane and note colour.
    drinkLane: 0xffbb38,
  },

  song: {
    // The Old Stone Choir: leo's track, made in Gemini from our lyrics (SONG_brief.md).
    url: "music/the_old_stone_choir.mp3",
    // Measured tempo (scratch analysis, 2026-12-19): steady 100.0 BPM.
    bpm: 100,
    // Measured time of the first beat in the file.
    firstBeat: 0.18,
    // Song length in seconds (measured 86.18 s).
    length: 86.18,
    // Seconds of silence after the song before the results show.
    tail: 1.2,
  },

  highway: {
    // Rail length in metres from the far end to the hit line.
    length: 11,
    // Distance between the two lane centres.
    laneGap: 1.5,
    // Width of one lane strip.
    laneWidth: 1.1,
    // Notes drawn at once (pool size).
    pool: 24,
    // Hold tails drawn at once (pool size).
    tailPool: 8,
    // Rock chips thrown by a dig hit (pool size).
    chips: 18,
    // Seconds a chip flies.
    chipLife: 0.6,
  },

  // Difficulty levels (Guitar Hero style ladder, owner ask 2026-12-19: "i suck at rhythm game").
  // Windows in seconds: perfect and good on desktop; phones add touchExtra to both.
  levels: [
    // brewGood: share of a perfect's Brew that a good drink gives (Easy, so weaker players reach Brew too).
    // brewFull: multiplier of a full-bar pour (the Brew gamble); Easy is gentler so the gap stays fair.
    { name: "Easy", perfect: 0.09, good: 0.2, approachBeats: 4, brewGood: 1, brewFull: 2.5 },
    { name: "Medium", perfect: 0.07, good: 0.16, approachBeats: 3, brewGood: 0, brewFull: 3 },
    { name: "Hard", perfect: 0.06, good: 0.13, approachBeats: 2.5, brewGood: 0, brewFull: 3 },
  ],
  // Level picked the first time (0 Easy, 1 Medium, 2 Hard).
  defaultLevel: 0,
  judge: {
    // Extra window on phones (seconds), added to perfect and good.
    touchExtra: 0.02,
    // A hold counts as finished if released no more than this early.
    holdLeeway: 0.15,
    // Extra input offset in seconds (positive = presses count as later). Tests and calibration only.
    inputOffset: 0,
  },

  chart: {
    // Sung-hit strength 0-9 on every half beat of The Old Stone Choir (measured 2026-12-19,
    // 300-3000 Hz onset strength on the 100 BPM grid). The auto chart adds extra notes on strong hits.
    onset:
      "9033605690101122462661546667654665175499668985642129423440001148305641786101015431490744345512333032617140101145466467469549448955677984949714974306353673062157615939469265312432152035512012575036403370011195213509673466215450544044410023993151609291022004306080009101100010100000000000",
    // First and last beat that may carry notes (intro and outro stay empty).
    firstBeat: 8,
    lastBeat: 136,
    // Beats per phrase; every restEvery-th phrase is a dance break with (almost) no notes.
    phrase: 8,
    restEvery: 4,
    // Strength needed for an extra note on Medium and on Hard.
    extraMedium: 6,
    extraHard: 4,
    // Strength needed for a Hard half-beat note.
    halfHard: 8,
  },

  score: {
    // Points for a perfect and a good hit, before the multiplier.
    perfect: 100,
    good: 50,
    // Points per beat of a hold kept down.
    holdPerBeat: 25,
    // Hits in a row needed for each step of the multiplier, and its cap.
    streakStep: 10,
    maxMult: 4,
    // Brew meter gained by each perfect drink (8 perfect drinks fill it).
    brewPerPerfect: 0.125,
    // Brew gamble (owner 2026-12-19, batch 5): a FULL bar pours this multiplier instead of x2
    // (set per level at each start from levels[].brewFull).
    brewFullMult: 3,
    // Share of the bar spilled by each miss while the bar is held at half or more (not poured).
    brewSpill: 0.25,
    // Gold carts: ore paid for a perfect hit, and stamina lost when one is missed.
    goldOre: 15,
    goldMissStamina: 0.15,
    // Share of that a good drink gives (set per level at each start from levels[].brewGood).
    brewGoodShare: 0,
    // Brew meter needed before Space can pour it.
    brewMin: 0.5,
    // Beats a full Brew meter lasts once poured (half a meter lasts half as long).
    brewBeats: 16,
    // Stamina: start, gained per drink hit, lost per missed drink, spent per dig hit.
    staminaStart: 1,
    staminaDrink: 0.2,
    staminaMiss: 0.15,
    staminaDig: 0.04,
    // Dig strength at zero stamina (share of a full dig).
    staminaFloor: 0.3,
    // Metres of tunnel per full-strength dig hit (perfect), and the share a good hit gives.
    depthPerDig: 0.25,
    goodShare: 0.6,
    // Accuracy needed for each grade, best first.
    grades: [
      [0.95, "S"],
      [0.85, "A"],
      [0.7, "B"],
      [0.5, "C"],
      [0, "D"],
    ] as [number, string][],
  },

  // Saved best result key in local storage.
  bestKey: "mole.best.v1",
  // Saved difficulty key in local storage.
  levelKey: "mole.level.v1",

  sfx: {
    // Dig hit thud pitch (Hz) and its 1-4 kHz layer.
    digHz: 140,
    digLayerHz: 2200,
    // Drink gulp pitch (Hz) and its 1-4 kHz layer.
    drinkHz: 330,
    drinkLayerHz: 1500,
    // Stumble buzz pitch (Hz) and its 1-4 kHz layer.
    stumbleHz: 95,
    stumbleLayerHz: 1200,
    // Brew pour: glug pitch (Hz), rising chime start and end (Hz, inside 1-4 kHz), and the fall at the end.
    pourHz: 180,
    pourChimeFrom: 1200,
    pourChimeTo: 2600,
    brewEndHz: 1800,
    // Master volume of the dig game sounds and the song.
    volume: 0.8,
    sfxVolume: 0.5,
  },

  // Onboarding and the deep vein bet (owner 2026-12-19: "onboarding is weak, risk reward lacking";
  // chose all three risk choices; "practice can be skip if player decide to").
  coach: {
    // Hits needed in each of the first two practice steps (carts, then waiters).
    practiceHits: 3,
    // Beats between practice notes.
    practiceGap: 2,
    // Saved "practice done" key.
    practiceKey: "mole.practice.v1",
    // Show the tired tip once per song when stamina drops below this, for this many seconds.
    tiredBelow: 0.35,
    tiredTime: 2,
    // Deep vein bet stakes in ore (B cycles; 0 = no bet) and target depth (m) per level.
    betStakes: [0, 20, 50],
    betTarget: [5, 9, 14],
  },

  // Brew time made obvious (owner asked 2026-12-19 "press space bar to do what? double digging what
  // change?"): lanes glow gold, the cavern brightens, the crowd keeps cheering, dig hits throw more chips.
  brewFx: {
    // Gold glow over both lanes: base opacity and extra opacity pulsed on every beat.
    glowOpacity: 0.28,
    glowPulse: 0.22,
    glowColor: 0xffbb38,
    // Cavern fill light multiplier while Brew is on.
    lightBoost: 1.35,
    // Rock chips thrown per dig hit while Brew is on (normal is 4).
    chips: 9,
  },

  // Every string the player sees.
  TEXT: {
    hintSurface: "A Moleperson waits at the cave behind you (warm circle)",
    descending: "The Moleperson leads you down the tunnel…",
    ascending: "Back up to the surface…",
    hintCavern: "Cross the narrow paths to the dig face · lift on Lamp Square goes up · talk to the villagers",
    fell: "You slipped! Back to the path start",
    ready: "The crew is ready",
    readyKeys: "F or J: start · Up/Down: difficulty · B: bet · P: practice · Esc: leave",
    readyTouch: "Tap DIG or DRINK to start · BREW: difficulty · tap this card: bet",
    levelLabel: "Difficulty",
    chartAuto: "Notes follow the song's beat",
    loading: "Loading the song…",
    songFailed: "Song did not load. Playing to a click track",
    keys: "F dig · J drink · Space pour Brew (when the bar is half full) · Esc leave",
    keysTouch: "DIG left · DRINK right · BREW (when the bar is half full)",
    perfect: "Perfect",
    good: "Good",
    miss: "Miss",
    stumble: "Stumble",
    brewOn2: "BREW x2 · double points, double depth · beats left ",
    brewOnFull: "FULL BREW x{x} · beats left ",
    perfectX: "Perfect x",
    goodX: "Good x",
    brewReady: "Brew ready! Space = x2 now, or fill it for more (misses spill it)",
    brewReadyTouch: "Brew ready! BREW = x2 now, or fill it for more (misses spill it)",
    brewFull: "Brew FULL! Space = x",
    brewFullTouch: "Brew FULL! Tap BREW = x",
    spilled: "Spilled!",
    goldHit: "GOLD! +",
    goldMiss: "Gold cart lost! (stamina)",
    tired: "Tired! Drink (J) to dig harder",
    tiredTouch: "Tired! Tap DRINK to dig harder",
    brewHow: "Drinks fill the Brew bar (on Easy goods count too, else only perfects). Half full: Space pours x2 (every hit scores double, every dig goes twice as deep). Full: x2.5 on Easy, x3 above. Holding a ready bar is a gamble: each miss spills some.",
    brewHowTouch: "Drinks fill the Brew bar (on Easy goods count too, else only perfects). Half full: tap BREW for x2 (every hit scores double, every dig goes twice as deep). Full: x2.5 on Easy, x3 above. Holding a ready bar is a gamble: each miss spills some.",
    cartHow: "Rock carts roll in on the left: F to dig them out. Waiters bring beer from the booth on the right: J to drink. Gold carts pay ore if you hit them Perfect, but missing one tires you.",
    depth: "Depth",
    stamina: "Stamina",
    brew: "Brew (Space when half full)",
    brewTouch: "Brew (BREW when half full)",
    streak: "Streak",
    score: "Score",
    resultTitle: "Dig done",
    accuracy: "Accuracy",
    grade: "Grade",
    best: "Best",
    newBest: "New best!",
    resultKeys: "Enter: dig again · Esc: back to the cavern",
    resultTouch: "Tap DIG to dig again · DRINK to leave",
    laneDig: "DIG",
    laneDrink: "DRINK",
    brewButton: "BREW",
    leaveButton: "LEAVE",
    talkButton: "TALK",
    talkPrompt: "E: talk to ",
    talkPromptTouch: "Tap TALK: ",
    talkNext: "E / Enter: next · Esc: close",
    talkNextTouch: "Tap the box: next",
    shopTitle: "Mother Ore's stall",
    shopOre: "Ore",
    shopOwned: "owned",
    shopKeys: "Up/Down: choose · E / Enter: buy · Esc: leave",
    shopTouch: "Tap an item to buy · tap here to leave",
    shopBought: "Bought: ",
    shopShort: "Not enough ore",
    shopHave: "You have that already",
    oreEarned: "Ore +",
    betNone: "Deep vein bet: none (bet ore on reaching a depth, win double)",
    betOn: "Deep vein bet: {stake} ore on reaching {target} m · hit it to win {win}",
    betWon: "Vein struck! +",
    betLost: "Vein missed: lost ",
    depthTarget: " / target ",
    practiceDig: "Practice 1/3: carts roll in on the left. Press F as a cart reaches the ring · ",
    practiceDigTouch: "Practice 1/3: carts roll in on the left. Tap DIG as a cart reaches the ring · ",
    practiceDrink: "Practice 2/3: waiters bring beer on the right. Press J as one reaches you · ",
    practiceDrinkTouch: "Practice 2/3: waiters bring beer on the right. Tap DRINK as one reaches you · ",
    practiceBrew: "Practice 3/3: your Brew is half full. Press Space to pour it, then keep playing",
    practiceBrewTouch: "Practice 3/3: your Brew is half full. Tap BREW to pour it, then keep playing",
    practiceLeft: " to go",
    practiceSkip: "Enter: skip practice · Esc: leave",
    skipButton: "SKIP",
    practiceButton: "PRACTICE",
  },
};
