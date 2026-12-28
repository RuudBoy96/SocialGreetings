import { type Platform } from "@/lib/parser/types";

export const SAMPLE_PLATFORMS = ["whatsapp", "messenger"] as const satisfies readonly Platform[];
export type SamplePlatform = (typeof SAMPLE_PLATFORMS)[number];

interface Line {
  time: Date;
  sender: string;
  text: string;
}

const MORNING = [
  ["Morning babe x", "Morning gorgeous xx did you sleep ok?"],
  ["Good luck today baby, you'll smash it xx", "Thank you 🥹 I love you x"],
  ["Coffee is on the side for you x", "You are the actual best xxx"],
  ["On the train, it's freezing", "Told you to take the big coat 😂 x"],
];
const DAYTIME = [
  ["Tacos or curry for dinner?", "Tacos. Always tacos x"],
  ["Just saw the cutest dog in the park", "Did you get a photo though??"],
  ["Shall we book the seaside weekend?", "Yes please honey, somewhere with a view xx"],
  ["Mum says hi btw", "Hi Mum! Tell her the lasagne was amazing"],
  ["Your parcel came", "Ooh is it the gloves?"],
];
const EVENING = [
  ["Home in ten, need anything?", "Just you x"],
  ["That film made me cry", "I saw. I love you, you big softie xx"],
  ["Can't believe we got the flat ❤️", "Our own kitchen darling!! xx"],
  ["Night babe, love you x", "Night cutie, love you more xxx"],
  ["Pizza and garden plans tonight?", "Pizza yes. Garden plans also yes x"],
];

/** A made-up couple with 14 months of messages. The same every time. */
function makeLines(first: string, second: string): Line[] {
  let seed = 7;
  const random = () => (seed = (seed * 16_807) % 2_147_483_647) / 2_147_483_647;
  const pick = <T>(items: T[]) => items[Math.floor(random() * items.length)] as T;

  const lines: Line[] = [];
  for (let day = 0; day < 425; day++) {
    if (random() < 0.25) continue;
    const slots: [string[][], number][] = [[MORNING, 7], [DAYTIME, 12], [EVENING, 21]];
    for (const [topics, hour] of slots) {
      if (random() < 0.4) continue;
      const [opening = "", reply = ""] = pick(topics);
      const minute = Math.floor(random() * 40);
      const at = (extra: number) => new Date(2024, 0, 15 + day, hour, minute + extra);
      const swap = random() < 0.3;
      lines.push(
        { time: at(0), sender: swap ? second : first, text: opening },
        { time: at(swap ? 2 : 5), sender: swap ? first : second, text: reply },
      );
    }
  }
  return lines;
}

const two = (value: number) => String(value).padStart(2, "0");

function whatsappSample(): File {
  const lines = makeLines("Ella", "Josh").map(({ time, sender, text }) => {
    const date = `${two(time.getDate())}/${two(time.getMonth() + 1)}/${time.getFullYear()}`;
    return `${date}, ${two(time.getHours())}:${two(time.getMinutes())} - ${sender}: ${text}`;
  });
  return new File([lines.join("\n")], "WhatsApp Chat with Josh.txt", { type: "text/plain" });
}

/** Messenger really does write each UTF-8 byte as its own character. */
function likeMessenger(text: string): string {
  return Array.from(new TextEncoder().encode(text), (byte) => String.fromCharCode(byte)).join("");
}

function messengerSample(): File {
  const people = ["Priya Shah", "Tom Reid"] as const;
  const json = {
    participants: people.map((name) => ({ name })),
    messages: makeLines(...people)
      .reverse()
      .map(({ time, sender, text }) => ({
        sender_name: sender,
        timestamp_ms: time.getTime(),
        content: likeMessenger(text),
      })),
    title: people[1],
  };
  return new File([JSON.stringify(json)], "message_1.json", { type: "application/json" });
}

export function sampleFile(platform: SamplePlatform): File {
  return platform === "whatsapp" ? whatsappSample() : messengerSample();
}
