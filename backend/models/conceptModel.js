// models/conceptModel.js

const db = require("../config/database");

exports.getAll = async () => {
    const [rows] = await db.query("SELECT * FROM concepts");
    return rows;
};

exports.getById = async (conceptId) => {
    const [rows] = await db.query(
        "SELECT * FROM concepts WHERE concept_id = ?",
        [conceptId]
    );
    return rows[0];
};