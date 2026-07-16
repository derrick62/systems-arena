// controllers/sessionController.js

const sessionService = require("../services/sessionService");

exports.getSession = async (req, res) => {
    try {
        const { id } = req.params;

        const session = await sessionService.getById(id);

        res.json(session);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};