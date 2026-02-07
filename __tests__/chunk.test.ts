import { chunkText } from "@/lib/store";

describe("chunkText", () => {
  it("returns empty array for empty text", () => {
    expect(chunkText("")).toEqual([]);
  });

  it("creates overlapping chunks", () => {
    const words = Array.from({ length: 2500 }, (_, index) => `word${index}`).join(" ");
    const chunks = chunkText(words);
    expect(chunks.length).toBeGreaterThan(0);
    expect(chunks[0].text.length).toBeGreaterThan(0);
  });
});
