// controllers/roundController.js

const roundService = require("../services/roundService");

/**
 * getRoundState
 * --------------
 * This controller returns the FULL state of a round,
 * including:
 * - Current phase (reading / coding / ended)
 * - Timing information
 * - Associated problem (question)
 *
 * WHY this exists:
 * The frontend should not need to call multiple endpoints
 * to get round info + problem info. This endpoint provides
 * everything needed to render the gameplay screen.
 *
 * FLOW:
 * Controller → Service → Models → Response
 */
exports.getRoundState = async (req, res) => {
    try {
        const { roundId } = req.params;

        /**
         * STEP 1:
         * Delegate to service layer
         */
        const data = await roundService.getRoundWithProblem(roundId);

        /**
         * STEP 2:
         * Handle case where round does not exist
         */
        if (!data) {
            return res.status(404).json({
                message: "Round not found"
            });
        }

        const { round, problem } = data;

        /**
         * STEP 3:
         * Determine REAL-TIME state using service logic
         * (not just DB status)
         */
        const currentState = roundService.getRoundState(round);

        /**
         * STEP 4:
         * Return structured response
         * This is what the frontend will consume directly
         */
        return res.json({
            roundId: round.round_id,

            // Real-time phase (reading / coding / ended)
            status: currentState,

            // Timing info (used for countdown UI)
            time: {
                start: round.start_time,
                readingEnd: round.reading_end_time,
                end: round.end_time
            },

            // Problem tied to this round
            problem: {
                id: problem.problem_id,
                title: problem.title,
                description: problem.description,
                difficulty: problem.difficulty,
                estimatedTimeSec: problem.estimated_time_sec,
                points: problem.points,
                xpReward: problem.xp_reward,
                tags: problem.tag_names
                    ? problem.tag_names.split(",").map((tag) => tag.trim()).filter(Boolean)
                    : []
            }
        });

    } catch (error) {
        console.error("Error fetching round state:", error);

        return res.status(500).json({
            message: "Internal server error"
        });
    }
};
