const legalDocumentService = require("../services/legalDocumentService");

exports.getCurrentDocuments = async (req, res, next) => {
  try {
    const documents = await legalDocumentService.getCurrentDocuments();
    res.json({
      success: true,
      versions: Object.fromEntries(
        documents.map((document) => [document.documentKey, document.version]),
      ),
      documents,
    });
  } catch (error) {
    next(error);
  }
};
