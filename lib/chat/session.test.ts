import { describe, expect, it } from "vitest";

import { ChatSession } from "./session";
import type { ChatSummary } from "./protocol";

const open = (session: ChatSession, content: string, name = "a.txt") =>
  session.run({ id: 1, action: "open", input: { files: [new File([content], name)] } }) as Promise<ChatSummary[]>;

describe("ChatSession", () => {
  it.each(["whatsapp", "messenger"] as const)("fills every stat from the %s sample", async (platform) => {
    const session = new ChatSession();
    const [chat] = (await session.run({ id: 1, action: "openSample", input: { platform } })) as ChatSummary[];
    expect(chat).toMatchObject({ platform, needsPeople: false });
    const options = { people: chat?.suggestedPeople ?? [] };
    const stats = await session.run({ id: 2, action: "analyse", input: { chatId: chat?.id ?? "", options } });
    expect(Object.values(stats)).not.toContain(null);
    expect(stats).toMatchObject({ iLoveYou: { total: expect.any(Number) as number } });
    if ("loveByMonth" in stats) {
      expect(stats.loveByMonth.every((month) => month.count > 0)).toBe(true);
      expect(stats.petNames.names.length).toBeGreaterThan(3);
    }
  });

  it("summarises a group without sending its messages", async () => {
    const lines = ["Ann: secret one", "Bob: secret two", "Bob: secret", "Cat: secret", "Ann: secret"];
    const [chat] = await open(new ChatSession(), lines.map((l) => `15/01/2024, 09:30 - ${l}`).join("\n"));
    expect(chat).toMatchObject({ needsPeople: true, messageCount: 5 });
    expect(chat?.suggestedPeople.map((p) => p.name)).toEqual(["Ann", "Bob"]);
    expect(JSON.stringify(chat)).not.toContain("secret");
  });

  it("reads the same file again with the other date order", async () => {
    const session = new ChatSession();
    const [guess] = await open(session, "03/04/2024, 09:30 - Ann: hi");
    const [fixed] = (await session.run({ id: 2, action: "reopen", input: { hints: { dateOrder: "mdy" } } })) as ChatSummary[];
    expect([guess?.firstDate, fixed?.firstDate]).toEqual(["2024-04-03", "2024-03-04"]);
  });

  it("forgets the last chat when the next file cannot be read", async () => {
    const session = new ChatSession();
    const [chat] = await open(session, "15/01/2024, 09:30 - Ann: hi");
    await expect(open(session, "nope")).rejects.toMatchObject({ code: "unknown-format" });
    const input = { chatId: chat?.id ?? "", options: { people: [] } };
    await expect(session.run({ id: 3, action: "analyse", input })).rejects.toMatchObject({ code: "not-open" });
  });
});

describe("very long messages", () => {
  const hostile = [" ", "\n", " \n", "<attached: ", "x", "xo", "love ", "love you ", "babe", "i really ", "i love ", "i love the ", "i love a x ", "we   love ❤️", "(file attached", "https://", "l", "'", "❤️ ", "omitted "];
  it.each(hostile)("stays quick when %j is repeated", async (part) => {
    const session = new ChatSession();
    const text = `15/01/2024, 09:30 - Ann: a${part.repeat(300_000)}!`;
    const started = performance.now();
    const [chat] = await open(session, text);
    const input = { chatId: chat?.id ?? "", options: { people: chat?.suggestedPeople ?? [], excludeWords: ["love you"] } };
    await session.run({ id: 2, action: "analyse", input }).catch(() => undefined);
    expect(performance.now() - started).toBeLessThan(3000);
  }, 20_000);
});
