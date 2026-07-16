# LiveCode Arena PowerPoint Talk Track

Use this as rehearsal notes, not as a script to read word-for-word.

## Slide 1: LiveCode Arena

Open by naming the product plainly: it is a working academic prototype that combines structured practice, real-time competition, gamification, and automated C++ evaluation.

## Slide 2: Problem and Gap

Frame the project as integration, not as a claim that no one has ever built a coding platform. The gap is the combination needed for supervised student practice.

## Slide 3: Project Objectives

Use this slide as the contract for the rest of the presentation. Every later section maps back to these objectives.

## Slide 4: Final Product at a Glance

Make clear that the project is broad enough to be judged as a system: frontend, backend, database, execution, real-time, and admin.

## Slide 5: System Architecture

Explain that separation matters because user-submitted code should not run inside the main web backend process.

## Slide 6: Learner Journey

This is where onboarding will help: the product works, but first-time users need a short explanation of the learning loop.

## Slide 7: Real-Time Arena Flow

Emphasize fairness: users do not decide the final match state locally. The backend coordinates it.

## Slide 8: Automated C++ Evaluation

State clearly: the runner exists because public Piston API access is unavailable and self-hosting Piston is not practical on the free Render tier.

## Slide 9: Why the Isolated Runner Exists

This slide protects you from overclaiming. Piston is optional here because of hosting constraints, not because the idea is bad.

## Slide 10: Administration and Operations

Do not spend too long here unless asked. The key message is that content can be maintained without editing code directly.

## Slide 11: What Is Mine, Borrowed, and Inspired

Say this plainly. Borrowing frameworks is normal; plagiarism risk is reduced by naming what is borrowed and what was implemented for this project.

## Slide 12: Evaluation Evidence

The panel may ask how you know it works. Answer with layers of evidence: automated tests, manual flows, readiness checks, and requirement mapping.

## Slide 13: Objective Achievement

Be careful with percentages: present them as preparation estimates, not formal research measurements.

## Slide 14: Limitations and Future Work

This is where you show maturity. The limitations do not invalidate the project; they define the next stage.

## Slide 15: Demonstration Plan

Keep the demo short and rehearsed. If something fails, explain the fallback and move to screenshots or prepared evidence.

## Slide 16: Conclusion

End by inviting questions on architecture, runner tradeoffs, evaluation, and future work.


## Suggested 20-Minute Timing

| Section | Slides | Time |
| --- | --- | ---: |
| Opening, problem, objectives | 1-3 | 3 minutes |
| Product and architecture | 4-5 | 3 minutes |
| Learner journey and arena | 6-7 | 3 minutes |
| Execution runner and tradeoffs | 8-9 | 3 minutes |
| Admin, attribution, evaluation | 10-12 | 4 minutes |
| Achievement, limitations, demo plan, close | 13-16 | 4 minutes |

## Defense Position

The strongest position is honest and focused: LiveCode Arena is a working academic prototype that integrates structured C++ practice, live competitive coding, gamified progression, automated evaluation, and administration. It uses established tools and ideas responsibly, while the system workflows, integration, documentation, and isolated C++ runner adaptation are project-specific work.
