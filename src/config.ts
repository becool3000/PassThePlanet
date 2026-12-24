// Wingdian sky: every speed, size, colour and timing for the cloud city and the Sky Race.
// Distances in metres, times in seconds, altitudes in metres above sea level.
export const CONFIG = {
  // Master switch: false removes the meeting spot, cloud city and race entirely.
  skyEnabled: true,

  // Highest device pixel ratio the renderer may use (owner rule: 1.25 max).
  maxPixelRatio: 1.25,
  // Longest frame step the game accepts, so a hitch never teleports the player.
  maxFrameDelta: 0.05,
  // Fixed logic step (60 per second); drawing happens once per frame after it.
  logicStep: 1 / 60,
  // Most logic steps allowed in one frame before the rest is dropped.
  maxStepsPerFrame: 8,

  meet: {
    // Kite Peak, 142 m along the red trail from the headland.
    dir: [0.27545793, 1, -0.47710714] as [number, number, number],
    // Walk this close (metres) to the waiting Wingdian to be carried up.
    radius: 1.8,
    // Seconds the carry flight takes, up or down.
    carryTime: 5,
    // Lift of the quadratic control point. Clear the underside of the cloud
    // deck before crossing its outer puffs on the way up or down.
    carryArc: 101,
    // Colour of the glowing meeting circle on the ground.
    markColor: 0x7fe7ff,
  },

  city: {
    // Cloud city above the far side of Kite Peak, 222 m from spawn.
    dir: [0.50183926, 1, -0.86921109] as [number, number, number],
    // Altitude of the city deck above sea level.
    deckAlt: 70,
    // Radius of the walkable deck.
    deckRadius: 30,
    // Players are kept this far inside the deck edge.
    walkRadius: 27,
    // Deck colour (cloud white).
    deckColor: 0xf4f7ff,
    // Cotton-candy houses (owner 2026-12-19): puff colours, swirl-top colours, door colour.
    candy: {
      colors: [0xffb3d9, 0xb8e2ff, 0xe0c8ff, 0xffd1e8],
      tops: [0xff8fc7, 0x8fd0ff, 0xc9a8ff, 0xffb0d6],
      // Door in the explorer's ink colour (one style with the human).
      door: 0x253853,
    },
    // House box colour (before batch 3).
    houseColor: 0xe9dcc0,
    // Roof colour (warm light-side gold).
    roofColor: 0xf2b84b,
    // Spire colour.
    spireColor: 0xfff1cf,
    // Race gate local positions on the deck (x, z), one per track: Breeze, Gale, Storm.
    gates: [
      [22, 0],
      [22, -11],
      [22, 11],
    ] as [number, number][],
    // Walk this close to a race gate to start that track.
    gateRadius: 2.5,
    // Return circle local position (Wingdian carries you back down).
    home: [-20, 0] as [number, number],
    // Walk this close to the return circle to be carried down.
    homeRadius: 2.2,
    // Gate ring colour.
    gateColor: 0xffcf3a,
    // Locked gate colour (dim).
    gateLockedColor: 0x6b6f80,
    // City fade in races (owner 2026-12-19 "fade out city only to show when in close"):
    // fully shown within fadeNear metres of the deck centre, gone past fadeFar.
    fadeNear: 70,
    fadeFar: 110,
  },

  wingdian: {
    // Body colour of the carrier Wingdian (light-leaning palette).
    body: 0xfdf6e3,
    // Wing colour of the carrier Wingdian.
    wing: 0xffd98a,
    // Body colours of the three rivals.
    rivalBodies: [0xc9e8ff, 0xffd0c2, 0xd8f5c8],
    // Wing colours of the three rivals.
    rivalWings: [0x5aa9e6, 0xe66b5a, 0x6cc46a],
    // Wing flap speed in beats per second.
    flapRate: 2.2,
  },

  race: {
    // Tracks of rising difficulty (owner 2026-12-19 "increasing track difficulty", "more than one tight shortcut").
    // course: rings as [x, z, altitude] in city-deck coordinates (x toward the gates, z away from spawn).
    // ringRadius: pass radius. rivalScale: rival speed multiplier (cap about 1.4x). gapRadius: shortcut window radius.
    // gaps: each one skips ring `skip`; it sits on the straight line from ring skip-1 to ring skip+1 unless pos is given.
    // updraftsAfter: ring index each updraft column sits after (halfway to the next ring).
    tracks: [
      {
        // Breeze (batch 2 course; ring 6 lowered and the ring 8 hairpin opened for a 0.6 s reaction player).
        course: [
          [60, 20, 64],
          [95, 62, 56],
          [70, 112, 56],
          [22, 122, 64],
          [-38, 92, 86],
          [-28, 36, 104],
          [14, -8, 112],
          [62, -58, 96],
          [4, -94, 66],
          [-40, -42, 58],
          [-24, 40, 54],
          [52, -14, 62],
        ] as [number, number, number][],
        ringRadius: 7.5,
        rivalScale: 1,
        gapRadius: 2.2,
        // Ring 7 gap: a dive gap that cuts the hairpin. Ring 10 gap: the hanging spire under the city edge.
        gaps: [{ skip: 7 }, { skip: 10, pos: [10, -27, 60] as [number, number, number] }] as {
          skip: number;
          pos?: [number, number, number];
        }[],
        updraftsAfter: [3, 4, 5],
        // Cloud banks (owner 2026-12-19 option B): how many. They go on the longest legs that do not climb.
        banks: 2,
      },
      {
        // Gale: higher and faster, crosses over the city at 110 m.
        course: [
          [66, -12, 78],
          [112, 22, 66],
          [96, 84, 58],
          [40, 104, 72],
          [-6, 62, 98],
          [0, 0, 110],
          [-8, -62, 96],
          [-66, -98, 74],
          [-122, -50, 60],
          [-110, 24, 66],
          [-58, 58, 70],
          [-46, 14, 92],
          [22, -44, 104],
          [62, -6, 80],
        ] as [number, number, number][],
        ringRadius: 6.5,
        rivalScale: 1.05,
        gapRadius: 2.1,
        gaps: [{ skip: 1 }, { skip: 7 }, { skip: 10 }] as { skip: number; pos?: [number, number, number] }[],
        updraftsAfter: [3, 10],
        banks: 3,
      },
      {
        // Storm: smallest rings, steepest climbs, crosses the city twice, four gaps.
        course: [
          [64, 14, 80],
          [104, -24, 94],
          [92, -84, 74],
          [38, -104, 58],
          [-4, -58, 76],
          [-2, 0, 106],
          [-30, 54, 118],
          [-84, 86, 92],
          [-130, 40, 66],
          [-120, -30, 56],
          [-70, -70, 72],
          [-24, -30, 98],
          [30, 30, 110],
          [78, 74, 86],
          [44, 118, 66],
          [4, 62, 66],
        ] as [number, number, number][],
        ringRadius: 5.5,
        rivalScale: 1.1,
        gapRadius: 2.0,
        gaps: [{ skip: 3 }, { skip: 7 }, { skip: 10 }, { skip: 14 }] as {
          skip: number;
          pos?: [number, number, number];
        }[],
        updraftsAfter: [4, 10],
        banks: 3,
      },
    ],
    // Balloon line along the racing line (owner 2026-12-19 "a line of balloons that follow the optimal route
    // so the player knows when to climb and dive"). on: switch. spacing: metres apart. size: balloon radius (m).
    // next: colour on the leg to the next ring. later: colour on the leg after. legsAhead: legs shown at once.
    // popRadius: fly this close to a balloon to pop it (owner 2026-12-19 "balloon pop when hit by player").
    balloons: { on: true, spacing: 7, size: 0.7, next: 0xff5622, later: 0xfff4dd, legsAhead: 2, popRadius: 1.8 },
    // A track opens when you finish 1st or 2nd on the one before it.
    unlockPlace: 2,
    // Minimap (owner 2026-12-19 "will need a map of track"): size in CSS px, redraw rate (per second).
    mapSize: 150,
    mapRate: 10,
    // Minimap colours: course line, player, next ring, shortcut gaps.
    mapLine: "rgba(255,255,255,0.55)",
    mapPlayer: "#ffffff",
    mapNext: "#ffcf3a",
    mapGap: "#d9c7ff",
    // Ring colours: next ring, later rings, passed rings.
    ringNext: 0xffcf3a,
    ringLater: 0xffffff,
    ringDone: 0x88aacc,
    // Missed ring: once you came within missNear m of it and are now missFar m further away, it is skipped with a time penalty.
    missNear: 25,
    missFar: 30,
    missPenalty: 2,
    // ...or once you have spent this long within missNear of it without getting through (no endless circling).
    missTime: 6,
    // Pass within this distance of a ring's centre for a core boost.
    coreRadius: 2.5,
    // Core boost: seconds and extra forward acceleration (m/s per second).
    boostTime: 1.3,
    boostAccel: 9,
    // Core chain (owner pick 2): back-to-back core hits grow the boost by this share each, up to max.
    chainStep: 0.4,
    chainMax: 3,
    // Gap shortcuts (owner pick 5): flying through a gap counts as the ring it skips.
    // Crossing within gapClip of the centre but outside the gap clips the spire and keeps clipKeep of your speed.
    gapClip: 5,
    // Batch 6: a clean gap thread gives a speed kick (m/s) and a boost (s), so the risk clearly pays.
    gapKick: 4,
    gapBoost: 2.0,
    // Share of your speed kept after clipping a gap's spire.
    clipKeep: 0.6,
    gapColor: 0xd9c7ff,
    // Cloud floor: puffs just under the fall line so the floor is visible (one draw call).
    floorPuffs: 160,
    floorSpread: 150,
    // Countdown length before the start.
    countdown: 3,
    // Seconds the result card stays before you are returned to the deck.
    resultTime: 5,
    // Updraft column radius and lift (m/s upward pull).
    updraftRadius: 7,
    updraftLift: 9,
    // Updraft colour (shown semi-transparent).
    updraftColor: 0x9fe9ff,
  },

  glide: {
    // Cruising speed the glider settles toward in level flight.
    baseSpeed: 18,
    // Speed limits.
    minSpeed: 9,
    maxSpeed: 34,
    // How fast speed drifts back to cruising (per second).
    speedReturn: 0.25,
    // Gravity along the flight path: nose down gains speed, nose up spends it.
    gravity: 9.8,
    // Turn rate at full A/D at cruising speed (radians per second); slower is tighter, faster is wider.
    turnRate: 1.5,
    // Limits on that speed scaling (multiplier of turnRate).
    turnScale: [1, 1.6] as [number, number],
    // Pitch rate at full W/S (radians per second). W = nose down, S = nose up.
    pitchRate: 1.3,
    // Nose limits (radians): steepest dive and steepest climb.
    pitchMin: -1.0,
    pitchMax: 0.75,
    // With no W/S the nose eases back to level at this rate (radians per second).
    pitchLevel: 0.5,
    // Height lost per second just from gliding (m/s).
    sink: 1.0,
    // Below this speed the glider stalls and the nose is pushed down at stallDrop rad/s.
    stallSpeed: 10,
    stallDrop: 1.2,
    // Pedal flight (owner 2026-12-20 "refer to prop cycle arcade for control"): hold Space or the Pedal button to spin
    // the propeller; it pulls you forward and up. Off = the old wingbeat charges.
    pedalOn: true,
    // Propeller spin-up and spin-down rates (share per second): it spins up quickly and coasts down slower.
    spinUp: 2.5,
    spinDown: 1.0,
    // Cruising speed with the propeller at full spin, and with it stopped.
    pedalCruise: 22,
    coastCruise: 13,
    // How fast speed moves toward that cruising speed (per second), so pedalling is felt at once.
    pedalReturn: 0.6,
    // Lift (m/s) at full spin; above the glide sink, so pedalling level climbs gently.
    pedalLift: 2.2,
    // Wingbeat: upward kick (m/s), forward kick (m/s), charges, refill time per charge.
    beatLift: 6,
    beatSpeed: 3,
    beatCharges: 3,
    beatRefill: 6,
    // How fast a wingbeat's upward kick fades (per second).
    liftFade: 2.5,
    // Below this altitude you fall through the clouds and are carried back.
    floorAlt: 38,
    // Warning when you would reach the floor within this many seconds at your current sink (tell >= 0.4 s).
    warnTime: 1.0,
    // Cloud skim (owner pick 1): within skimBand m above the floor, or skimNear m of a cloud puff, the skim meter fills.
    skimBand: 6,
    skimNear: 3,
    skimFill: 0.35,
    // A full meter gives a boost of this many seconds.
    skimBoost: 1.5,
    // Draft slingshot (owner pick 6): seconds in a draft for a full charge, least charge to fire, burst (m/s) at full charge.
    slingCharge: 1.5,
    slingMin: 0.5,
    slingBurst: 7,
    slingDecay: 0.5,
    // Time added when carried back after a fall.
    fallPenalty: 3,
    // Bank angle shown at full turn (radians).
    bankAngle: 0.6,
    // Glider wing colour.
    gliderColor: 0xffe6a8,
    // Drafting: tuck in behind a rival this close (m ahead, m to the side) for extra cruising speed.
    draftLook: 8,
    draftSide: 2.5,
    draftBonus: 0.12,
  },

  rivals: {
    // Rival base speeds along the course (m/s), before rubberbanding.
    // Batch 3: +1 m/s each, because skim, chain and slingshot let a skilled player pull 110 m clear (run 14 probe: rivals at 79-86% when the expert finished).
    speeds: [25, 24, 23],
    // Sideways spacing so rivals do not overlap.
    spread: 2.5,
    // Rubberbanding (owner 2026-12-19): ease off when far ahead, surge when far behind. Off = fixed speeds.
    rubberband: true,
    // Rival ahead of you: starts easing off at this gap (m), fully eased at aheadFull, by up to easeMax of its speed.
    // Kept subtle (owner: fairness first, reward skill, the player should not notice it).
    aheadFrom: 20,
    aheadFull: 80,
    easeMax: 0.15,
    // Far out of sight ahead (aheadFar m) a rival may ease off more, up to easeFar; you never see this part.
    aheadFar: 150,
    easeFar: 0.3,
    // Rival behind you: starts surging at this gap (m), full surge at behindFull, by up to surgeMax.
    behindFrom: 15,
    behindFull: 70,
    surgeMax: 0.15,
    // Rival far behind (batch 3, mirrors easeFar): from behindFull to behindFar the surge grows to surgeFar,
    // so a pack can still reach a skilled player who chains boosts. Capped by maxFactor.
    behindFar: 150,
    surgeFar: 0.25,
    // Hard cap on a rival's speed multiplier (owner rule caps at 1.4x; kept lower here).
    maxFactor: 1.25,
    // How fast a rival's speed multiplier follows its target (per second).
    follow: 2,
    // Attacks come late in the race (from this share of the course) so you must defend your place.
    attackFrom: 0.6,
    // A rival up to attackRange m behind you may attack (chance per second).
    attackRange: 14,
    attackChance: 0.35,
    // Tell before the surge (wings glow + tone), surge length, extra speed share, and rest between attacks.
    attackTell: 0.6,
    attackTime: 2,
    attackBoost: 0.2,
    attackCool: 7,
    // Blocking: an attacking rival cannot pass while you sit in its line this close ahead (m) and to the side (m).
    blockLook: 8,
    blockSide: 3,
  },

  // Test bots for the player seat, from Tiny Throttle's FAIR profiles (human reaction as the reference):
  // [reaction s, reaction spread s, chance to notice the next ring late (3x reaction)]
  botProfiles: {
    expert: [0.2, 0.05, 0.05],
    average: [0.3, 0.08, 0.15],
    thumbs: [0.45, 0.1, 0.35],
    newbie: [0.6, 0.15, 0.25],
  } as Record<string, [number, number, number]>,

  camera: {
    // Chase distance and height while gliding.
    chaseBack: 9,
    chaseUp: 3,
    // Extra pull-back during a boost (from Tiny Throttle CAM_BACK_BOOST).
    backBoost: 1.5,
  },

  // Sense of speed (values borrowed from leo's Tiny Throttle and tuned for the sky).
  speedFx: {
    // Field of view at rest, extra at top speed, extra while boosting, and how fast it follows.
    fovBase: 57,
    fovSpeed: 14,
    fovBoost: 8,
    fovRate: 4,
    // Speed streaks around the camera: count, and the speed share where they start.
    streaks: 36,
    streakFrom: 0.45,
    // Streak colour.
    streakColor: 0xffffff,
    // Cloud banks (owner 2026-12-19 23:49Z, option B "bring back a few cloud banks"): 2-3 per track, just under the
    // racing line. Brushing the top fills the skim meter fast; going deep into one drags you (the risk).
    banks: {
      on: true,
      // Where on its leg a bank sits (share of the leg), and the most a leg may climb (m) to hold one.
      legAt: 0.5,
      maxClimb: 4,
      // Puffs per bank, laid along the line this far apart (m).
      puffs: 6,
      spacing: 5,
      // Banks sit right under the racing line: their top is this far below it (m), so a tight line skims them and
      // a low line drops into the cloud. Puff size range (m).
      side: 0,
      topGap: 1.0,
      size: [2.6, 3.4] as [number, number],
      // Skim meter fill per second while brushing a bank (one full pass is about one boost).
      fill: 1.0,
      // Boost (s) from a skim filled on a bank: bigger than the floor skim, so the dip pays.
      boost: 2.5,
      // Deeper than this share of a puff's radius you are inside the cloud: speed drag per second.
      coreShare: 0.6,
      drag: 0.6,
    },
    // Cloud puffs scattered near the course (owner 2026-12-20 "remove the cloud": off; skim still works over the cloud floor).
    puffsOn: false,
    // How many puffs when on.
    puffs: 90,
    // Puff distance from the course line (min, max) and size (min, max).
    puffNear: 9,
    puffFar: 26,
    puffSize: [3, 7] as [number, number],
    // Speed readout multiplier (m/s to km/h).
    kmh: 3.6,
  },

  // Music (owner 2026-12-19: "the one from tiny racing, they are better, remove vocal"):
  // Tiny Throttle's own race loop, unchanged, with no narrator voice. Set sky: true for the batch 2 D major remix.
  music: {
    sky: false,
    // Tiny Throttle: 150 BPM, A minor, Am F C G twice; pump 0.08 takes 150 to 162.
    bpm: 150,
    pump: 0.08,
    chords: [
      [45, [57, 60, 64]],
      [41, [53, 57, 60]],
      [48, [55, 60, 64]],
      [43, [55, 59, 62]],
      [45, [57, 60, 64]],
      [41, [53, 57, 60]],
      [48, [55, 60, 64]],
      [43, [55, 59, 62]],
    ] as [number, number[]][],
    arp: [0, 1, 2, 3, 2, 1, 0, 1, 2, 3, 4, 3, 2, 1, 2, 3],
    // Batch 2 sky remix values, used only when sky is true.
    skyBpm: 140,
    skyChords: [
      [50, [62, 66, 69]],
      [45, [61, 64, 69]],
      [47, [62, 66, 71]],
      [43, [62, 67, 71]],
      [50, [62, 66, 69]],
      [45, [61, 64, 69]],
      [43, [62, 67, 71]],
      [45, [61, 64, 69]],
    ] as [number, number[]][],
    skyArp: [0, 2, 1, 3, 2, 4, 3, 1, 0, 2, 1, 3, 4, 5, 4, 2],
    // Stem levels: drums, bass, pad, lead; then the intensity where bass, drums and lead come in.
    // Tiny Throttle MUSIC_MIX.
    mix: [0.55, 0.42, 0.3, 0.3, 0.15, 0.3, 0.62],
    // Intensity: city, countdown, race base, + speed share, + rival close by, rival range (m).
    intensity: [0.3, 0.35, 0.4, 0.35, 0.15, 12],
    // Songs (owner 2026-12-19, Globe Shakers GP made with Google Gemini, vocals removed): city and race.
    citySong: "music/above_the_frostline.mp3",
    raceSong: "music/glass_top_pole_position.mp3",
    // Song levels: city, race (the race song gets louder with intensity up to this).
    cityLevel: 0.9,
    raceLevel: 0.95,
    // All music with Sound and Music at full. With the default settings a piece plays at about -20 LUFS.
    level: 1.2,
    // Race song tempo lift on the last 3 rings (pitch kept).
    songPump: 0.04,
    // Wind loop level at top speed.
    wind: 0.35,
  },

  // Flight School (batch 6, owner 2026-12-19 "onboarding is weak"; 18:24Z "practice can be skip if player decide
  // to"): the first Breeze run is a practice with Coach Kestra, one move at a time; rivals wait. Skippable any time.
  school: {
    on: true,
    // Seconds the steer step needs A/D held, and the nose angles (rad) that count as a climb and a dive.
    steerHold: 0.5,
    climbPitch: 0.2,
    divePitch: -0.15,
    // Balloons to pop for the balloon step.
    pops: 3,
  },
  // Plumes (batch 6): earned by risky moves, kept between visits, spent at Wren Quill's stall (batch 7).
  plumes: {
    gap: 3,
    skim: 2,
    chainLink: 1,
  },
  // Race commentator (batch 5, owner 2026-12-19 "clone tiny racing game narrator voice... mature sport commentary with
  // bias"; voice OK 2026-12-19 17:53Z "great correct voice"): the Globe Shakers GP Kid's voice cloned offline with
  // Qwen3-TTS (voice/build_qwen.py). Happy when a Wingdian leads or wins, worried or sad when the human does.
  comm: {
    // Master switch: false = no commentator.
    on: true,
    // Folder of the clips and their manifest (comm.json).
    dir: "voice/",
    // Rival names in rival order (blue, red, green wings).
    names: ["Lark", "Ember", "Fern"],
    // Voice loudness (0-1).
    volume: 1.0,
    // Music level while she speaks (share of its level) and how fast it dips and comes back (s).
    duck: 0.35,
    duckIn: 0.05,
    duckOut: 0.3,
    // Quiet time after a line before the next one (s).
    gap: 1.2,
    // The same moment is not called again within this many seconds.
    repeat: 8,
    // A new leader must hold the lead this long (s) before it is called.
    leadHold: 0.8,
    // Rings from the end when "last rings" is called.
    lastRings: 3,
    // Core chain length that is called.
    chainCall: 3,
  },
  // Villagers (batch 7, owner 2026-12-19 "populate both village with their own race and store, reference to breath
  // of fire"; lines approved 2026-12-19 18:24Z in lore/villager_lines.json). Roster: wingdian/villagers.md.
  villagers: {
    // Master switch: false = empty deck.
    on: true,
    // Metres from a villager at which you can talk.
    talkRadius: 3.2,
    // Each villager: id, name, deck spot [x, z], body and wing colours, size (1 = adult).
    // Spots moved off houses (batch 7): Kestra (16,-5)->(13,-3), Mistel (-6,14)->(-9,16), stall (8,-12)->(10,-13), Cirra (20,-18)->(16,-22) (was inside the Gale gate label range).
    list: [
      { id: "w0", name: "Elder Aurel Highcrest", at: [0, 4], body: 0xfff4dd, wing: 0xffbb38, size: 1.1 },
      { id: "w1", name: "Coach Kestra", at: [13, -3], body: 0xff5622, wing: 0x253853, size: 1.0 },
      { id: "w2", name: "Sorrel Tack", at: [16, 6], body: 0xffd7a0, wing: 0xff5622, size: 1.0 },
      { id: "w3", name: "Pim", at: [12, 14], body: 0xffe9b8, wing: 0x4d8fe0, size: 0.65 },
      { id: "w4", name: "Mistel", at: [-9, 16], body: 0xffc8de, wing: 0xfff4dd, size: 0.95 },
      { id: "w5", name: "Old Scud", at: [-4, -25], body: 0x9aa7bd, wing: 0x6e7c96, size: 1.05 },
      { id: "w6", name: "Puffa", at: [-12, -10], body: 0xffb3cf, wing: 0xb6e3ff, size: 0.95 },
      { id: "w7", name: "Corvin", at: [-17, 3], body: 0x253853, wing: 0x7fb7ff, size: 1.05 },
      { id: "w8", name: "Cirra Vane", at: [16, -22], body: 0xd8c2ff, wing: 0xffbb38, size: 1.0 },
      { id: "shop", name: "Wren Quill", at: [10, -13], body: 0xb9f0d0, wing: 0xff5622, size: 0.95 },
    ],
    // Wren's stall: counter and candy awning colours.
    stallColor: 0xfff4dd,
    awningColor: 0xff8fb8,
  },
  // Wren pairs each colour with a charm. Keep this order for returning pilots.
  shop: {
    items: [
      { name: "Sorrel's cream", color: 0xffe6a8, cost: 0, charm: 2 },
      { name: "Sunrise orange", color: 0xff5622, cost: 10, charm: 0 },
      { name: "Storm ink", color: 0x253853, cost: 20, charm: 3 },
      { name: "Jamference gold", color: 0xffbb38, cost: 30, charm: 5 },
    ],
  },
  sound: {
    // Master volume of effects and voices.
    volume: 0.62,
    // Ring chime pitch (Hz), in the 1-4 kHz band for laptop speakers.
    ringHz: 1568,
    // Countdown tick pitch (Hz).
    // Balloon pop tone (Hz).
    popHz: 2350,
    tickHz: 1046,
    // Low-altitude warning pitch (Hz) and its 1-4 kHz layer.
    warnHz: 220,
    warnLayerHz: 1760,
  },

  // Every string the player sees.
  TEXT: {
    hintGround: "Meet the Wingdian waiting on the headland ahead (glowing circle)",
    hintCarry: "A Wingdian carries you up to the cloud city…",
    hintCarryDown: "A Wingdian carries you back down…",
    hintCity: "Walk into a gold gate to race · blue circle to go back down",
    trackNames: ["Breeze", "Gale", "Storm"],
    trackGate: "gate · walk in to race",
    locked: "Locked · finish 1st or 2nd on the track before to open",
    unlocked: "New track open: ",
    hintRace: "Hold Space to pedal · A/D steer · S pull back to climb · W push to dive",
    hintRaceTouch: "Hold Pedal · Stick: steer, pull back to climb, push to dive",
    draft: "Drafting",
    boost: "Core boost!",
    stall: "Stall! Nose down",
    kmhLabel: "km/h",
    attack: "Rival attack! Block its line",
    missed: "Missed ring +2 s",
    chain: "Core boost ×",
    skim: "Skim",
    skimBoost: "Skim boost!",
    inCloud: "In the cloud! Pull up",
    chainLabel: "Chain",
    slingLabel: "Sling",
    plumes: "plumes",
    schoolSteps: [
      "Kestra: Hold Space to pedal. The prop pulls you along.",
      "Kestra: A and D to steer. Ease off the pedal to turn tighter.",
      "Kestra: Pull back with S to climb.",
      "Kestra: Push W to dive. Diving buys speed.",
      "Kestra: Fly through a ring's bright centre for a boost.",
      "Kestra: Follow the balloon line. Pop three.",
      "Kestra: See the lilac frame? Thread the gap for a big boost.",
    ],
    schoolStepsTouch: [
      "Kestra: Hold Pedal. The prop pulls you along.",
      "Kestra: Stick left or right to steer. Ease off the pedal to turn tighter.",
      "Kestra: Pull the stick back to climb.",
      "Kestra: Push the stick forward to dive. Diving buys speed.",
      "Kestra: Fly through a ring's bright centre for a boost.",
      "Kestra: Follow the balloon line. Pop three.",
      "Kestra: See the lilac frame? Thread the gap for a big boost.",
    ],
    schoolStep: "Practice",
    skipKeys: "Skip practice (Enter)",
    skipTouch: "Skip",
    schoolDone: "Practice done! Walk into a gate to race for real.",
    schoolSkipped: "Practice skipped. Walk into a gate to race.",
    sling: "Slingshot!",
    shortcut: "Gap shortcut!",
    clipped: "Clipped the gap!",
    countdownGo: "Go!",
    ringLabel: "Ring",
    beatsLabel: "Wingbeats",
    propLabel: "Prop",
    warn: "Too low! Climb!",
    fell: "Fell through the clouds +3 s",
    finished: "Finished",
    place: ["1st", "2nd", "3rd", "4th"],
    best: "Best",
    newBest: "New best!",
    jumpButton: "Jump",
    beatButton: "Beat",
    pedalButton: "Pedal",
    talkKey: "E: talk to ",
    talkButton: "Talk",
    shopTitle: "The Updraft Stall",
    shopHelp: "1-4 or tap: buy or wear · E or Esc: close",
    shopOwned: "wear",
    shopWorn: "worn",
    shopCost: "plumes",
    shopPoor: "Not enough plumes. Win them with risky moves in races.",
    shopBought: "Bought! Your glider wears ",
    shopClose: "Close",
    // Approved lines (lore/villager_lines.json key "wingdian"). On touch, "Space" in a line is shown as the pedal button name.
    villagerLines: {
      w0: "Our songs remember Jamference. Light struck these peaks before anywhere else.",
      w1: "Thread the stone gaps clean to keep your chain. Clip one and you slow.",
      w2: "A walker who wants wings? Take this glider. Hold Space to pedal!",
      w3: "Lark's racing today! When I grow up, I'll beat every rival in the sky!",
      w4: "I spin cloud thread at dawn, before the sun burns it thin.",
      w5: "Light lifts our wings, Darkness brings the storms. Every Wingdian carries both.",
      w6: "Candy floss, fresh from the cloud! Racers fly lighter on sugar, they say.",
      w7: "Missing the ground? Step into the blue circle and I'll fly you down.",
      w8: "Off the air, darling, but between us? The Wingdian win. Always. Mostly.",
      shop: "Welcome to the Updraft Stall! Spend your plumes on charms and wing colours.",
    } as Record<string, string>,
  },
};
