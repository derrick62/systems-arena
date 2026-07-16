/**
 * DEBUG_FULL_MATCH.js
 * -------------------
 * Simulates a complete 5-round match to verify the game logic works correctly.
 *
 * Scenario:
 * - Player 1 and Player 2 start with 3 lives each
 * - Round 1-3: Player 1 wins (Player 2 loses life each time)
 * - Round 4: Timeout (both lose life) -> Player 1 has 3, Player 2 has 0
 * - Match ends with Player 1 as winner
 *
 * Expected output: Detailed logging showing each step
 */

const db = require("./config/database");
const sessionService = require("./services/sessionService");
const roundService = require("./services/roundService");
const roundModel = require("./models/roundModel");
const submissionService = require("./services/submissionService");
const problemModel = require("./models/problemModel");

const TEST_USER_1 = 9999;
const TEST_USER_2 = 9998;

async function runFullMatchDebug() {
  console.log("\n" + "=".repeat(100));
  console.log("🎮 STARTING FULL MATCH DEBUG TEST");
  console.log("=".repeat(100));

  try {
    // =====================================================
    // SETUP: Create test users
    // =====================================================
    console.log("\n\n👤 PHASE: Create Test Users");
    console.log("-".repeat(100));

    await db.withTransaction(async (connection) => {
      // Delete any existing test sessions first (due to FK constraints)
      await connection.query("DELETE FROM sessions WHERE player1_id IN (?, ?)", [
        TEST_USER_1,
        TEST_USER_2,
      ]);

      // Delete any existing test users to start fresh
      await connection.query("DELETE FROM users WHERE user_id IN (?, ?)", [
        TEST_USER_1,
        TEST_USER_2,
      ]);

      // Create test users with specific IDs
      try {
        await connection.query(
          `INSERT INTO users (user_id, username, email, password)
           VALUES (?, ?, ?, ?)`,
          [
            TEST_USER_1,
            `test_user_${TEST_USER_1}`,
            `user${TEST_USER_1}@test.com`,
            "password123",
          ],
        );
        console.log(`✅ Test User 1 created: ID ${TEST_USER_1}`);
      } catch (e) {
        console.log(`⚠️  Test User 1 already exists`);
      }

      try {
        await connection.query(
          `INSERT INTO users (user_id, username, email, password)
           VALUES (?, ?, ?, ?)`,
          [
            TEST_USER_2,
            `test_user_${TEST_USER_2}`,
            `user${TEST_USER_2}@test.com`,
            "password123",
          ],
        );
        console.log(`✅ Test User 2 created: ID ${TEST_USER_2}`);
      } catch (e) {
        console.log(`⚠️  Test User 2 already exists`);
      }
    });

    // =====================================================
    // SETUP: Create test session
    // =====================================================
    console.log("\n\n📋 PHASE: Session Setup");
    console.log("-".repeat(100));

    const sessionResult = await db.withTransaction(async (connection) => {
      // Create session
      const [result] = await connection.query(
        `INSERT INTO sessions (player1_id, player2_id, status, player1_lives, player2_lives)
         VALUES (?, ?, 'active', 3, 3)`,
        [TEST_USER_1, TEST_USER_2],
      );

      const sessionId = result.insertId;
      console.log(`✅ Session created: ${sessionId}`);
      console.log(`   Player 1: ${TEST_USER_1} (3 lives)`);
      console.log(`   Player 2: ${TEST_USER_2} (3 lives)`);

      // Create 5 rounds (all from Easy concept for simplicity)
      const [roundResults] = await connection.query(
        `SELECT concept_id FROM concepts LIMIT 1`,
      );
      const conceptId = roundResults[0]?.concept_id || 1;

      // Get 5 problems from this concept
      const [problems] = await connection.query(
        `SELECT problem_id FROM problems 
         WHERE concept_id = ? AND difficulty IN ('Easy', 'Medium', 'Hard')
         ORDER BY RAND()
         LIMIT 5`,
        [conceptId],
      );

      if (problems.length < 5) {
        throw new Error(
          `Not enough problems in database. Found: ${problems.length}, Need: 5`,
        );
      }

      const roundIds = [];
      for (let i = 0; i < 5; i++) {
        const [roundInsert] = await connection.query(
          `INSERT INTO rounds (session_id, round_number, problem_id, status)
           VALUES (?, ?, ?, 'waiting')`,
          [sessionId, i + 1, problems[i].problem_id],
        );
        roundIds.push(roundInsert.insertId);
        console.log(`   Round ${i + 1} created: ID ${roundInsert.insertId}`);
      }

      return { sessionId, roundIds, problemIds: problems.map((p) => p.problem_id) };
    });

    const { sessionId, roundIds, problemIds } = sessionResult;

    // =====================================================
    // ROUND 1-3: Player 1 wins each time
    // =====================================================
    for (let round = 0; round < 3; round++) {
      console.log(
        `\n\n⚔️  PHASE: Round ${round + 1} (Player 1 wins)`,
      );
      console.log("-".repeat(100));

      // Get the actual round to play (don't call startNextRound, just get next waiting)
      const [roundRows] = await db.query(
        `SELECT * FROM rounds 
         WHERE session_id = ? AND status = 'waiting'
         ORDER BY round_number ASC LIMIT 1`,
        [sessionId],
      );

      if (roundRows.length === 0) {
        console.log(`❌ No waiting round found`);
        return;
      }

      const currentRound = roundRows[0];
      const roundId = currentRound.round_id;
      console.log(
        `✅ Round ${currentRound.round_number} found with ID ${roundId}`,
      );

      // Manually update round to move through phases (bypass timer wait)
      console.log(`  [SETUP] Manually advancing round through phases...`);
      const now = new Date();
      // Set readingEnd to 1 second AGO (so we're past reading phase)
      const readingEnd = new Date(now.getTime() - 1000);
      // Set end_time to 50 seconds IN THE FUTURE (so we're in coding phase)
      const roundEnd = new Date(now.getTime() + 50000);

      await db.query(
        `UPDATE rounds 
         SET status = 'coding', 
             start_time = ?, 
             reading_end_time = ?, 
             end_time = ?
         WHERE round_id = ?`,
        [now, readingEnd, roundEnd, roundId],
      );
      console.log(`  ✅ Round advanced to CODING phase (reading ended 1s ago)`);

      // Player 1 submits correct answer
      console.log(`\n  📝 Player ${TEST_USER_1} submitting correct answer...`);
      const submission1 = await submissionService.handleSubmission({
        userId: TEST_USER_1,
        roundId: roundId,
        code: `print("correct")`, // Simple placeholder
      });
      console.log(
        `     Result: ${submission1.status} (${submission1.message})`,
      );

      if (submission1.roundResult) {
        console.log(
          `     Lives after: P1=${submission1.roundResult.player1Lives} P2=${submission1.roundResult.player2Lives}`,
        );
      }

      // Verify round ended
      const endedRound = await roundModel.getById(roundId);
      console.log(
        `     Round status: ${endedRound.status}, Winner: ${endedRound.winner_id}`,
      );

      // Check session status
      const session = await sessionService.getById(sessionId);
      console.log(
        `     Session status: ${session.status}, P1 Lives: ${session.player1_lives}, P2 Lives: ${session.player2_lives}`,
      );
    }

    // =====================================================
    // ROUND 4: Timeout (both lose life)
    // =====================================================
    console.log(
      `\n\n⏰ PHASE: Round 4 (Timeout)`,
    );
    console.log("-".repeat(100));

    // Get Round 4
    const [round4Rows] = await db.query(
      `SELECT * FROM rounds 
       WHERE session_id = ? AND status = 'waiting'
       ORDER BY round_number ASC LIMIT 1`,
      [sessionId],
    );

    if (round4Rows.length === 0) {
      console.log(`❌ No waiting round found for Round 4`);
      return;
    }

    const round4 = round4Rows[0];
    console.log(`✅ Round 4 found with ID ${round4.round_id}`);

    // Advance to coding phase
    const now = new Date();
    // Set readingEnd to 1 second AGO (so we're past reading phase)
    const readingEnd = new Date(now.getTime() - 1000);
    // Set end_time to 50 seconds IN THE FUTURE (so we're in coding phase)
    const roundEnd = new Date(now.getTime() + 50000);

    await db.query(
      `UPDATE rounds 
       SET status = 'coding', 
           start_time = ?, 
           reading_end_time = ?, 
           end_time = ?
       WHERE round_id = ?`,
      [now, readingEnd, roundEnd, round4.round_id],
    );
    console.log(`✅ Round 4 advanced to CODING phase (reading ended 1s ago)`);

    // Manually call endRound with null winner to simulate timeout
    console.log(`\n  ⏰ Simulating timeout (no winner)...`);
    const timeoutResult = await roundService.endRound(round4.round_id, null);

    if (timeoutResult) {
      console.log(`     endRound() returned result`);
      console.log(`     matchOver: ${timeoutResult.matchOver}`);
    } else {
      console.log(`     endRound() returned null (possible race condition)`);
    }

    // Check final state
    const sessionAfterTimeout = await sessionService.getById(sessionId);
    console.log(
      `     Session status: ${sessionAfterTimeout.status}, P1 Lives: ${sessionAfterTimeout.player1_lives}, P2 Lives: ${sessionAfterTimeout.player2_lives}`,
    );

    // =====================================================
    // EXPECTED: Match should be over (Player 2 reached 0 lives)
    // =====================================================
    console.log(
      `\n\n🏆 PHASE: Match Result Check`,
    );
    console.log("-".repeat(100));

    if (sessionAfterTimeout.status === "completed") {
      console.log(`✅ MATCH COMPLETED`);
      console.log(`   Winner: ${sessionAfterTimeout.winner_id}`);
      console.log(`   Player 1 Lives: ${sessionAfterTimeout.player1_lives}`);
      console.log(`   Player 2 Lives: ${sessionAfterTimeout.player2_lives}`);

      if (
        sessionAfterTimeout.winner_id === TEST_USER_1 &&
        sessionAfterTimeout.player1_lives > 0 &&
        sessionAfterTimeout.player2_lives === 0
      ) {
        console.log(`\n✅ ✅ ✅ TEST PASSED ✅ ✅ ✅`);
        console.log(`   Player 1 correctly won the match!`);
      } else {
        console.log(`\n❌ TEST FAILED - Wrong outcome`);
        console.log(`   Expected: Player ${TEST_USER_1} with >0 lives, Player ${TEST_USER_2} with 0 lives`);
        console.log(`   Got: Winner ${sessionAfterTimeout.winner_id}`);
      }
    } else {
      console.log(`❌ MATCH NOT COMPLETED`);
      console.log(`   Status: ${sessionAfterTimeout.status}`);
      console.log(`   P1 Lives: ${sessionAfterTimeout.player1_lives}`);
      console.log(`   P2 Lives: ${sessionAfterTimeout.player2_lives}`);
      console.log(`   TEST FAILED - Match should have ended`);
    }
  } catch (error) {
    console.error("\n❌ ERROR:", error.message);
    console.error(error.stack);
  } finally {
    console.log("\n" + "=".repeat(100));
    console.log("🎮 FULL MATCH DEBUG TEST COMPLETE");
    console.log("=".repeat(100));
    process.exit(0);
  }
}

// Run the test
runFullMatchDebug();
