const { mockRequest, mockResponse } = require("../helpers/setup");

jest.mock("../../config/logger", () => ({
  error: jest.fn(),
  warn: jest.fn(),
}));

const { AppError, errorHandler, notFoundHandler } = require("../../middleware/errorHandler");

describe("errorHandler", () => {
  test("does not expose stack traces for operational errors", () => {
    const req = mockRequest({
      id: "req_test_1",
      method: "GET",
      originalUrl: "/api/example",
    });
    const res = mockResponse();
    const error = new AppError("Validation failed.", 400, "VALIDATION_ERROR", {
      field: "email",
    });

    error.stack = "Error: Validation failed\n    at internal.js:1:1";

    errorHandler(error, req, res, jest.fn());

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: "Validation failed.",
      error: "VALIDATION_ERROR",
      requestId: "req_test_1",
      details: { field: "email" },
    });
    expect(res.json.mock.calls[0][0]).not.toHaveProperty("stack");
  });

  test("hides unexpected server error messages and details", () => {
    const req = mockRequest({
      id: "req_test_2",
      method: "POST",
      originalUrl: "/api/example",
    });
    const res = mockResponse();
    const error = new Error("Database stack leaked");
    error.statusCode = 500;
    error.details = { secret: "internal" };

    errorHandler(error, req, res, jest.fn());

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: "We could not complete that request. Please try again.",
      error: "INTERNAL_ERROR",
      requestId: "req_test_2",
    });
  });

  test("not found responses are user-safe and include request id", () => {
    const req = mockRequest({
      id: "req_test_3",
      method: "GET",
      originalUrl: "/missing",
    });
    const res = mockResponse();

    notFoundHandler(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: "The requested resource was not found.",
      error: "NOT_FOUND",
      requestId: "req_test_3",
    });
  });
});
