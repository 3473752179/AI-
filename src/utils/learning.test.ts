import { describe, expect, it } from "vitest";

import { calculateScore, formatDuration, getProgressPercentage } from "@/utils/learning";

describe("learning utils", () => {
  it("calculates progress percentage", () => {
    const percentage = getProgressPercentage([
      { chapterId: "1", title: "A", status: "completed", updatedAt: "" },
      { chapterId: "2", title: "B", status: "in_progress", updatedAt: "" },
      { chapterId: "3", title: "C", status: "not_started", updatedAt: "" },
    ]);
    expect(percentage).toBe(50);
  });

  it("scores quiz answers", () => {
    const result = calculateScore(
      [
        {
          id: "q-1",
          chapterId: "chapter-1",
          difficulty: "easy",
          type: "single_choice",
          stem: "question",
          options: ["A", "B"],
          answer: "A",
          explanation: "",
        },
      ],
      { "q-1": "A" },
    );
    expect(result.score).toBe(100);
    expect(result.wrongIds).toHaveLength(0);
  });

  it("formats duration in readable Chinese", () => {
    expect(formatDuration(125)).toBe("2 分 5 秒");
  });
});
