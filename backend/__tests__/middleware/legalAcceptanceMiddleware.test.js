jest.mock("../../services/legalDocumentService", () => ({
  getAcceptanceStatus: jest.fn(),
}));

const legalDocumentService = require("../../services/legalDocumentService");
const {
  clearLegalAcceptanceCache,
  requireCurrentLegalAcceptance,
} = require("../../middleware/legalAcceptanceMiddleware");

const invoke = async (userId = 7) => {
  const req = { user: { userId } };
  const res = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
  };
  const next = jest.fn();
  await requireCurrentLegalAcceptance(req, res, next);
  return { res, next };
};

describe("legal acceptance middleware", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    clearLegalAcceptanceCache(7);
  });

  test("allows users whose required document versions are current", async () => {
    legalDocumentService.getAcceptanceStatus.mockResolvedValue({ current: true });
    const { next, res } = await invoke();
    expect(next).toHaveBeenCalledWith();
    expect(res.status).not.toHaveBeenCalled();
  });

  test("returns 428 with the missing authoritative versions", async () => {
    legalDocumentService.getAcceptanceStatus.mockResolvedValue({
      current: false,
      missingDocuments: [{ documentKey: "terms", version: "4" }],
    });
    const { next, res } = await invoke();
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(428);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: "LEGAL_REACCEPTANCE_REQUIRED",
        missingDocuments: [{ documentKey: "terms", version: "4" }],
      }),
    );
  });
});
