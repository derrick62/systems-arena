import { getStarterCode, isStarterCode } from "../../pages/Arena/utils/languageTemplates";
import { calculateRoundTime } from "../../pages/Arena/hooks/useArenaRoundTimer";
import {
  buildFinalMatchCopy,
  buildMatchReflection,
  buildRoundReflection,
  getRoundCopy,
  idsEqual,
  resolveMatchWinnerId,
} from "../../pages/Arena/utils/matchReflection";
import { getJudgeLabel } from "../../pages/Arena/utils/submissionStatus";

describe("Arena pure helpers", () => {
  describe("round timer helpers", () => {
    beforeEach(() => {
      jest.useFakeTimers();
      jest.setSystemTime(new Date("2026-07-02T10:00:00.000Z"));
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    test("calculates reading and total time from server timestamps", () => {
      const time = {
        readingEnd: "2026-07-02T10:00:10.000Z",
        end: "2026-07-02T10:01:00.000Z",
      };

      expect(calculateRoundTime(time)).toMatchObject({
        total: 60,
        reading: 10,
        isReading: true,
        isCoding: false,
      });
    });

    test("identifies coding phase after reading time ends", () => {
      const time = {
        readingEnd: "2026-07-02T09:59:55.000Z",
        end: "2026-07-02T10:00:30.000Z",
      };

      expect(calculateRoundTime(time)).toMatchObject({
        total: 30,
        reading: 0,
        isReading: false,
        isCoding: true,
      });
    });

    test("clamps expired rounds to zero", () => {
      const time = {
        readingEnd: "2026-07-02T09:59:00.000Z",
        end: "2026-07-02T09:59:30.000Z",
      };

      expect(calculateRoundTime(time)).toMatchObject({
        total: 0,
        reading: 0,
        isReading: false,
        isCoding: false,
      });
    });
  });

  describe("language templates", () => {
    test("returns C++ starter code and recognizes it despite whitespace changes", () => {
      const starter = getStarterCode("cpp");

      expect(starter).toContain("#include <iostream>");
      expect(starter).toContain("int main()");
      expect(isStarterCode(`\n${starter}\n`, "cpp")).toBe(true);
    });

    test("does not treat custom code as unchanged starter code", () => {
      const customCode = `${getStarterCode("cpp")}\ncout << \"done\";`;

      expect(isStarterCode(customCode, "cpp")).toBe(false);
    });
  });

  describe("winner resolution", () => {
    test("prefers explicit winner fields from the event payload", () => {
      expect(
        resolveMatchWinnerId(
          { matchWinnerId: 42, winnerId: 7 },
          { player1Id: 7, player2Id: 42 },
        ),
      ).toBe(42);
    });

    test("falls back to round winner when match winner is missing", () => {
      expect(resolveMatchWinnerId({ roundWinnerId: "user-2" }, {})).toBe("user-2");
    });

    test("infers winner from final lives when explicit winner is missing", () => {
      expect(
        resolveMatchWinnerId(
          { player1Lives: 1, player2Lives: 0 },
          { player1Id: "p1", player2Id: "p2" },
        ),
      ).toBe("p1");
    });

    test("returns null for tied final lives", () => {
      expect(
        resolveMatchWinnerId(
          { player1Lives: 0, player2Lives: 0 },
          { player1Id: "p1", player2Id: "p2" },
        ),
      ).toBeNull();
    });

    test("compares numeric and string ids safely", () => {
      expect(idsEqual(7, "7")).toBe(true);
      expect(idsEqual(null, "7")).toBe(false);
    });
  });

  describe("copy and reflection builders", () => {
    test("builds final copy for won, lost, and draw outcomes", () => {
      expect(buildFinalMatchCopy({ winnerId: 1, userId: "1", isSolo: false })).toEqual({
        result: "Won",
        message: "Congratulations! You won the match!",
      });

      expect(buildFinalMatchCopy({ winnerId: null, userId: "1", isSolo: false })).toEqual({
        result: "Draw",
        message: "It's a draw! Well played.",
      });
    });

    test("builds round reflection from problem and socket data", () => {
      expect(
        buildRoundReflection({
          data: { winnerId: "u1", outcome: "correct", roundNumber: 2 },
          problem: { title: "Two Sum", concept: "Arrays" },
          roundData: {},
          userId: "u1",
        }),
      ).toMatchObject({
        roundNumber: 2,
        problemTitle: "Two Sum",
        concept: "Arrays",
        outcome: "correct",
        result: "won",
      });
    });

    test("marks timeout round reflections as missed", () => {
      expect(
        buildRoundReflection({
          data: { outcome: "timeout_solo" },
          problem: null,
          roundData: { title: "Fallback title", concept: "Loops" },
          userId: "u1",
        }),
      ).toMatchObject({
        problemTitle: "Fallback title",
        concept: "Loops",
        outcome: "timeout solo",
        result: "missed",
      });
    });

    test("summarizes match reflection totals and focus", () => {
      expect(
        buildMatchReflection({
          result: "Lost",
          message: "Better luck next time!",
          rewards: [],
          rounds: [
            { result: "lost", concept: "Arrays" },
            { result: "missed", concept: "Loops" },
          ],
          problem: {},
          session: { session_id: 12 },
          isSolo: false,
        }),
      ).toMatchObject({
        concept: "Arrays",
        sessionId: 12,
        totals: {
          rounds: 2,
          cleanSolves: 0,
          wins: 0,
          losses: 1,
          missed: 1,
        },
      });
    });

    test("returns round overlay copy for timeout and user win", () => {
      expect(getRoundCopy({ outcome: "timeout" }, "u1")).toMatchObject({
        title: "Time Expired",
        isPositive: false,
      });

      expect(getRoundCopy({ winnerId: "u1" }, "u1")).toMatchObject({
        title: "Round Won",
        isPositive: true,
      });
    });
  });

  describe("submission status", () => {
    test("maps judge status labels and falls back to raw status", () => {
      expect(getJudgeLabel({ status: "CORRECT" })).toBe("Accepted");
      expect(getJudgeLabel(null, "CUSTOM_STATUS")).toBe("CUSTOM_STATUS");
      expect(getJudgeLabel()).toBe("Submission Result");
    });
  });
});
