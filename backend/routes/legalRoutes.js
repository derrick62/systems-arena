const express = require("express");
const legalController = require("../controllers/legalController");

const router = express.Router();

router.get("/documents/current", legalController.getCurrentDocuments);

module.exports = router;
