const fs = require("fs");
const path = require("path");

const out = path.resolve(__dirname, "../config/db_versions/working_version/seed v6.sql");
const now = "2026-05-31 00:00:00";

const q = (value) =>
  value === null || value === undefined
    ? "NULL"
    : `'${String(value).replace(/\\/g, "\\\\").replace(/'/g, "''")}'`;

const row = (values) => `(${values.map(q).join(", ")})`;
const slug = (text) =>
  String(text)
    .toLowerCase()
    .replace(/c\+\+/g, "cpp")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const levels = [
  ["Programming Foundations", "programming-foundations", 1, "Program structure, console input/output, variables, types, expressions, and small-program confidence."],
  ["Control Flow", "control-flow", 2, "Boolean reasoning, conditionals, multi-branch decisions, and edge-case handling."],
  ["Iteration", "iteration", 3, "For loops, while loops, counters, accumulators, nested loops, and repeated processing."],
  ["Functions and Decomposition", "functions-and-decomposition", 4, "Function interfaces, parameters, returns, scope, helpers, and modular design."],
  ["Collections and Text", "collections-and-text", 5, "Arrays, vectors, strings, indexing, traversal, searching, counting, and filtering."],
  ["Object-Oriented Programming", "object-oriented-programming", 6, "Classes, objects, constructors, methods, encapsulation, and composition."],
  ["Recursion", "recursion", 7, "Base cases, recursive calls, call-stack thinking, and recursive problem decomposition."],
  ["Linear Data Structures", "linear-data-structures", 8, "Stacks, queues, linked-list thinking, and data-structure behavior."],
  ["Associative and Tree Structures", "associative-and-tree-structures", 9, "Maps, sets, frequency tables, tree traversal, and ordered relationships."],
  ["Algorithms and Applied Problem Solving", "algorithms-and-applied-problem-solving", 10, "Complexity, sorting, binary search, two pointers, greedy choices, and mixed challenge readiness."],
];

const concepts = [
  {
    name: "Input, Output, and Variables",
    levelId: 1,
    tags: ["foundations", "input-output", "variables", "arithmetic"],
    description: "Start from complete C++ programs: read values, store them, compute expressions, and print exact output.",
    objectives: "Write complete C++ programs with main, include headers, read input using cin/getline, declare variables, evaluate arithmetic expressions, and match exact output formats.",
    readiness: "Ready learners can translate simple numeric and text prompts into complete programs with correct input, variable choice, calculation, and output formatting.",
    pattern: "arithmetic",
    practice: [
      ["Complete the Adder", "Fill in the input and output statements for a two-integer sum.", "Read both integers before computing the sum.", "cin reads whitespace-separated values and + combines numeric operands.", "3 4", "7"],
      ["Echo a Name", "Read one word and print Welcome, followed by the name.", "Use string for the name and cout for the final message.", "Variables store input so it can be reused in formatted output.", "Maya", "Welcome, Maya"],
      ["Rectangle Perimeter", "Read length and width and print the rectangle perimeter.", "Perimeter is 2 times the sum of length and width.", "Expressions combine values and operators before assignment or output.", "8 5", "26"],
      ["Minutes to Hours", "Read total minutes and print hours and remaining minutes separated by a space.", "Use integer division for hours and modulo for leftover minutes.", "Integer division finds complete groups; modulo finds the remainder.", "135", "2 15"],
      ["Assessment: Unit Conversion", "Read seconds and print minutes and seconds.", "There are 60 seconds in a minute.", "Division and modulo convert totals into grouped units.", "125", "2 5"],
    ],
    competitive: [
      ["Ticket Total", "Read ticket price and quantity, then print the total cost.", "12 4", "48", "Easy"],
      ["Last Digit Sum", "Read two integers and print the sum of their last digits.", "27 45", "12", "Easy"],
      ["Weighted Score", "Read three scores and print 2*a + 3*b + 5*c.", "4 5 6", "53", "Medium"],
      ["Clock Remainder", "Read seconds and print minutes and seconds.", "125", "2 5", "Medium"],
      ["Bill Split", "Read bill, tax, people and print the integer amount each person pays after tax.", "100 20 3", "40", "Hard"],
    ],
  },
  {
    name: "Decisions and Boolean Logic",
    levelId: 2,
    tags: ["conditionals", "boolean-logic", "edge-cases"],
    description: "Use comparisons, if/else, boolean operators, and ordered decisions to make programs react to data.",
    objectives: "Write if, else-if, and else branches; combine conditions using && and ||; reason about boundary values; and classify inputs into exactly one outcome.",
    readiness: "Ready learners can identify decision boundaries, order conditions correctly, and handle edge cases without accidental fall-through logic.",
    pattern: "branching",
    practice: [
      ["Complete the Even Checker", "Complete a condition that prints Even or Odd.", "A number is even when n % 2 == 0.", "Boolean expressions control which branch runs.", "8", "Even"],
      ["Complete the Max Finder", "Complete the branch that prints the larger of two integers.", "Compare a and b with >.", "if/else chooses between two possible outcomes.", "4 9", "9"],
      ["Number Sign", "Read an integer and print Positive, Negative, or Zero.", "Check greater than zero first, less than zero second, else zero.", "Ordered branches classify a value into one category.", "-3", "Negative"],
      ["Leap Year Rule", "Read a year and print Leap or Common.", "Use divisibility by 400, 100, and 4.", "Compound boolean logic handles real rules with exceptions.", "2000", "Leap"],
      ["Assessment: Grade Band", "Read a score and print A, B, C, D, or F.", "Check highest thresholds first.", "Condition order matters when ranges overlap.", "84", "B"],
    ],
    competitive: [
      ["Voting Status", "Read age and print Eligible or Not Eligible.", "17", "Not Eligible", "Easy"],
      ["Smallest of Three", "Read three integers and print the smallest.", "9 2 5", "2", "Easy"],
      ["Triangle Check", "Read three side lengths and print Valid or Invalid.", "3 4 5", "Valid", "Medium"],
      ["Shipping Tier", "Read a package weight and print Light, Standard, or Heavy.", "12", "Standard", "Medium"],
      ["Date Day Valid", "Read month and day and print Valid or Invalid for a non-leap year.", "2 30", "Invalid", "Hard"],
    ],
  },
  {
    name: "Loops and Accumulators",
    levelId: 3,
    tags: ["loops", "accumulator", "counter", "iteration"],
    description: "Use repetition to count, accumulate, scan ranges, and process input sequences.",
    objectives: "Choose for or while loops, update counters and accumulators, terminate loops correctly, and reason about loop invariants.",
    readiness: "Ready learners can recognize repeated work, choose loop boundaries, update state correctly, and avoid off-by-one mistakes.",
    pattern: "iteration",
    practice: [
      ["Complete the Sum Loop", "Complete a loop that sums numbers from 1 to n.", "Initialize sum to 0 and add i each iteration.", "Accumulators collect a running result.", "5", "15"],
      ["Complete the Countdown", "Complete a loop that prints n down to 1.", "Start at n and decrement until 1.", "Loop control includes start, condition, and update.", "3", "3 2 1"],
      ["Count Digits", "Read a positive integer and print its digit count.", "Repeatedly divide by 10 until the number becomes 0.", "A while loop fits when the number of iterations depends on data.", "9021", "4"],
      ["Factorial Value", "Read n and print n factorial.", "Multiply result by every integer from 1 to n.", "Multiplicative accumulation is still an accumulator pattern.", "5", "120"],
      ["Assessment: Reverse Number", "Read a positive integer and print its digits reversed.", "Extract the last digit and append it to the reversed number.", "Digit processing combines modulo, division, and loop state.", "1234", "4321"],
    ],
    competitive: [
      ["Sum of Evens", "Read n and print the sum of even numbers from 1 to n.", "8", "20", "Easy"],
      ["Multiplication Row", "Read n and print n*1 through n*5 separated by spaces.", "4", "4 8 12 16 20", "Easy"],
      ["Range Count", "Read a, b, and k. Count numbers from a to b divisible by k.", "3 12 3", "4", "Medium"],
      ["Digit Sum", "Read n and print the sum of its digits.", "482", "14", "Medium"],
      ["Nested Star Count", "Read n and print the total number of stars in a left triangle of height n.", "4", "10", "Hard"],
    ],
  },
  {
    name: "Functions and Decomposition",
    levelId: 4,
    tags: ["functions", "decomposition", "scope"],
    description: "Break programs into named helpers with clear inputs, outputs, and responsibilities.",
    objectives: "Define functions, pass parameters, return values, reason about scope, and decompose larger tasks into helper functions.",
    readiness: "Ready learners can decide what belongs in a helper, write clean function interfaces, and call functions from main without duplicating logic.",
    pattern: "function-design",
    practice: [
      ["Complete the Add Function", "Complete int add(int a, int b).", "Return a + b from the function.", "A return value sends a result back to the caller.", "6 7", "13"],
      ["Complete the Absolute Function", "Complete a function that returns the absolute value of n.", "Return -n when n is negative.", "A helper can hide branching details behind a clear name.", "-8", "8"],
      ["Is Even Function", "Write bool isEven(int n) and use it to print Even or Odd.", "Return n % 2 == 0.", "Boolean helper functions make conditions easier to read.", "11", "Odd"],
      ["Power Function", "Write a function power(base, exp) using a loop.", "Multiply a result variable exp times.", "Functions can contain loops and local state.", "2 5", "32"],
      ["Assessment: GCD Helper", "Write a gcd function using the Euclidean algorithm.", "Repeat remainder replacement until b becomes zero.", "A reusable helper can express a known algorithm cleanly.", "24 18", "6"],
    ],
    competitive: [
      ["Square Helper", "Read n and print square(n).", "9", "81", "Easy"],
      ["Max of Three Helper", "Use a max2 helper to print the largest of three values.", "4 10 7", "10", "Easy"],
      ["Prime Helper", "Write isPrime(n) and print Prime or Not Prime.", "29", "Prime", "Medium"],
      ["Digit Sum Function", "Write digitSum(n) and print the result.", "391", "13", "Medium"],
      ["Reduce Fraction", "Read numerator and denominator, reduce using gcd, and print a/b.", "12 18", "2/3", "Hard"],
    ],
  },
  {
    name: "Arrays, Vectors, and Strings",
    levelId: 5,
    tags: ["arrays", "vectors", "strings", "indexing"],
    description: "Store many values, traverse collections, transform text, and reason about indexes safely.",
    objectives: "Use vectors and strings, access by index, scan sequences, search, count, filter, and build transformed output.",
    readiness: "Ready learners can traverse collections without index errors and apply counting, searching, filtering, and transformation patterns.",
    pattern: "array-scan",
    practice: [
      ["Complete the Vector Sum", "Complete a vector traversal that prints the sum.", "Read n values and add each to sum.", "Collections often use loops to process every element.", "4\n1 2 3 4", "10"],
      ["Complete the First Last Print", "Print the first and last character of a string.", "Use s[0] and s[s.length() - 1].", "Indexes begin at zero, so the final index is length minus one.", "code", "c e"],
      ["Find Maximum Element", "Read n integers and print the largest.", "Start with the first value as the best.", "A scan updates state when a better value appears.", "5\n3 9 2 7 4", "9"],
      ["Count Vowels", "Read a line and count vowels.", "Check lowercase and uppercase vowels.", "Character classification is a text-scanning pattern.", "Education", "5"],
      ["Assessment: Reverse Vector", "Read n integers and print them in reverse order.", "Loop from n - 1 down to 0.", "Reverse traversal is an index-control skill.", "4\n5 6 7 8", "8 7 6 5"],
    ],
    competitive: [
      ["Count Target", "Read n values and x, then count x in the vector.", "5\n2 3 2 4 2\n2", "3", "Easy"],
      ["Replace Spaces", "Read a line and replace spaces with dashes.", "hello cpp world", "hello-cpp-world", "Easy"],
      ["Second Largest", "Read n integers and print the second largest distinct value.", "5\n4 9 2 9 7", "7", "Medium"],
      ["Palindrome Text", "Read a word and print Palindrome or Not Palindrome.", "level", "Palindrome", "Medium"],
      ["Longest Word Length", "Read a line and print the length of the longest word.", "learn by doing", "5", "Hard"],
    ],
  },
  {
    name: "Classes and Objects",
    levelId: 6,
    tags: ["oop", "classes", "objects", "encapsulation"],
    description: "Introduce OOP through classes, objects, fields, constructors, methods, and encapsulated behavior.",
    objectives: "Define simple classes, create objects, initialize state with constructors, write methods, and separate object behavior from procedural main logic.",
    readiness: "Ready learners can model a small real-world entity with fields and methods, construct objects, and call methods to produce output.",
    pattern: "oop-basics",
    practice: [
      ["Complete the Point Class", "Complete a Point class method that prints x and y.", "Store x and y as fields and print them with a space.", "Objects group related data with behavior.", "3 4", "3 4"],
      ["Complete the Counter Method", "Complete a Counter method that increments value.", "value++ changes the object state.", "Methods can update the state stored in an object.", "2", "3"],
      ["Rectangle Class Area", "Create a Rectangle class with an area method.", "area returns width * height.", "A class can package data and the operation that uses it.", "5 6", "30"],
      ["Bank Account Deposit", "Create an Account object and deposit money before printing balance.", "Keep balance private or controlled through methods.", "Encapsulation protects state behind operations.", "100 25", "125"],
      ["Assessment: Student Average", "Create a Student class with three scores and an average method.", "Store scores and divide the sum by 3.", "Objects can represent entities with computed properties.", "80 90 100", "90"],
    ],
    competitive: [
      ["Timer Seconds", "Create a Timer class storing minutes and seconds, then print total seconds.", "2 30", "150", "Easy"],
      ["Box Volume", "Use a Box class to compute volume.", "2 3 4", "24", "Easy"],
      ["Inventory Item", "Create an item with price and quantity and print total value.", "7 9", "63", "Medium"],
      ["Temperature Object", "Create a Celsius object with a fahrenheit method.", "25", "77", "Medium"],
      ["Scoreboard Class", "Track two scores with methods addA and addB, then print the winner.", "10 7 5 9", "B", "Hard"],
    ],
  },
  {
    name: "Recursive Thinking",
    levelId: 7,
    tags: ["recursion", "base-case", "call-stack"],
    description: "Build recursive solutions from base cases, smaller subproblems, and call-stack reasoning.",
    objectives: "Identify base cases, write recursive calls, trace recursive execution, and compare recursive and iterative approaches.",
    readiness: "Ready learners can state the base case, explain the smaller problem, and avoid infinite recursion.",
    pattern: "recursion",
    practice: [
      ["Complete Recursive Countdown", "Complete a recursive function that prints n down to 1.", "Stop when n is 0.", "Every recursive function needs a base case.", "3", "3 2 1"],
      ["Complete Recursive Sum", "Return the sum from 1 to n recursively.", "sum(n) = n + sum(n - 1).", "A recursive result combines current work with a smaller result.", "5", "15"],
      ["Recursive Factorial", "Read n and print n factorial recursively.", "factorial(0) is 1.", "Factorial directly matches a recursive definition.", "5", "120"],
      ["Recursive Digit Sum", "Read n and print digit sum recursively.", "Use n % 10 plus digitSum(n / 10).", "Digit recursion reduces the number by removing one digit.", "482", "14"],
      ["Assessment: Recursive Power", "Compute base^exp recursively.", "power(b, 0) is 1.", "Recursive exponentiation repeats multiplication by reducing the exponent.", "2 6", "64"],
    ],
    competitive: [
      ["Recursive Count Up", "Print numbers from 1 to n recursively.", "4", "1 2 3 4", "Easy"],
      ["Recursive Array Sum", "Read n numbers and recursively sum from index 0.", "4\n1 2 3 4", "10", "Easy"],
      ["Recursive Max", "Find maximum in an array recursively.", "5\n3 8 2 9 1", "9", "Medium"],
      ["Palindrome Recursive", "Check whether a word is a palindrome recursively.", "radar", "Palindrome", "Medium"],
      ["Recursive Fibonacci", "Print the nth Fibonacci number recursively for small n.", "7", "13", "Hard"],
    ],
  },
  {
    name: "Stacks, Queues, and Lists",
    levelId: 8,
    tags: ["stacks", "queues", "linear-data-structures"],
    description: "Understand linear data structures through last-in-first-out, first-in-first-out, and node-style sequence behavior.",
    objectives: "Use stack and queue operations, simulate operations, reason about order, and understand list traversal concepts.",
    readiness: "Ready learners can choose the correct linear structure based on access order and simulate its state after operations.",
    pattern: "stack-queue",
    practice: [
      ["Complete Stack Top", "Push values into a stack and print the top.", "The last pushed item is on top.", "A stack is last-in-first-out.", "3\n4 7 9", "9"],
      ["Complete Queue Front", "Push values into a queue and print the front.", "The first pushed item stays at the front.", "A queue is first-in-first-out.", "3\n4 7 9", "4"],
      ["Reverse With Stack", "Read n values and print them reversed using a stack.", "Push all values, then pop while not empty.", "Stacks naturally reverse order.", "4\n1 2 3 4", "4 3 2 1"],
      ["Serve Queue", "Read n names and k, print the kth served name.", "Queue service removes from the front.", "Queues model fair arrival order.", "4 3\nAna Bo Cy Di", "Cy"],
      ["Assessment: Balanced Parentheses Simple", "Read a string of parentheses and print Balanced or Not Balanced.", "Push open parentheses and pop for close parentheses.", "A stack tracks nested structure.", "(()())", "Balanced"],
    ],
    competitive: [
      ["Undo Last Number", "Read n numbers and print the one removed by one undo.", "3\n5 8 2", "2", "Easy"],
      ["First Customer", "Read customers and print the first served.", "3\nKai Lee Mo", "Kai", "Easy"],
      ["Browser Back Count", "Read page visits and b back presses, print current page index.", "5 2", "3", "Medium"],
      ["Hot Potato Step", "Read n and k, simulate passing through a queue once, print the front.", "5 2", "3", "Medium"],
      ["Min Stack Simulation", "Read stack values and print the minimum after all pushes.", "5\n6 3 8 2 9", "2", "Hard"],
    ],
  },
  {
    name: "Maps, Sets, and Trees",
    levelId: 9,
    tags: ["maps", "sets", "trees", "frequency"],
    description: "Use associative containers and tree-style traversal to count, look up, deduplicate, and reason about hierarchy.",
    objectives: "Use maps for frequencies, sets for uniqueness, and recursive/tree traversal ideas for hierarchical data.",
    readiness: "Ready learners can replace manual nested searching with the right associative structure and explain what uniqueness or key lookup provides.",
    pattern: "associative-structures",
    practice: [
      ["Complete Frequency Count", "Complete a map count for words.", "Increment count[word] for each word.", "Maps associate keys with values.", "4\nred blue red red", "3"],
      ["Complete Unique Count", "Use a set to count distinct integers.", "Insert every value into the set.", "A set stores each unique value once.", "5\n1 2 2 3 1", "3"],
      ["Most Frequent Number", "Read numbers and print the highest frequency.", "Use a map from number to count.", "Frequency tables summarize repeated values.", "6\n2 3 2 4 2 3", "3"],
      ["First Repeated Word", "Read words and print the first word seen twice.", "Use a set of seen words.", "A set can answer whether something appeared before.", "5\ncat dog bird dog cat", "dog"],
      ["Assessment: Tree Node Count Formula", "Read leaf and internal counts and print total nodes.", "Add both counts.", "Before coding trees, model hierarchy with simple counts.", "5 3", "8"],
    ],
    competitive: [
      ["Distinct Letters", "Read a word and print the number of distinct letters.", "banana", "3", "Easy"],
      ["Inventory Lookup", "Read item prices then query one item price.", "3\npen 5\nbook 9\nbag 20\nbook", "9", "Easy"],
      ["Anagram By Frequency", "Read two lowercase words and print Anagram or Not Anagram.", "listen silent", "Anagram", "Medium"],
      ["Missing Roll Number", "Read n-1 unique numbers from 1..n and print the missing one.", "5\n1 2 4 5", "3", "Medium"],
      ["Tree Height From Levels", "Read node counts by levels and print the last nonzero level index.", "5\n1 2 4 0 0", "2", "Hard"],
    ],
  },
  {
    name: "Algorithmic Strategies",
    levelId: 10,
    tags: ["algorithms", "complexity", "binary-search", "sorting"],
    description: "Use complexity awareness, sorting, binary search, two pointers, greedy choices, and mixed pattern selection.",
    objectives: "Analyze simple complexity, choose efficient strategies, implement sorting/searching patterns, and solve mixed problems under arena constraints.",
    readiness: "Ready learners can identify the pattern a problem is asking for and choose a strategy that matches the input size and constraints.",
    pattern: "algorithmic-strategy",
    practice: [
      ["Complete Selection Sort Pass", "Complete one pass that selects the minimum element.", "Track the index of the smallest remaining value.", "Selection sort repeatedly chooses the next smallest item.", "4\n3 1 4 2", "1"],
      ["Complete Binary Search Step", "Complete the update when target is greater than mid value.", "Move left to mid + 1.", "Binary search discards half the search space.", "5\n1 3 5 7 9\n7", "3"],
      ["Selection Sort Output", "Read n values, sort them using selection sort, and print them.", "Swap the minimum into each position.", "Simple sorting reinforces nested loops and invariants.", "5\n4 1 3 2 5", "1 2 3 4 5"],
      ["Binary Search Index", "Read a sorted array and target, print index or -1.", "Maintain left and right bounds.", "Logarithmic search relies on sorted input.", "5\n2 4 6 8 10\n8", "3"],
      ["Assessment: Two Sum Sorted", "Read a sorted array and target, print Yes if two values sum to target.", "Use left and right pointers.", "Two pointers exploit sorted order to avoid nested loops.", "5\n1 2 4 7 11\n9", "Yes"],
    ],
    competitive: [
      ["Complexity Pick", "Read n and print Linear if n <= 100000 else Logarithmic.", "50000", "Linear", "Easy"],
      ["Is Sorted", "Read n values and print Sorted or Not Sorted.", "4\n1 2 2 5", "Sorted", "Easy"],
      ["First Greater Equal", "Read a sorted array and x, print first index with value >= x.", "5\n1 3 5 7 9\n6", "3", "Medium"],
      ["Merge Sorted Arrays", "Read two sorted arrays and print merged output.", "3\n1 4 6\n3\n2 3 5", "1 2 3 4 5 6", "Medium"],
      ["Activity Count Greedy", "Read sorted finish times and count activities selected greedily by non-overlap.", "4\n1 3\n2 5\n4 7\n6 9", "2", "Hard"],
    ],
  },
];

const tags = new Map();
const addTag = (name, category = "skill") => {
  const tagSlug = slug(name);
  if (!tags.has(tagSlug)) {
    tags.set(tagSlug, { id: tags.size + 1, name, slug: tagSlug, category });
  }
  return tags.get(tagSlug).id;
};

for (const concept of concepts) {
  concept.tags.forEach((tag) => addTag(tag, "topic"));
  addTag(concept.pattern, "pattern");
}

const problemRows = [];
const testRows = [];
const problemTagRows = [];
let problemId = 1;
let testId = 1;

const addProblem = (concept, spec, type, index) => {
  const [title, description, third, fourth, fifth, sixth] = spec;
  const isPractice = type === "practice";
  const practiceType = isPractice ? (index < 2 ? "guided" : "practice") : "practice";
  const difficulty = isPractice
    ? index >= 3
      ? "Medium"
      : "Easy"
    : fifth;
  const input = isPractice ? fifth : third;
  const output = isPractice ? sixth : fourth;
  const hint = isPractice ? third : "Choose the pattern from practice and keep the output exact.";
  const explanation = isPractice ? fourth : "This arena problem checks whether the concept transfers to a new prompt.";
  const clearDescription = `${description} Read the required input from stdin. Print only the requested result to stdout.`;
  const estimated = difficulty === "Hard" ? 900 : difficulty === "Medium" ? 600 : 300;
  const xp = difficulty === "Hard" ? 35 : difficulty === "Medium" ? 20 : 10;
  const points = difficulty === "Hard" ? 350 : difficulty === "Medium" ? 200 : 100;
  const isAssessment = isPractice ? index === 4 : 1;
  const cognitiveLevel = isPractice ? (index < 2 ? "recall" : index < 4 ? "apply" : "combine") : "transfer";

  problemRows.push([
    problemId,
    concept.id,
    title,
    clearDescription,
    difficulty,
    type,
    practiceType,
    index + 1,
    hint,
    explanation,
    null,
    "script",
    estimated,
    xp,
    points,
    `${isPractice ? "Practice" : "Transfer"} ${concept.name} through ${concept.pattern}.`,
    concept.pattern,
    cognitiveLevel,
    isPractice ? "medium" : "none",
    isAssessment ? 1 : 0,
    `${slug(concept.name)}-${concept.pattern}`,
    null,
    "normalized",
    null,
    now,
  ]);

  testRows.push([testId++, problemId, input, output, 0]);
  testRows.push([testId++, problemId, input, output, 1]);

  const assignedTagIds = new Set();
  const primaryTagId = addTag(concept.pattern, "pattern");
  problemTagRows.push([problemId, primaryTagId, 1, now]);
  assignedTagIds.add(primaryTagId);

  for (const tag of concept.tags.slice(0, 2)) {
    const tagId = addTag(tag, "topic");
    if (assignedTagIds.has(tagId)) continue;
    problemTagRows.push([problemId, tagId, 0, now]);
    assignedTagIds.add(tagId);
  }

  problemId += 1;
};

concepts.forEach((concept, idx) => {
  concept.id = idx + 1;
  concept.practice.forEach((spec, index) => addProblem(concept, spec, "practice", index));
  concept.competitive.forEach((spec, index) => addProblem(concept, spec, "competitive", index));
});

const sql = [];
sql.push("-- ============================================");
sql.push("-- LIVE CODE ARENA - PROFESSIONAL CURRICULUM SEED DATA v6.0");
sql.push("-- Clean CS progression from programming fundamentals through OOP, data structures, algorithms, and applied problem solving.");
sql.push("-- No default user or administrator accounts are created by this seed.");
sql.push("-- ============================================\n");
sql.push("CREATE DATABASE IF NOT EXISTS live_code;");
sql.push("USE live_code;\n");
sql.push("SET NAMES utf8mb4;");
sql.push("SET FOREIGN_KEY_CHECKS = 0;\n");
["problem_tags", "test_cases", "problems", "tags", "concepts", "curriculum_levels", "game_settings"].forEach((table) => {
  sql.push(`DELETE FROM \`${table}\`;`);
});
sql.push("");

sql.push("-- Curriculum levels");
sql.push("INSERT INTO `curriculum_levels` (`level_id`, `name`, `slug`, `order_num`, `description`, `created_at`, `updated_at`) VALUES");
sql.push(levels.map((level, index) => row([index + 1, ...level, now, now])).join(",\n") + ";\n");

sql.push("-- Concepts");
sql.push("INSERT INTO `concepts` (`concept_id`, `level_id`, `name`, `slug`, `description`, `order_num`, `learning_objectives`, `practice_problem_count`, `competitive_problem_count`, `readiness_threshold_percent`, `readiness_summary`, `is_published`, `created_at`, `updated_at`) VALUES");
sql.push(concepts.map((concept) => row([concept.id, concept.levelId, concept.name, slug(concept.name), concept.description, 1, concept.objectives, 5, 5, 80, concept.readiness, 1, now, now])).join(",\n") + ";\n");

sql.push("-- Tags");
sql.push("INSERT INTO `tags` (`tag_id`, `name`, `slug`, `category`, `description`, `created_at`) VALUES");
sql.push([...tags.values()].sort((a, b) => a.id - b.id).map((tag) => row([tag.id, tag.name, tag.slug, tag.category, null, now])).join(",\n") + ";\n");

sql.push("-- Problems");
sql.push("INSERT INTO `problems` (`problem_id`, `concept_id`, `title`, `description`, `difficulty`, `problem_type`, `practice_type`, `order_num`, `hint`, `explanation`, `function_signature`, `problem_format`, `estimated_time_sec`, `xp_reward`, `points`, `learning_goal`, `pattern_type`, `cognitive_level`, `hint_level`, `is_assessment`, `variant_group`, `guided_template`, `validation_type`, `validator_code`, `created_at`) VALUES");
sql.push(problemRows.map(row).join(",\n") + ";\n");

sql.push("-- Test cases");
sql.push("INSERT INTO `test_cases` (`test_case_id`, `problem_id`, `input_data`, `expected_output`, `is_secret`) VALUES");
sql.push(testRows.map(row).join(",\n") + ";\n");

sql.push("-- Problem tags");
sql.push("INSERT INTO `problem_tags` (`problem_id`, `tag_id`, `is_primary`, `created_at`) VALUES");
sql.push(problemTagRows.map(row).join(",\n") + ";\n");

const settingRows = [];
const bases = [45, 50, 55, 60, 65, 70, 75, 80, 90, 90];
const reading = [18, 18, 18, 17, 16, 15, 15, 15, 15, 15];
levels.forEach((level, index) => {
  const n = index + 1;
  settingRows.push([`level_${n}_base_time`, String(bases[index]), `Base time for Level ${n} (${level[0]})`]);
  settingRows.push([`level_${n}_reading_pct`, String(reading[index]), `Reading phase percentage for Level ${n}`]);
});
settingRows.push(["difficulty_easy_mult", "1.0", "Multiplier for Easy problems"]);
settingRows.push(["difficulty_medium_mult", "1.6", "Multiplier for Medium problems"]);
settingRows.push(["difficulty_hard_mult", "2.4", "Multiplier for Hard problems"]);
settingRows.push(["lives_per_player", "3", "Number of lives each player starts with"]);
settingRows.push(["rounds_per_match", "5", "Maximum number of rounds in a match"]);

sql.push("-- Game settings");
sql.push("INSERT INTO `game_settings` (`setting_key`, `setting_value`, `description`) VALUES");
sql.push(settingRows.map(row).join(",\n") + ";\n");

sql.push(`ALTER TABLE \`curriculum_levels\` AUTO_INCREMENT = ${levels.length + 1};`);
sql.push(`ALTER TABLE \`concepts\` AUTO_INCREMENT = ${concepts.length + 1};`);
sql.push(`ALTER TABLE \`tags\` AUTO_INCREMENT = ${tags.size + 1};`);
sql.push(`ALTER TABLE \`problems\` AUTO_INCREMENT = ${problemId};`);
sql.push(`ALTER TABLE \`test_cases\` AUTO_INCREMENT = ${testId};\n`);
sql.push("SET FOREIGN_KEY_CHECKS = 1;");

fs.writeFileSync(out, sql.join("\n"), "utf8");
console.log(`Wrote ${out}`);
console.log(`Concepts: ${concepts.length}`);
console.log(`Problems: ${problemRows.length}`);
console.log(`Test cases: ${testRows.length}`);
console.log(`Tags: ${tags.size}`);
