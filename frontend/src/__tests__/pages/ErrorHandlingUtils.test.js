import { buildErrorDetails, getErrorMessage } from "../../utils/errorHandling";

describe("errorHandling utilities", () => {
  test("prefers user-safe messages", () => {
    const error = {
      userMessage: "Please try again.",
      response: { data: { message: "Internal message" } },
    };

    expect(getErrorMessage(error, "Fallback")).toBe("Please try again.");
  });

  test("suppresses stack-like JavaScript messages", () => {
    const error = {
      message: "TypeError: Cannot read properties\n    at App.jsx:10:4",
    };

    expect(getErrorMessage(error, "Something went wrong.")).toBe("Something went wrong.");
  });

  test("includes request id in support details", () => {
    const error = {
      response: {
        status: 500,
        data: {
          error: "INTERNAL_ERROR",
          requestId: "req_123",
        },
      },
    };

    expect(buildErrorDetails(error)).toEqual([
      { label: "Code", value: "INTERNAL_ERROR" },
      { label: "Status", value: 500 },
      { label: "Request ID", value: "req_123" },
    ]);
  });
});
