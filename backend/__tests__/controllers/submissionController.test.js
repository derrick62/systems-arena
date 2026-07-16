/**
 * submissionController.test.js
 * ----------------------------
 * Tests competitive submission identity handling.
 */

const { mockRequest, mockResponse, mockNext } = require("../helpers/setup");

jest.mock("../../services/submissionService", () => ({
  queueSubmission: jest.fn(),
}));

const submissionService = require("../../services/submissionService");
const submissionController = require("../../controllers/submissionController");

describe("Submission Controller", () => {
  let req;
  let res;
  let next;

  beforeEach(() => {
    req = mockRequest({
      user: { userId: 7 },
      body: {
        userId: 999,
        roundId: 12,
        code: "int main(){return 0;}",
        language: "cpp",
        idempotencyKey: "abc-123",
      },
    });
    res = mockResponse();
    next = mockNext();
    jest.clearAllMocks();
  });

  test("uses authenticated user id instead of trusting body userId", async () => {
    submissionService.queueSubmission.mockResolvedValue({
      status: "queued",
      submissionId: 1,
      jobId: "job-1",
    });

    await submissionController.submitCode(req, res, next);

    expect(submissionService.queueSubmission).toHaveBeenCalledWith({
      userId: 7,
      roundId: 12,
      code: "int main(){return 0;}",
      language: "cpp",
      idempotencyKey: "abc-123",
    });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ status: "queued" }),
    );
    expect(next).not.toHaveBeenCalled();
  });

  test("requires authenticated user", async () => {
    req.user = null;

    await submissionController.submitCode(req, res, next);

    expect(submissionService.queueSubmission).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 401,
        errorCode: "AUTH_REQUIRED",
      }),
    );
  });

  test("requires roundId and code", async () => {
    req.body = { code: "" };

    await submissionController.submitCode(req, res, next);

    expect(submissionService.queueSubmission).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 400,
        errorCode: "MISSING_FIELDS",
      }),
    );
  });
});
