# LiveCode Arena User Guide

This guide is for learners and competitors using LiveCode Arena.

## Your Main Areas

| Area | What It Is For |
|------|----------------|
| Dashboard | Your mission control: what to do next, readiness, rank, and focus area. |
| Practice | Structured learning path that builds concepts before competition. |
| Compete | Live lobby where you challenge available players. |
| Arena | Timed coding rounds with lives, submissions, and round results. |
| Profile | Your archive: rank, record, practice progress, match history, and account actions. |

## Create an Account and Log In

1. Open the app.
2. Choose **Sign up** if you are new.
3. Enter your username, email, and password.
4. Log in with your credentials.
5. You will land on the player dashboard.

## Account Security

Use **Profile** for account actions.

- Choose **Change Password** to open the dedicated security page.
- Enter your current password and your new password.
- After a successful change, LiveCode Arena signs you out and asks you to log in again.
- If you do not remember your current password, use **Forgot password** from the login/reset flow instead.
- Use Profile Security to export your account data.
- Use **Sign out everywhere** to revoke refresh sessions on every device.
- Use **Deactivate account** when you want login access disabled until an admin re-enables the account.
- Use **Request deletion** to send an account-deletion request for admin review. The account is signed out immediately and the request enters the admin deletion queue.

## Use the Dashboard

The dashboard is intentionally small. It tells you what to do next.

- **Current Mission** shows the best next action. Recovery practice is prioritized when you have skipped or attempted-unsolved problems.
- **Arena Readiness** estimates how prepared you are for competition.
- **Focus Area** shows the concept most worth practicing.
- **Rank Identity** shows ELO, rank tier progress, wins, losses, and XP.
- **Quick Actions** take you directly to Practice or Compete.

Match history is not shown on the dashboard. Use **Profile** for history and archives.

## Practice Mode

Practice is where you build skill before live competition.

1. Open **Practice** from the navigation bar.
2. Choose a concept or continue the recommended path.
3. Read the problem carefully.
4. Write C++ code in the editor.
5. Submit your solution.
6. Review the result, visible test feedback, and any guidance.

Practice problems are designed to teach patterns without reusing competition rounds directly. Completing concepts increases your readiness signal.

### Recovery Practice

If you skip a practice problem or attempt one without solving it, LiveCode Arena can save it as recovery work.

Recovery items can appear on:

- Dashboard as the highest-priority current mission.
- Practice Learning Path as a small concept-level recovery signal.
- Match Result when a missed round points back to the concept or problem worth revisiting.

Recovery routes can open the exact practice problem when the backend knows the target problem. The recovery queue is intentionally small and deterministic; it is not a calendar or spaced-repetition system yet.

## Compete

Use **Compete** when you want a live match.

1. Open **Compete**.
2. Review online players.
3. Challenge a player.
4. Choose a concept or select random.
5. Wait for the opponent to accept.
6. The arena opens after the countdown.

If nobody is online, use Practice while you wait.

## Arena Rules

Each match has multiple rounds and a lives system.

- Players start with lives.
- Each round presents a coding problem.
- Submit your solution before the timer ends.
- A correct submission wins the round.
- A wrong submission locks you out for that round.
- If both players submit wrong while time remains, the round ends immediately and both lose a life.
- If the timer expires, round resolution follows the current match rules.

The arena shows expected output information for visible tests so players can understand why a submission passed or failed.

## Match Review

After a match, Match Result shows a first-version review of what happened.

The review can include:

- match result
- concept tested
- player and opponent summary
- round outcomes
- clean solves and missed rounds
- submissions where persisted data is available
- recommended practice or recovery action

Completed match review is loaded from the backend when a `sessionId` is available, so the result can be reopened after refresh or direct navigation. It is a summary review, not a full replay or code analysis.

## Submitting Code

LiveCode Arena currently supports C++ submissions.

Your code is sent to the backend, which uses a configured execution provider to compile and run it against visible and secret tests. Visible tests can be shown for learning and credibility. Secret tests protect assessment quality.

Common result meanings:

| Result | Meaning |
|--------|---------|
| CORRECT | Your solution passed the required tests. |
| WRONG_ANSWER | Your program ran but output did not match expected output. |
| SYNTAX_ERROR | Your code did not compile. |
| RUNTIME_ERROR | Your code crashed while running. |
| TIME_LIMIT_EXCEEDED | Your code took too long. |

## Profile

Use **Profile** for identity and history.

Profile includes:

- ELO and rank information
- Win/loss record
- Practice progress
- Match archive
- Account actions such as logout, security settings, data export, deactivation, and deletion request

Admins can also open Admin Console from the player profile, but their operator identity lives in Admin Profile.

## Navigation and Logout

The top navigation contains:

- Dashboard
- Practice
- Compete
- Profile

Use the user menu on the right side of the header to open profile, dashboard, refresh the current dashboard when available, or log out.

## Recommended Learning Flow

1. Start on Dashboard.
2. Follow Current Mission.
3. Clear recovery work first when it appears.
4. Practice the recommended focus area.
5. Compete when your readiness improves.
6. Review Match Result to understand what happened and what to train next.
7. Review Profile to understand your progress over time.
8. Repeat the cycle.

