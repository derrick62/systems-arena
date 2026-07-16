# The Final Solution: Level-Based Progressive Timing

## Overview

This timing system is designed to calculate how much time a player should receive for a coding challenge based on two things:

the **level** of the question and the **difficulty** of the question.

The main idea is simple: as the player moves into higher levels, the concepts become more complex, so the base time increases. At the same time, harder questions receive more time than easier ones because they require more thinking, planning, and implementation.

The system also separates the total challenge time into two phases:

**Reading Time** — the time given to read and understand the problem
**Coding Time** — the time left for writing and submitting the solution

This creates a controlled timing model where every question is timed fairly according to its conceptual weight and difficulty.

## Core Formula

The whole system is built around one main formula:

```text
Total Time = Level Base Time × Difficulty Multiplier
```

This formula calculates the full amount of time a player receives for a challenge.

For example, if a Level 3 question has a base time of `55s` and the difficulty is Medium with a multiplier of `1.6`, then:

```text
Total Time = 55 × 1.6
Total Time = 88s
```

So a Level 3 Medium question receives **88 seconds** in total.

## Phase Splitting Formula

After the total time is calculated, it is divided into reading time and coding time.

```text
Reading Time = Total Time × Reading Percentage
```

Then the coding time is calculated using:

```text
Coding Time = Total Time - Reading Time
```

For a Level 3 Medium question:

```text
Total Time = 88s
Reading Percentage = 18%

Reading Time = 88 × 0.18
Reading Time = 15.84s ≈ 16s

Coding Time = 88 - 16
Coding Time = 72s
```

So the final split becomes:

```text
Level 3 Medium = 88s total time
Reading Time = 16s
Coding Time = 72s
```

This is why the table shows:

```text
88s (16r / 72c)
```

Where `r` means reading time and `c` means coding time.

## Difficulty Multipliers

The system uses three difficulty multipliers:

```text
Easy   = ×1.0
Medium = ×1.6
Hard   = ×2.4
```

Easy questions stay close to the base time because they are meant to test fundamentals quickly. Medium questions get more time because they usually require some planning. Hard questions get the most time because they are more demanding and may require deeper logic or multiple implementation steps.

## Complete Timing Table

| Level                       | Base Time | Reading % |     Easy (×1.0) |     Medium (×1.6) |       Hard (×2.4) |
| --------------------------- | --------: | --------: | --------------: | ----------------: | ----------------: |
| 1: Foundations              |       45s |       18% |  45s (8r / 37c) |   72s (13r / 59c) |  108s (19r / 89c) |
| 2: Control Flow             |       50s |       18% |  50s (9r / 41c) |   80s (14r / 66c) |  120s (22r / 98c) |
| 3: Data Structures          |       55s |       18% | 55s (10r / 45c) |   88s (16r / 72c) | 132s (24r / 108c) |
| 4: Functions                |       60s |       17% | 60s (10r / 50c) |   96s (16r / 80c) | 144s (24r / 120c) |
| 5: Algorithms               |       70s |       16% | 70s (11r / 59c) |  112s (18r / 94c) | 168s (27r / 141c) |
| 6: Advanced Data Structures |       80s |       15% | 80s (12r / 68c) | 128s (19r / 109c) | 192s (29r / 163c) |
| 7: Patterns                 |       90s |       15% | 90s (14r / 76c) | 144s (22r / 122c) | 216s (32r / 184c) |

## Formula Summary

The complete formula set is:

```text
Total Time = Level Base Time × Difficulty Multiplier
```

```text
Reading Time = Total Time × Reading Percentage
```

```text
Coding Time = Total Time - Reading Time
```

The coding time can also be written as:

```text
Coding Time = Total Time × (1 - Reading Percentage)
```

So if a level has an 18% reading percentage, the coding percentage is:

```text
Coding Percentage = 100% - 18%
Coding Percentage = 82%
```

That means:

```text
Reading Time = 18% of Total Time
Coding Time = 82% of Total Time
```

## Implementation Notes

```js
const difficultyMultipliers = {
  easy: 1.0,
  medium: 1.6,
  hard: 2.4
};

const levelTiming = {
  1: { baseTime: 45, readingPercentage: 0.18 },
  2: { baseTime: 50, readingPercentage: 0.18 },
  3: { baseTime: 55, readingPercentage: 0.18 },
  4: { baseTime: 60, readingPercentage: 0.17 },
  5: { baseTime: 70, readingPercentage: 0.16 },
  6: { baseTime: 80, readingPercentage: 0.15 },
  7: { baseTime: 90, readingPercentage: 0.15 }
};

function calculateTiming(level, difficulty) {
  const baseTime = levelTiming[level].baseTime;
  const readingPercentage = levelTiming[level].readingPercentage;
  const multiplier = difficultyMultipliers[difficulty];

  const totalTime = Math.round(baseTime * multiplier);
  const readingTime = Math.round(totalTime * readingPercentage);
  const codingTime = totalTime - readingTime;

  return {
    totalTime,
    readingTime,
    codingTime
  };
}
```

This implementation follows the same logic as the table.

## Final Summary

The timing model can be understood as a three-step process:

First, calculate the total time using the level and difficulty.
Then, reserve a small percentage of that time for reading.
Finally, give the remaining time to coding.

The final result is a progressive timing system where each challenge receives time based on what it actually demands. Lower levels remain quick and focused, while higher levels and harder problems receive enough time for deeper thinking and proper implementation.
::: 
