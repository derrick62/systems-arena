jest.mock("../../services/sessionService", () => ({ endSession: jest.fn() }));
jest.mock("../../controllers/admin/adminControllerUtils", () => ({
  assertPermission: jest.fn(),
  recordAudit: jest.fn(),
}));

const db = require("../../config/database");
const sessionsController = require("../../controllers/admin/sessionsController");

describe("admin sessionsController", () => {
  afterEach(() => jest.restoreAllMocks());

  test("loads every round's submissions with one batched query", async () => {
    const rounds = [
      { round_id: 11, round_number: 1 },
      { round_id: 12, round_number: 2 },
      { round_id: 13, round_number: 3 },
    ];
    const query = jest.spyOn(db, "query")
      .mockResolvedValueOnce([[{ session_id: 7, status: "completed" }], []])
      .mockResolvedValueOnce([rounds, []])
      .mockResolvedValueOnce([[
        { submission_id: 3, round_id: 12 },
        { submission_id: 1, round_id: 11 },
        { submission_id: 2, round_id: 11 },
      ], []]);
    const req = { params: { id: "7" } };
    const res = { json: jest.fn() };
    const next = jest.fn();

    await sessionsController.getSessionDetail(req, res, next);

    expect(query).toHaveBeenCalledTimes(3);
    expect(query.mock.calls[2][0]).toContain("s.round_id IN (?, ?, ?)");
    expect(query.mock.calls[2][1]).toEqual([11, 12, 13]);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      data: expect.objectContaining({
        rounds: [
          expect.objectContaining({ round_id: 11, submissions: [
            expect.objectContaining({ submission_id: 1 }),
            expect.objectContaining({ submission_id: 2 }),
          ] }),
          expect.objectContaining({ round_id: 12, submissions: [
            expect.objectContaining({ submission_id: 3 }),
          ] }),
          expect.objectContaining({ round_id: 13, submissions: [] }),
        ],
      }),
    });
    expect(next).not.toHaveBeenCalled();
  });

  test("uses only two queries when a session has no rounds", async () => {
    const query = jest.spyOn(db, "query")
      .mockResolvedValueOnce([[{ session_id: 7 }], []])
      .mockResolvedValueOnce([[], []]);
    const res = { json: jest.fn() };

    await sessionsController.getSessionDetail(
      { params: { id: "7" } },
      res,
      jest.fn(),
    );

    expect(query).toHaveBeenCalledTimes(2);
  });
});
