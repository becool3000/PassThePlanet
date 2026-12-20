// Guardians: every count, size, speed and timing for the giant stone heads that creep across
// the planet one head-length per in-game day, and only while no one is looking.
// Design note approved by leo 2026-12-20 (3 Guardians, 6 min day, 3 m step).
export const GUARDIAN = {
  // Master switch: false removes the Guardians entirely (the URL flag ?noguardians does the same, for perf baselines).
  enabled: true,
  // Seconds of real time in one in-game day. Matches the sun cycle in main.ts (2*PI over 360 s). leo 2026-12-20.
  dayLength: 360,
  // Metres a Guardian moves each in-game day: one head-length (front to back). leo 2026-12-20.
  stepLength: 3,
  // Seconds one step takes to glide, counted only while the Guardian is unseen.
  glideTime: 20,
  // Most steps a Guardian can owe after being watched for whole days; extra days are lost.
  maxOwed: 2,
  // Furrows (earth mounds) kept behind each Guardian, one per finished step.
  furrowsKept: 6,
  // Beyond this distance (metres) the fog hides a Guardian, so it counts as unseen.
  hideDistance: 310,
  // Radius (metres) of the sphere used for the camera-view test (covers the whole head).
  viewRadius: 3.2,
  // Radius (metres) the player cannot walk into around each head.
  blockRadius: 1.9,
  // Terrain height (metres) a step must land on; lower is beach or sea, so the Guardian turns.
  minLand: 1.5,
  // How far (degrees) a Guardian turns when blocked: a random angle between these two.
  turnMin: 30,
  turnMax: 90,
  // After 6 blocked tries, how far (degrees) it may turn instead, so a dead end has an exit.
  turnBackMin: 90,
  turnBackMax: 180,
  // Quarrels start within this many degrees either side of the line from the Guardian to the player.
  quarrelSpread: 75,
  // Places a Guardian never steps into: direction (before normalising) and radius in metres.
  // Spawn headland (covers the Wingdian meeting circle and the Molepeople cave mouth), and the
  // ground under the cloud city (0.3 rad toward the first facing).
  blocked: [
    { dir: [0, 1, 0] as [number, number, number], radius: 38 },
    { dir: [0, 0.955, -0.296] as [number, number, number], radius: 38 },
  ],
  // The three Guardians: where each starts (direction before normalising) and a point it heads toward.
  // The first stands about 60 m ahead-left of spawn so a new player meets it.
  heads: [
    { at: [-0.136, 0.977, -0.162], toward: [-1, 0.3, -0.3] },
    { at: [0.7, -0.7, 0], toward: [0, -1, 0.3] },
    { at: [0.5, 0.3, 0.8], toward: [1, 0, 0] },
  ] as { at: [number, number, number]; toward: [number, number, number] }[],
  // How far (metres) the head's base sits below the ground: the body is buried.
  sink: 0.6,
  // Head size in metres: width, height above its base, depth (depth = one head-length = stepLength).
  size: [2.6, 4, 3] as [number, number, number],
  // Colours: human explorer palette (cream stone, ink, orange band, gold eyes) plus earth for mounds.
  colors: {
    // Stone of the head.
    stone: 0xfff4dd,
    // Brow, mouth.
    ink: 0x253853,
    // Head band.
    band: 0xff5622,
    // Eyes.
    eye: 0xffbb38,
    // Earth collar and furrows.
    earth: 0x8a6a4a,
  },
  // Eye glow strength (emissive), so the eyes read at dusk.
  eyeGlow: 0.6,
  // Seed for the turn angles, so every run is the same.
  seed: 4242,
  // Peacekeeping (batch 2, leo 2026-12-20): villagers of different races quarrel; a Guardian that
  // spots it moves in plain sight, rises between them and pushes them apart. Ground only: the
  // Wingdian sky and the Molepeople cavern are separate planes. Sea stays off-limits.
  peace: {
    // Switch for quarrels and Guardians stepping in.
    enabled: true,
    // Rarity (leo 2026-12-20: "an uncommon sight"). With a 6 min day: first quarrel no earlier than
    // 12 min in, at least 18 min between quarrels, about 35 min apart on average (run8: 7 in 40 days).
    // No quarrel before this in-game day (day 0 is the first).
    firstDay: 2,
    // At least this many in-game days between two quarrels.
    minGapDays: 3,
    // Chance (0-1) that an allowed day has a quarrel.
    chancePerDay: 0.25,
    // A day's quarrel starts at a random time between these two fractions of the day.
    earliest: 0.2,
    latest: 0.8,
    // Metres from the chosen Guardian, on the side facing the player, where the quarrel starts (leo 2026-12-20).
    // If no room there, 70% and 40% of it are tried, then the other Guardians.
    distance: 15,
    // A Guardian spots a quarrel within this many metres.
    spotRange: 40,
    // Seconds of shouting before a Guardian reacts (the tell; fairness rule says at least 0.4 s).
    tellTime: 1.5,
    // Seconds the Guardian shakes in place before it moves (second tell).
    alertTime: 1,
    // Metres per second while the Guardian surges to the quarrel.
    surgeSpeed: 4,
    // Metres the Guardian rises out of the earth (shows its shoulders).
    riseHeight: 2.4,
    // Seconds to rise.
    riseTime: 1,
    // Seconds it stands risen between the two.
    holdTime: 3,
    // Seconds to sink back.
    sinkTime: 2,
    // Metres each villager is pushed away from the Guardian.
    pushApart: 4,
    // Metres each villager stands from the quarrel centre while quarrelling.
    gap: 1.4,
    // Seconds the villagers sit, calmed, before they leave.
    sitTime: 5,
    // Seconds a quarrel lasts if no Guardian comes.
    giveUp: 25,
    // Shoves per second while quarrelling.
    shoveRate: 2.2,
    // Colours of the two villagers: a Moleperson (ink fur, gold lamp) and a Wingdian (cream, orange wings).
    mole: { body: 0x253853, accent: 0xffbb38 },
    wing: { body: 0xfff4dd, accent: 0xff5622 },
    // Colour of the quarrel ring on the ground.
    ring: 0xff5622,
  },
};
