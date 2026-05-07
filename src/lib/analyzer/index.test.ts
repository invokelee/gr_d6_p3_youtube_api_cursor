import { describe, expect, it } from "vitest";
import { analyzeVideoText } from "./index";

describe("analyzeVideoText", () => {
  it("extracts keywords and sentiment from mixed ko/en text", () => {
    const r = analyzeVideoText(
      "김혜성 다저스 데뷔 첫 홈런 대박! Dodgers Kim Hye Seong home run amazing.",
    );
    expect(r.keywords.length).toBeGreaterThan(0);
    expect(["positive", "neutral", "negative"]).toContain(r.sentimentLabel);
    expect(r.summaryText.length).toBeGreaterThan(0);
  });
});
