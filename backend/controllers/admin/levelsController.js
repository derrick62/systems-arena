const db = require("../../config/database");
const referenceDataCache = require("../../services/referenceDataCache");
const { AppError } = require("../../middleware/errorHandler");
const {
  assertPermission,
  recordAudit,
} = require("./adminControllerUtils");

const invalidateCurriculumCaches = () => {
  referenceDataCache.invalidate(
    "admin:concepts",
    "admin:levels",
    "lobby:conceptsWithCount",
    "practice:learningPath:published",
  );
};

const getLevels = async (req, res, next) => {
  try {
    const levels = await referenceDataCache.getOrSet("admin:levels", async () => {
      const [rows] = await db.query(
        `SELECT cl.level_id, cl.name, cl.slug, cl.order_num, cl.description,
                cl.created_at, cl.updated_at, COUNT(c.concept_id) AS topic_count
         FROM curriculum_levels cl
         LEFT JOIN concepts c ON cl.level_id = c.level_id
         GROUP BY cl.level_id, cl.name, cl.slug, cl.order_num, cl.description,
                  cl.created_at, cl.updated_at
         ORDER BY cl.order_num ASC`,
      );
      return rows;
    });
    return res.json({ success: true, data: levels });
  } catch (error) {
    return next(new AppError("Failed to fetch levels", 500, "LEVELS_FAILED"));
  }
};

const createLevel = async (req, res, next) => {
  try {
    assertPermission(req, "manage_content");
    const { name, slug, order_num, description } = req.body;
    if (!name || !name.trim()) {
      throw new AppError("Level name is required", 400, "VALIDATION_ERROR");
    }

    const [result] = await db.query(
      "INSERT INTO curriculum_levels (name, slug, order_num, description) VALUES (?, ?, ?, ?)",
      [
        name.trim(),
        slug || name.toLowerCase().replace(/\s+/g, "-"),
        order_num || 0,
        description || null,
      ],
    );
    invalidateCurriculumCaches();
    await recordAudit(req, {
      action: "level.create",
      entityType: "level",
      entityId: result.insertId,
      summary: `Created level "${name.trim()}"`,
      metadata: { order_num: order_num || 0 },
    });

    return res.status(201).json({
      success: true,
      message: "Level created",
      data: { level_id: result.insertId },
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    if (error.code === "ER_DUP_ENTRY") {
      return next(new AppError("A level with this name or slug already exists", 409, "DUPLICATE"));
    }
    return next(new AppError("Failed to create level", 500, "LEVEL_CREATE_FAILED"));
  }
};

const updateLevel = async (req, res, next) => {
  try {
    assertPermission(req, "manage_content");
    const { id } = req.params;
    const { name, slug, order_num, description } = req.body;
    if (!name || !name.trim()) {
      throw new AppError("Level name is required", 400, "VALIDATION_ERROR");
    }

    const [result] = await db.query(
      "UPDATE curriculum_levels SET name = ?, slug = ?, order_num = ?, description = ? WHERE level_id = ?",
      [name.trim(), slug, order_num, description || null, id],
    );
    if (result.affectedRows === 0) {
      throw new AppError("Level not found", 404, "NOT_FOUND");
    }
    invalidateCurriculumCaches();
    await recordAudit(req, {
      action: "level.update",
      entityType: "level",
      entityId: id,
      summary: `Updated level "${name.trim()}"`,
      metadata: { order_num },
    });

    return res.json({ success: true, message: "Level updated" });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(new AppError("Failed to update level", 500, "LEVEL_UPDATE_FAILED"));
  }
};

const deleteLevel = async (req, res, next) => {
  try {
    assertPermission(req, "delete_content");
    const { id } = req.params;
    const [topics] = await db.query(
      "SELECT COUNT(*) as count FROM concepts WHERE level_id = ?",
      [id],
    );
    if (topics[0].count > 0) {
      throw new AppError(`Cannot delete: ${topics[0].count} topic(s) are linked`, 400, "HAS_TOPICS");
    }

    const [result] = await db.query("DELETE FROM curriculum_levels WHERE level_id = ?", [id]);
    if (result.affectedRows === 0) {
      throw new AppError("Level not found", 404, "NOT_FOUND");
    }
    invalidateCurriculumCaches();
    await recordAudit(req, {
      action: "level.delete",
      entityType: "level",
      entityId: id,
      summary: `Deleted level ${id}`,
    });

    return res.json({ success: true, message: "Level deleted" });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(new AppError("Failed to delete level", 500, "LEVEL_DELETE_FAILED"));
  }
};

module.exports = {
  getLevels,
  createLevel,
  updateLevel,
  deleteLevel,
};
