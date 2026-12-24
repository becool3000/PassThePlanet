// The voices of Queen Nymara and the Headland Guardian. Each line has a
// recording, found by its words. The Queen also tells the opening film, so both
// are spoken by the same voice.
import { hush, speak } from "./audio";

// The words, the file in public/voice and how many seconds it lasts.
const lines: [string, string, number][] = [
  ["Three threads of light, freely given. Stand beside me, Caelumbra, and watch the dark.", "nymara_raise_0", 7.1],
  ["Copper remembers every hand that warmed it. Let us see whether light does too.", "nymara_raise_2", 5.9],
  ["One bridge more, and the highest. Look up, little drop. That is where the wind went.", "nymara_raise_3", 6.7],
  ["Three notes sank my city. Now they will carry us.", "nymara_raise_4", 4.9],
  ["Fire behind us, the dark below us, and only this between. Hold steady.", "nymara_raise_5", 6.3],
  ["The ice kept its promise and held. So will this.", "nymara_raise_6", 4.2],
  ["The stars have leaned in to see. We must not keep them waiting.", "nymara_raise_7", 4.5],
  ["Three notes, out of an empty sky. I heard them on the night our city sank.", "nymara_bells_1", 6.5],
  ["They rang from this island. I thought they were mourning us. They were a warning.", "nymara_bells_2", 5.5],
  ["I lost my mother’s comb that night. The sea never gave it back.", "nymara_bells_3", 4.7],
  ["I remember now. On the night our city sank, the ground beneath it was opening.", "nymara_memory_1", 5.9],
  ["The Guardian did not push us under. It laid our city over the wound, like a hand.", "nymara_memory_2", 6.3],
  ["She wore this on the night of the three notes. Thank you. I shall wear it now.", "nymara_comb", 5.3],
  ["For the city, and for the hand that covered it.", "nymara_shard", 3.6],
  ["Three notes, out of an empty sky. Only this time they are going up.", "nymara_flower", 5.9],
  ["Before there were rivers, Light met Darkness. One stray spark of Jamference slipped away. And here you are, standing upon my shore.", "nymara_intro", 11.1],
  ["Breathe as the Aletians do. Swim beneath the silver arches and find the five pearls our city lost.", "nymara_gift", 7.8],
  ["Follow the shells down to the palace. The last pearl lies below the blue, where the sleeping giant dreams.", "nymara_hint", 7.5],
  ["All five! Bring them to the shell at the Pearl Palace. I will meet you in its reflection.", "nymara_pearls", 6.3],
  ["When I polish the pearls, I can see you swimming in them now. You’re part of our story, Caelumbra.", "nymara_crown", 6.8],
  ["Old one. All those years I believed that you had pushed us under.", "nymara_thanks_1", 5.0],
  ["You were in time. Thank you.", "nymara_thanks_2", 2.4],
  ["Caelumbra. Did you feel that?", "guardian_felt", 2.8],
  ["That is not the tide. It is coming up from below.", "guardian_tide", 4.0],
  ["The colour. Caelumbra, look at the colour.", "guardian_colour", 3.9],
  ["Caelumbra. Something under the world has woken.", "guardian_wake_1", 4.5],
  ["It is the Hollow. It has drunk the colour from every land, and everyone who lived there.", "guardian_wake_2", 6.8],
  ["With no heart to hold them, the lands have come apart. Mend them, and they will find each other again.", "guardian_wake_3", 7.7],
  ["You still shine. Take up your blade, and begin where the headland is torn.", "guardian_wake_4", 6.1],
  ["The colour comes home. Look, the grass remembers how to stand.", "guardian_home_1", 5.6],
  ["And listen. The people it took are coming back with their land.", "guardian_home_2", 5.0],
  ["That is a shard of the planet’s heart, Caelumbra. The Hollow broke it into eight.", "guardian_home_3", 6.4],
  ["Seven more rifts, and each one leads down. But the other lands are adrift now, and no one can leap so far.", "guardian_home_4", 8.8],
  ["Help the people here. The light they give you will hold. Three kindnesses will reach the Copper Bluffs.", "guardian_home_5", 8.0],
  ["Two shards. The planet turned over in its sleep just now. Did you feel it?", "guardian_shards_2", 6.1],
  ["Three. It knows your step, Caelumbra. It has begun to listen for you.", "guardian_shards_3", 6.1],
  ["In all the ages I have stood here, it has never spoken.", "guardian_shards_4", 4.6],
  ["One rift left. I have stood against the Hollow since the first morning, and never asked what it wanted.", "guardian_shards_7", 8.1],
  ["Eight shards. The heart is whole, and it is beating.", "guardian_shards_8a", 5.0],
  ["The way to the core is waking. Do what you can for the Highlands first. It will hold you up.", "guardian_shards_8b", 7.2],
  ["There. Light, all the way across. Tread softly, and do not look down for too long.", "guardian_bridge_0", 7.2],
  ["The bells have built you a road, one note at a time. There is only snow at the end of it.", "guardian_bridge_4", 7.3],
  ["The heart is ready, and so are you. The way down is open, where the first rift was.", "guardian_down", 6.8],
  ["Caelumbra, stop. Your blade goes through because there is nothing there to cut.", "guardian_empty_1", 5.8],
  ["It has never been full. Not once. Bring it the light.", "guardian_empty_2", 4.9],
  ["Caelumbra. Look. Look at all of it.", "guardian_flower_1", 4.2],
  ["I stood guard all those ages against something that was only lonely.", "guardian_flower_2", 5.6],
  ["I put my hand out to catch you. I have always been slow.", "guardian_flower_3", 4.7],
  ["The last bell rang under the water. I put my hand out to catch the city.", "guardian_stone", 5.9],
];
// Says these one after another, and gives the seconds that they take in all.
// Words with no recording take none.
export function voiced(...words: string[]) {
  // A count of pearls may come before a line.
  const found = words.flatMap((w) => lines.filter((l) => w.endsWith(l[0])));
  if (!found.length) return 0;
  const seconds = found.reduce((sum, l) => sum + l[2] + 0.35, 0);
  void speak(
    found.map((l) => "voice/" + l[1] + ".mp3"),
    seconds,
  );
  return seconds;
}
export const silence = hush;
