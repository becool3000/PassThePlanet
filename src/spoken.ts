// Queen Nymara's voice. Each of her lines has a recording, found by its words.
// She also tells the opening film, so both are spoken by the same voice.
import { hush, speak } from "./audio";

// The words, the file in public/voice and how many seconds it lasts.
const lines: [string, string, number][] = [
  ["Three threads of light, freely given. Stand beside me, Caelumbra, and watch the dark.", "raise_0", 7.1],
  ["Copper remembers every hand that warmed it. Let us see whether light does too.", "raise_2", 5.9],
  ["One bridge more, and the highest. Look up, little drop. That is where the wind went.", "raise_3", 6.7],
  ["Three notes sank my city. Now they will carry us.", "raise_4", 4.9],
  ["Fire behind us, the dark below us, and only this between. Hold steady.", "raise_5", 6.3],
  ["The ice kept its promise and held. So will this.", "raise_6", 4.2],
  ["The stars have leaned in to see. We must not keep them waiting.", "raise_7", 4.5],
  ["Three notes, out of an empty sky. I heard them on the night our city sank.", "bells_1", 6.5],
  ["They rang from this island. I thought they were mourning us. They were a warning.", "bells_2", 5.5],
  ["I lost my mother’s comb that night. The sea never gave it back.", "bells_3", 4.7],
  ["I remember now. On the night our city sank, the ground beneath it was opening.", "memory_1", 5.9],
  ["The Guardian did not push us under. It laid our city over the wound, like a hand.", "memory_2", 6.3],
  ["She wore this on the night of the three notes. Thank you. I shall wear it now.", "comb", 5.3],
  ["For the city, and for the hand that covered it.", "shard", 3.6],
  ["Three notes, out of an empty sky. Only this time they are going up.", "flower", 5.9],
  ["Before there were rivers, Light met Darkness. One stray spark of Jamference slipped away. And here you are, standing upon my shore.", "intro", 11.1],
  ["Breathe as the Aletians do. Swim beneath the silver arches and find the five pearls our city lost.", "gift", 7.8],
  ["Follow the shells down to the palace. The last pearl lies below the blue, where the sleeping giant dreams.", "hint", 7.5],
  ["All five! Bring them to the shell at the Pearl Palace. I will meet you in its reflection.", "pearls", 6.3],
  ["When I polish the pearls, I can see you swimming in them now. You’re part of our story, Caelumbra.", "crown", 6.8],
];
// Says these one after another, and gives the seconds that they take in all.
// Words with no recording take none.
export function voiced(...words: string[]) {
  // A count of pearls may come before a line.
  const found = words.flatMap((w) => lines.filter((l) => w.endsWith(l[0])));
  if (!found.length) return 0;
  const seconds = found.reduce((sum, l) => sum + l[2] + 0.35, 0);
  void speak(
    found.map((l) => "voice/nymara_" + l[1] + ".mp3"),
    seconds,
  );
  return seconds;
}
export const silence = hush;
