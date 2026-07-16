jest.mock("../../config/database", () => ({ query: jest.fn() }));

const db = require("../../config/database");
const legalDocumentService = require("../../services/legalDocumentService");

describe("legalDocumentService", () => {
  beforeEach(() => jest.clearAllMocks());

  test("loads public document versions from the database authority", async () => {
    db.query.mockResolvedValueOnce([[
      {
        document_key: "terms",
        title: "Terms",
        version: "2026-07",
        effective_date: "2026-07-01",
        public_path: "/legal/terms",
        summary: "Current terms",
        required_for_registration: 1,
      },
    ]]);

    await expect(legalDocumentService.getCurrentDocuments()).resolves.toEqual([
      expect.objectContaining({
        documentKey: "terms",
        version: "2026-07",
        requiredForRegistration: true,
      }),
    ]);
    expect(db.query).toHaveBeenCalledWith(expect.stringContaining("is_public = TRUE"));
  });

  test("reports exact required versions that the user has not accepted", async () => {
    db.query.mockResolvedValueOnce([[
      { document_key: "privacy", version: "3" },
    ]]);

    await expect(legalDocumentService.getAcceptanceStatus(17)).resolves.toEqual({
      current: false,
      missingDocuments: [{ documentKey: "privacy", version: "3" }],
    });
    expect(db.query).toHaveBeenCalledWith(
      expect.stringContaining("ula.document_version = ld.version"),
      [17],
    );
  });

  test("records current required documents without trusting client versions", async () => {
    db.query
      .mockResolvedValueOnce([[
        {
          document_key: "terms",
          title: "Terms",
          version: "4",
          effective_date: "2026-07-01",
          public_path: "/legal/terms",
          summary: null,
          required_for_registration: 1,
        },
      ]])
      .mockResolvedValueOnce([{ affectedRows: 1 }])
      .mockResolvedValueOnce([{ affectedRows: 1 }]);

    const accepted = await legalDocumentService.recordCurrentAcceptance({
      req: { ip: "127.0.0.1", headers: { "user-agent": "jest" } },
      userId: 17,
    });

    expect(accepted[0].version).toBe("4");
    expect(db.query).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining("INSERT IGNORE INTO user_legal_acceptances"),
      [[[17, "terms", "4", "127.0.0.1", "jest"]]],
    );
  });
});
