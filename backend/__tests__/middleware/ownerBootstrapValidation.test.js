const express = require("express");
const request = require("supertest");
const validate = require("../../middleware/validate");

const app = express();
app.use(express.json());
app.post("/bootstrap", validate.bootstrapOwner, (_req, res) => res.status(204).send());

describe("owner bootstrap request validation", () => {
  const valid = {
    username: "initial_owner",
    email: "owner@example.com",
    password: "StrongPassword1",
    ownerBootstrapToken: "bootstrap-token-at-least-32-characters",
    legalAccepted: true,
  };

  test("accepts a complete bootstrap request", async () => {
    await request(app).post("/bootstrap").send(valid).expect(204);
  });

  test.each([
    ["token", { ownerBootstrapToken: undefined }],
    ["password", { password: "weak" }],
    ["legal acceptance", { legalAccepted: false }],
  ])("rejects an invalid %s", async (_label, override) => {
    const response = await request(app).post("/bootstrap").send({ ...valid, ...override }).expect(400);
    expect(response.body.error).toBe("VALIDATION_ERROR");
  });
});
