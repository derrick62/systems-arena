-- ============================================
-- C++ CURRICULUM - 7 LEVELS, 35 PROBLEMS
-- ============================================
-- 5 problems per level, 5 test cases each (3 visible + 2 secret)
-- Total: 35 problems, 175 test cases
-- ============================================

USE live_code;

-- ============================================
-- ADD is_secret COLUMN (if not already added)
-- ============================================
ALTER TABLE test_cases ADD COLUMN IF NOT EXISTS is_secret BOOLEAN DEFAULT FALSE AFTER expected_output;

-- ============================================
-- LEVELS
-- ============================================
INSERT INTO curriculum_levels (name, slug, order_num, description) VALUES
('C++ Foundations', 'cpp-foundations', 1, 'Basic input/output, variables, data types, and arithmetic operations in C++.'),
('C++ Control Flow', 'cpp-control-flow', 2, 'Conditional statements, logical operators, and decision making in C++.'),
('C++ Loops & Iteration', 'cpp-loops-iteration', 3, 'For loops, while loops, and iterative problem solving in C++.'),
('C++ Functions', 'cpp-functions', 4, 'Function definition, parameters, return values, and modular programming.'),
('C++ Arrays & Vectors', 'cpp-arrays-vectors', 5, 'Working with arrays, vectors, and basic STL containers.'),
('C++ Strings', 'cpp-strings', 6, 'String manipulation, character handling, and text processing.'),
('C++ Algorithms', 'cpp-algorithms', 7, 'Searching, sorting, and fundamental algorithmic thinking in C++.');

-- ============================================
-- LEVEL 1: C++ Foundations (5 problems)
-- ============================================
INSERT INTO concepts (level_id, name, slug, order_num, description, learning_objectives, practice_problem_count) VALUES
(1, 'C++ Foundations', 'cpp-foundations', 1,
 'Basic input/output using cin/cout, variable declaration, data types (int, double, char), and arithmetic operations.',
 'Master standard input/output streams, declare and initialize variables of different types, and perform basic calculations.',
 5);
SET @concept_id = LAST_INSERT_ID();

INSERT INTO problems (concept_id, title, description, difficulty, problem_type, practice_type, order_num, hint, explanation) VALUES
(@concept_id, 'Hello C++', 'Write a C++ program that prints "Hello, C++!" (without quotes) to the console using cout.', 'Easy', 'practice', 'practice', 1,
 'Include <iostream> and use cout << to output text. Don''t forget using namespace std; or std::cout.',
 'cout sends data to standard output. The << operator chains output values together.'),
(@concept_id, 'Add Two Integers', 'Write a C++ program that reads two integers from stdin and prints their sum.', 'Easy', 'practice', 'practice', 2,
 'Use cin >> a >> b to read two integers. Print a + b with cout.',
 'cin reads from standard input. Multiple values can be read by chaining >> operators.'),
(@concept_id, 'Multiply Three Numbers', 'Write a C++ program that reads three integers and prints their product.', 'Easy', 'practice', 'practice', 3,
 'Read all three with cin >> a >> b >> c. Print a * b * c.',
 'The * operator performs multiplication. Parentheses control order of operations.'),
(@concept_id, 'Calculate Average', 'Write a C++ program that reads four integers and prints their average as a decimal number (double).', 'Easy', 'practice', 'practice', 4,
 'Sum all four numbers, then divide by 4.0 (not 4) to get a decimal result. Use double for the average variable.',
 'Integer division truncates. To get a decimal result, divide by a double (e.g., 4.0) or cast to double.'),
(@concept_id, 'Swap Two Variables', 'Write a C++ program that reads two integers, swaps their values using a temporary variable, and prints them swapped.', 'Easy', 'practice', 'practice', 5,
 'Use a third variable: temp = a; a = b; b = temp; Then print a and b separated by a space.',
 'Swapping requires a temporary variable to hold one value while the other is overwritten.');

-- Level 1 Test Cases
INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(1, '{}', '"Hello, C++!"', FALSE), (1, '{}', '"Hello, C++!"', FALSE), (1, '{}', '"Hello, C++!"', FALSE),
(1, '{}', '"Hello, C++!"', TRUE), (1, '{}', '"Hello, C++!"', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(2, '{"a": 5, "b": 10}', '15', FALSE), (2, '{"a": -3, "b": 7}', '4', FALSE), (2, '{"a": 0, "b": 0}', '0', FALSE),
(2, '{"a": 100, "b": 200}', '300', TRUE), (2, '{"a": -50, "b": -25}', '-75', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(3, '{"a": 2, "b": 3, "c": 4}', '24', FALSE), (3, '{"a": 1, "b": 1, "c": 1}', '1', FALSE), (3, '{"a": 5, "b": 0, "c": 10}', '0', FALSE),
(3, '{"a": -2, "b": 3, "c": 4}', '-24', TRUE), (3, '{"a": 10, "b": 10, "c": 10}', '1000', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(4, '{"a": 10, "b": 20, "c": 30, "d": 40}', '25.0', FALSE), (4, '{"a": 1, "b": 2, "c": 3, "d": 4}', '2.5', FALSE), (4, '{"a": 0, "b": 0, "c": 0, "d": 0}', '0.0', FALSE),
(4, '{"a": 5, "b": 5, "c": 5, "d": 5}', '5.0', TRUE), (4, '{"a": 100, "b": 50, "c": 25, "d": 25}', '50.0', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(5, '{"a": 3, "b": 7}', '7 3', FALSE), (5, '{"a": 10, "b": 20}', '20 10', FALSE), (5, '{"a": 0, "b": 0}', '0 0', FALSE),
(5, '{"a": -5, "b": 5}', '5 -5', TRUE), (5, '{"a": 99, "b": 1}', '1 99', TRUE);

-- ============================================
-- LEVEL 2: C++ Control Flow (5 problems)
-- ============================================
INSERT INTO concepts (level_id, name, slug, order_num, description, learning_objectives, practice_problem_count) VALUES
(2, 'C++ Control Flow', 'cpp-control-flow', 1,
 'Conditional statements (if, else if, else), comparison operators, and logical operators.',
 'Use if-else chains to make decisions, combine conditions with && and ||, and handle multiple branches.',
 5);
SET @concept_id = LAST_INSERT_ID();

INSERT INTO problems (concept_id, title, description, difficulty, problem_type, practice_type, order_num, hint, explanation) VALUES
(@concept_id, 'Maximum of Two', 'Write a C++ program that reads two integers and prints the larger one.', 'Easy', 'practice', 'practice', 1,
 'Use if (a > b) cout << a; else cout << b;. Handle equal case gracefully.',
 'The if statement allows conditional execution based on a boolean expression.'),
(@concept_id, 'Even or Odd', 'Write a C++ program that reads an integer and prints "Even" or "Odd".', 'Easy', 'practice', 'practice', 2,
 'Use the modulo operator: if (n % 2 == 0) it is even, otherwise odd.',
 'Modulo (%) returns remainder. Even numbers have remainder 0 when divided by 2.'),
(@concept_id, 'Number Sign', 'Write a C++ program that reads an integer and prints "Positive", "Negative", or "Zero".', 'Easy', 'practice', 'practice', 3,
 'Chain if-else if-else: check > 0 first, then < 0, else it is zero.',
 'Multiple conditions are checked in order. The first matching block executes.'),
(@concept_id, 'Grade Calculator', 'Write a C++ program that reads a score (0-100) and prints the letter grade: A (90+), B (80-89), C (70-79), D (60-69), F (<60).', 'Easy', 'practice', 'practice', 4,
 'Use if-else if chain starting from highest grade (A) down to F. Use >= for each threshold.',
 'Checking from highest to lowest ensures correct classification at boundary values.'),
(@concept_id, 'Leap Year', 'Write a C++ program that reads a year and prints "Leap Year" or "Not a Leap Year". Leap years: divisible by 4, but not by 100 unless divisible by 400.', 'Medium', 'practice', 'practice', 5,
 'Combine conditions with && and ||: (year % 4 == 0 && year % 100 != 0) || (year % 400 == 0)',
 'Leap year rules require compound conditions. Parentheses ensure correct evaluation order.');

-- Level 2 Test Cases
INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(6, '{"a": 5, "b": 10}', '10', FALSE), (6, '{"a": 7, "b": 3}', '7', FALSE), (6, '{"a": -1, "b": -5}', '-1', FALSE),
(6, '{"a": 42, "b": 42}', '42', TRUE), (6, '{"a": 0, "b": -100}', '0', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(7, '{"n": 4}', '"Even"', FALSE), (7, '{"n": 7}', '"Odd"', FALSE), (7, '{"n": 0}', '"Even"', FALSE),
(7, '{"n": 100}', '"Even"', TRUE), (7, '{"n": -3}', '"Odd"', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(8, '{"n": 42}', '"Positive"', FALSE), (8, '{"n": -7}', '"Negative"', FALSE), (8, '{"n": 0}', '"Zero"', FALSE),
(8, '{"n": 1000}', '"Positive"', TRUE), (8, '{"n": -999}', '"Negative"', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(9, '{"score": 95}', '"A"', FALSE), (9, '{"score": 85}', '"B"', FALSE), (9, '{"score": 65}', '"D"', FALSE),
(9, '{"score": 72}', '"C"', TRUE), (9, '{"score": 55}', '"F"', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(10, '{"year": 2024}', '"Leap Year"', FALSE), (10, '{"year": 1900}', '"Not a Leap Year"', FALSE), (10, '{"year": 2000}', '"Leap Year"', FALSE),
(10, '{"year": 2023}', '"Not a Leap Year"', TRUE), (10, '{"year": 1600}', '"Leap Year"', TRUE);

-- ============================================
-- LEVEL 3: C++ Loops & Iteration (5 problems)
-- ============================================
INSERT INTO concepts (level_id, name, slug, order_num, description, learning_objectives, practice_problem_count) VALUES
(3, 'C++ Loops & Iteration', 'cpp-loops-iteration', 1,
 'For loops, while loops, nested loops, and iterative problem solving.',
 'Use for and while loops for repetition, accumulate results, and process sequences of data.',
 5);
SET @concept_id = LAST_INSERT_ID();

INSERT INTO problems (concept_id, title, description, difficulty, problem_type, practice_type, order_num, hint, explanation) VALUES
(@concept_id, 'Sum 1 to N', 'Write a C++ program that reads N and prints the sum of all integers from 1 to N.', 'Easy', 'practice', 'practice', 1,
 'Use for(int i = 1; i <= n; i++) and accumulate sum += i. Print sum after the loop.',
 'A for loop runs a fixed number of iterations. The counter i takes each value from 1 to n.'),
(@concept_id, 'Factorial', 'Write a C++ program that reads N and prints N! (N factorial). 0! = 1.', 'Easy', 'practice', 'practice', 2,
 'Initialize result = 1. Loop from 1 to N multiplying result by i. Use long long for larger values.',
 'Factorial grows quickly. long long (64-bit integer) can hold up to 20! safely.'),
(@concept_id, 'Multiplication Table', 'Write a C++ program that reads N and prints its multiplication table from 1 to 10. Each line format: "N x i = result"', 'Easy', 'practice', 'practice', 3,
 'Use for(int i = 1; i <= 10; i++) printing n << " x " << i << " = " << n*i on each line.',
 'endl or \\n creates a new line. Use \\n for better performance in tight loops.'),
(@concept_id, 'Count Digits', 'Write a C++ program that reads a positive integer and prints how many digits it has.', 'Easy', 'practice', 'practice', 4,
 'Use while(n > 0): count++, n /= 10. Print count after the loop.',
 'Each division by 10 removes one digit. The loop runs once per digit.'),
(@concept_id, 'Reverse Number', 'Write a C++ program that reads a positive integer and prints its digits reversed.', 'Medium', 'practice', 'practice', 5,
 'Use while(n > 0): digit = n % 10; rev = rev * 10 + digit; n /= 10; Print rev.',
 'Extract digits with % and build the reversed number by shifting with * 10.');

-- Level 3 Test Cases
INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(11, '{"n": 5}', '15', FALSE), (11, '{"n": 1}', '1', FALSE), (11, '{"n": 10}', '55', FALSE),
(11, '{"n": 100}', '5050', TRUE), (11, '{"n": 0}', '0', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(12, '{"n": 5}', '120', FALSE), (12, '{"n": 0}', '1', FALSE), (12, '{"n": 1}', '1', FALSE),
(12, '{"n": 10}', '3628800', TRUE), (12, '{"n": 7}', '5040', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(13, '{"n": 3}', '"3 x 1 = 3\\n3 x 2 = 6\\n3 x 3 = 9\\n3 x 4 = 12\\n3 x 5 = 15\\n3 x 6 = 18\\n3 x 7 = 21\\n3 x 8 = 24\\n3 x 9 = 27\\n3 x 10 = 30"', FALSE),
(13, '{"n": 1}', '"1 x 1 = 1\\n1 x 2 = 2\\n1 x 3 = 3\\n1 x 4 = 4\\n1 x 5 = 5\\n1 x 6 = 6\\n1 x 7 = 7\\n1 x 8 = 8\\n1 x 9 = 9\\n1 x 10 = 10"', FALSE),
(13, '{"n": 0}', '"0 x 1 = 0\\n0 x 2 = 0\\n0 x 3 = 0\\n0 x 4 = 0\\n0 x 5 = 0\\n0 x 6 = 0\\n0 x 7 = 0\\n0 x 8 = 0\\n0 x 9 = 0\\n0 x 10 = 0"', FALSE),
(13, '{"n": 7}', '"7 x 1 = 7\\n7 x 2 = 14\\n7 x 3 = 21\\n7 x 4 = 28\\n7 x 5 = 35\\n7 x 6 = 42\\n7 x 7 = 49\\n7 x 8 = 56\\n7 x 9 = 63\\n7 x 10 = 70"', TRUE),
(13, '{"n": 12}', '"12 x 1 = 12\\n12 x 2 = 24\\n12 x 3 = 36\\n12 x 4 = 48\\n12 x 5 = 60\\n12 x 6 = 72\\n12 x 7 = 84\\n12 x 8 = 96\\n12 x 9 = 108\\n12 x 10 = 120"', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(14, '{"n": 12345}', '5', FALSE), (14, '{"n": 7}', '1', FALSE), (14, '{"n": 1000}', '4', FALSE),
(14, '{"n": 999999}', '6', TRUE), (14, '{"n": 0}', '1', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(15, '{"n": 123}', '321', FALSE), (15, '{"n": 100}', '1', FALSE), (15, '{"n": 5}', '5', FALSE),
(15, '{"n": 987654}', '456789', TRUE), (15, '{"n": 0}', '0', TRUE);

-- ============================================
-- LEVEL 4: C++ Functions (5 problems)
-- ============================================
INSERT INTO concepts (level_id, name, slug, order_num, description, learning_objectives, practice_problem_count) VALUES
(4, 'C++ Functions', 'cpp-functions', 1,
 'Function definition, parameters, return values, function prototypes, and modular code organization.',
 'Write reusable functions with parameters and return types, understand scope, and organize code into logical units.',
 5);
SET @concept_id = LAST_INSERT_ID();

INSERT INTO problems (concept_id, title, description, difficulty, problem_type, practice_type, order_num, hint, explanation) VALUES
(@concept_id, 'Add Function', 'Write a C++ program with a function add(int a, int b) that returns the sum. Read two integers from stdin, call the function, and print the result.', 'Easy', 'practice', 'practice', 1,
 'Define int add(int a, int b) { return a + b; }. Call it from main() with the input values.',
 'Functions encapsulate logic and can be called multiple times. Parameters pass data into the function.'),
(@concept_id, 'Maximum Function', 'Write a C++ program with a function max(int a, int b) that returns the larger value. Read two integers, call the function, and print the result.', 'Easy', 'practice', 'practice', 2,
 'Define int max(int a, int b) { return (a > b) ? a : b; } or use if-else.',
 'The ternary operator ?: provides a compact way to return one of two values based on a condition.'),
(@concept_id, 'Is Even Function', 'Write a C++ program with a function bool isEven(int n) that returns true if n is even. Read an integer, call the function, and print "Even" or "Odd".', 'Easy', 'practice', 'practice', 3,
 'Define bool isEven(int n) { return n % 2 == 0; }. Use the function in an if statement in main().',
 'bool functions return true or false. They can be used directly in conditional expressions.'),
(@concept_id, 'Power Function', 'Write a C++ program with a function int power(int base, int exp) that returns base^exp. Read two integers, call the function, and print the result. Do NOT use pow().', 'Medium', 'practice', 'practice', 4,
 'Use a loop inside the function: int result = 1; for(int i=0; i<exp; i++) result *= base; return result;',
 'Implementing your own power function teaches loop-based exponentiation and function return values.'),
(@concept_id, 'GCD Function', 'Write a C++ program with a function int gcd(int a, int b) using the Euclidean algorithm. Read two integers, call the function, and print the GCD.', 'Medium', 'practice', 'practice', 5,
 'while(b != 0) { int temp = b; b = a % b; a = temp; } return a;',
 'The Euclidean algorithm is an efficient method for computing the greatest common divisor.');

-- Level 4 Test Cases
INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(16, '{"a": 5, "b": 10}', '15', FALSE), (16, '{"a": -3, "b": 7}', '4', FALSE), (16, '{"a": 0, "b": 0}', '0', FALSE),
(16, '{"a": 100, "b": 200}', '300', TRUE), (16, '{"a": -50, "b": -25}', '-75', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(17, '{"a": 5, "b": 10}', '10', FALSE), (17, '{"a": 7, "b": 3}', '7', FALSE), (17, '{"a": -1, "b": -5}', '-1', FALSE),
(17, '{"a": 42, "b": 42}', '42', TRUE), (17, '{"a": 0, "b": -100}', '0', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(18, '{"n": 4}', '"Even"', FALSE), (18, '{"n": 7}', '"Odd"', FALSE), (18, '{"n": 0}', '"Even"', FALSE),
(18, '{"n": 100}', '"Even"', TRUE), (18, '{"n": -3}', '"Odd"', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(19, '{"base": 2, "exp": 3}', '8', FALSE), (19, '{"base": 5, "exp": 0}', '1', FALSE), (19, '{"base": 1, "exp": 100}', '1', FALSE),
(19, '{"base": 3, "exp": 5}', '243', TRUE), (19, '{"base": 10, "exp": 4}', '10000', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(20, '{"a": 48, "b": 18}', '6', FALSE), (20, '{"a": 17, "b": 13}', '1', FALSE), (20, '{"a": 100, "b": 10}', '10', FALSE),
(20, '{"a": 270, "b": 192}', '6', TRUE), (20, '{"a": 0, "b": 5}', '5', TRUE);

-- ============================================
-- LEVEL 5: C++ Arrays & Vectors (5 problems)
-- ============================================
INSERT INTO concepts (level_id, name, slug, order_num, description, learning_objectives, practice_problem_count) VALUES
(5, 'C++ Arrays & Vectors', 'cpp-arrays-vectors', 1,
 'Working with arrays, std::vector, indexing, iteration, and basic STL container operations.',
 'Use vectors for dynamic arrays, iterate with indices and range-based loops, and perform common array operations.',
 5);
SET @concept_id = LAST_INSERT_ID();

INSERT INTO problems (concept_id, title, description, difficulty, problem_type, practice_type, order_num, hint, explanation) VALUES
(@concept_id, 'Sum Array Elements', 'Write a C++ program that reads N followed by N integers into a vector, then prints the sum of all elements.', 'Easy', 'practice', 'practice', 1,
 'Create vector<int> arr(N). Loop with for(int i=0; i<N; i++) cin >> arr[i]. Sum with another loop.',
 'vector is a dynamic array from <vector> header. It grows as needed and knows its size via .size().'),
(@concept_id, 'Find Maximum', 'Write a C++ program that reads N followed by N integers into a vector, then prints the maximum element.', 'Easy', 'practice', 'practice', 2,
 'Initialize max_val = arr[0]. Loop through remaining elements: if arr[i] > max_val, update max_val.',
 'Finding a maximum requires comparing each element against the current maximum.'),
(@concept_id, 'Linear Search', 'Write a C++ program that reads N, then N integers into a vector, then a search value X. Print the index of X or -1 if not found.', 'Medium', 'practice', 'practice', 3,
 'Loop through the vector. When arr[i] == x, print i and return. If loop completes, print -1.',
 'Linear search checks each element. Time complexity is O(N). Use break to exit early when found.'),
(@concept_id, 'Count Occurrences', 'Write a C++ program that reads N, then N integers into a vector, then a value X. Print how many times X appears.', 'Medium', 'practice', 'practice', 4,
 'Initialize count = 0. Loop through vector: if arr[i] == x, count++. Print count.',
 'Counting occurrences is similar to linear search but continues after finding a match.'),
(@concept_id, 'Reverse Array', 'Write a C++ program that reads N followed by N integers into a vector, then prints the elements in reverse order.', 'Medium', 'practice', 'practice', 5,
 'Loop from N-1 down to 0: cout << arr[i] << " ". This prints elements from last to first.',
 'Reverse iteration uses a decrementing index starting from the last position.');

-- Level 5 Test Cases
INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(21, '{"arr": [1, 2, 3, 4, 5]}', '15', FALSE), (21, '{"arr": [10, 20, 30]}', '60', FALSE), (21, '{"arr": [-1, 1]}', '0', FALSE),
(21, '{"arr": [100, 200, 300, 400]}', '1000', TRUE), (21, '{"arr": [7]}', '7', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(22, '{"arr": [1, 5, 3, 9, 2]}', '9', FALSE), (22, '{"arr": [-5, -2, -9, -1]}', '-1', FALSE), (22, '{"arr": [42]}', '42', FALSE),
(22, '{"arr": [100, 200, 150, 300, 250]}', '300', TRUE), (22, '{"arr": [0, 0, 0, 0]}', '0', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(23, '{"arr": [1, 5, 3, 9, 2], "x": 3}', '2', FALSE), (23, '{"arr": [1, 5, 3, 9, 2], "x": 10}', '-1', FALSE), (23, '{"arr": [7], "x": 7}', '0', FALSE),
(23, '{"arr": [10, 20, 30, 40, 50], "x": 10}', '0', TRUE), (23, '{"arr": [1, 2, 3, 4, 5], "x": 5}', '4', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(24, '{"arr": [1, 2, 3, 2, 1], "x": 2}', '2', FALSE), (24, '{"arr": [5, 5, 5], "x": 5}', '3', FALSE), (24, '{"arr": [1, 2, 3], "x": 4}', '0', FALSE),
(24, '{"arr": [7, 7, 7, 7, 7], "x": 7}', '5', TRUE), (24, '{"arr": [1, 1, 2, 2, 3], "x": 1}', '2', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(25, '{"arr": [1, 2, 3, 4, 5]}', '"5 4 3 2 1"', FALSE), (25, '{"arr": [10, 20, 30]}', '"30 20 10"', FALSE), (25, '{"arr": [7]}', '"7"', FALSE),
(25, '{"arr": [9, 8, 7, 6, 5, 4, 3, 2, 1]}', '"1 2 3 4 5 6 7 8 9"', TRUE), (25, '{"arr": [-1, 0, 1]}', '"1 0 -1"', TRUE);

-- ============================================
-- LEVEL 6: C++ Strings (5 problems)
-- ============================================
INSERT INTO concepts (level_id, name, slug, order_num, description, learning_objectives, practice_problem_count) VALUES
(6, 'C++ Strings', 'cpp-strings', 1,
 'String manipulation using std::string, character access, length, concatenation, and basic text processing.',
 'Work with string objects, access individual characters, get string length, and perform common text operations.',
 5);
SET @concept_id = LAST_INSERT_ID();

INSERT INTO problems (concept_id, title, description, difficulty, problem_type, practice_type, order_num, hint, explanation) VALUES
(@concept_id, 'String Length', 'Write a C++ program that reads a string (using getline) and prints its length.', 'Easy', 'practice', 'practice', 1,
 'Use getline(cin, s) to read the whole line. Print s.length().',
 'string::length() returns the number of characters. Use <string> header.'),
(@concept_id, 'Count Vowels', 'Write a C++ program that reads a string and prints the number of vowels (a, e, i, o, u). Case insensitive.', 'Easy', 'practice', 'practice', 2,
 'Loop through each character. Convert to lowercase with tolower() from <cctype>. Check if it matches a, e, i, o, or u.',
 'tolower() converts uppercase to lowercase for case-insensitive comparison.'),
(@concept_id, 'Reverse String', 'Write a C++ program that reads a string and prints it reversed.', 'Easy', 'practice', 'practice', 3,
 'Loop from s.length()-1 down to 0, printing each character. Or use reverse() from <algorithm>.',
 'Reverse iteration with a for loop: for(int i = s.length()-1; i >= 0; i--).'),
(@concept_id, 'Check Palindrome', 'Write a C++ program that reads a string and prints "Palindrome" or "Not Palindrome". A palindrome reads the same forwards and backwards.', 'Medium', 'practice', 'practice', 4,
 'Compare characters from both ends: s[i] vs s[n-1-i] for i = 0 to n/2. If any mismatch, not a palindrome.',
 'A palindrome check requires n/2 comparisons. Use a bool flag to track if all pairs match.'),
(@concept_id, 'Count Words', 'Write a C++ program that reads a line of text and prints the number of words (separated by spaces).', 'Medium', 'practice', 'practice', 5,
 'Initialize count = 0. Loop through string: if current char is not space AND (it is the first char OR previous char is space), count++.',
 'Word boundaries are detected by transitions from space to non-space characters.');

-- Level 6 Test Cases
INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(26, '{"s": "hello"}', '5', FALSE), (26, '{"s": "C++"}', '3', FALSE), (26, '{"s": ""}', '0', FALSE),
(26, '{"s": "programming"}', '11', TRUE), (26, '{"s": "a b c"}', '5', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(27, '{"s": "hello"}', '2', FALSE), (27, '{"s": "AEIOU"}', '5', FALSE), (27, '{"s": "rhythm"}', '0', FALSE),
(27, '{"s": "Programming"}', '3', TRUE), (27, '{"s": "aEiOu"}', '5', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(28, '{"s": "hello"}', '"olleh"', FALSE), (28, '{"s": "C++"}', '"++C"', FALSE), (28, '{"s": ""}', '""', FALSE),
(28, '{"s": "racecar"}', '"racecar"', TRUE), (28, '{"s": "12345"}', '"54321"', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(29, '{"s": "racecar"}', '"Palindrome"', FALSE), (29, '{"s": "hello"}', '"Not Palindrome"', FALSE), (29, '{"s": "a"}', '"Palindrome"', FALSE),
(29, '{"s": "abccba"}', '"Palindrome"', TRUE), (29, '{"s": "palindrome"}', '"Not Palindrome"', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(30, '{"s": "Hello World"}', '2', FALSE), (30, '{"s": "one two three"}', '3', FALSE), (30, '{"s": "single"}', '1', FALSE),
(30, '{"s": "  leading spaces"}', '2', TRUE), (30, '{"s": "multiple   spaces between"}', '3', TRUE);

-- ============================================
-- LEVEL 7: C++ Algorithms (5 problems)
-- ============================================
INSERT INTO concepts (level_id, name, slug, order_num, description, learning_objectives, practice_problem_count) VALUES
(7, 'C++ Algorithms', 'cpp-algorithms', 1,
 'Fundamental algorithmic thinking: searching, sorting, prime checking, and sequence generation.',
 'Implement binary search, bubble sort, prime checking, GCD calculation, and Fibonacci sequence generation.',
 5);
SET @concept_id = LAST_INSERT_ID();

INSERT INTO problems (concept_id, title, description, difficulty, problem_type, practice_type, order_num, hint, explanation) VALUES
(@concept_id, 'Bubble Sort', 'Write a C++ program that reads N followed by N integers, sorts them using bubble sort, and prints the sorted array.', 'Medium', 'practice', 'practice', 1,
 'Use nested loops: for i=0 to N-1, for j=0 to N-i-2. If arr[j] > arr[j+1], swap them.',
 'Bubble sort repeatedly steps through the list comparing adjacent elements. O(N²) time complexity.'),
(@concept_id, 'Binary Search', 'Write a C++ program that reads a sorted array (N, then N sorted integers) and a value X. Print "Found at index K" or "Not Found" using binary search.', 'Hard', 'practice', 'practice', 2,
 'Use left=0, right=N-1. While left<=right: mid=(left+right)/2. Compare arr[mid] with X and adjust boundaries.',
 'Binary search eliminates half the search space each iteration. Requires sorted input. O(log N) time.'),
(@concept_id, 'Prime Check', 'Write a C++ program that reads an integer > 1 and prints "Prime" or "Not Prime".', 'Medium', 'practice', 'practice', 3,
 'Check divisibility from 2 to sqrt(n). If any i divides n evenly, it is not prime. Use sqrt() from <cmath>.',
 'A prime number has exactly two divisors. Checking up to sqrt(n) is sufficient for primality testing.'),
(@concept_id, 'GCD Euclidean', 'Write a C++ program that reads two positive integers and prints their GCD using the Euclidean algorithm.', 'Medium', 'practice', 'practice', 4,
 'Use while(b != 0): int temp = b; b = a % b; a = temp; Print a.',
 'The Euclidean algorithm repeatedly replaces the larger number with the remainder until reaching zero.'),
(@concept_id, 'Fibonacci Sequence', 'Write a C++ program that reads N and prints the first N Fibonacci numbers separated by spaces. Start: 0, 1.', 'Medium', 'practice', 'practice', 5,
 'Initialize a=0, b=1. Print a. For i=1 to N-1: print b, then next = a+b, a = b, b = next.',
 'Fibonacci uses two variables tracking previous values. Each new term is the sum of the two preceding terms.');

-- Level 7 Test Cases
INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(31, '{"arr": [5, 1, 4, 2, 8]}', '"1 2 4 5 8"', FALSE), (31, '{"arr": [1, 2, 3, 4, 5]}', '"1 2 3 4 5"', FALSE), (31, '{"arr": [3]}', '"3"', FALSE),
(31, '{"arr": [9, 8, 7, 6, 5]}', '"5 6 7 8 9"', TRUE), (31, '{"arr": [-1, -5, 0, 3, -2]}', '"-5 -2 -1 0 3"', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(32, '{"arr": [1, 3, 5, 7, 9], "x": 5}', '"Found at index 2"', FALSE), (32, '{"arr": [1, 3, 5, 7, 9], "x": 10}', '"Not Found"', FALSE), (32, '{"arr": [2], "x": 2}', '"Found at index 0"', FALSE),
(32, '{"arr": [10, 20, 30, 40, 50, 60, 70], "x": 60}', '"Found at index 5"', TRUE), (32, '{"arr": [1, 2, 3, 4, 5], "x": 0}', '"Not Found"', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(33, '{"n": 7}', '"Prime"', FALSE), (33, '{"n": 10}', '"Not Prime"', FALSE), (33, '{"n": 2}', '"Prime"', FALSE),
(33, '{"n": 97}', '"Prime"', TRUE), (33, '{"n": 1}', '"Not Prime"', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(34, '{"a": 48, "b": 18}', '6', FALSE), (34, '{"a": 17, "b": 13}', '1', FALSE), (34, '{"a": 100, "b": 10}', '10', FALSE),
(34, '{"a": 270, "b": 192}', '6', TRUE), (34, '{"a": 0, "b": 5}', '5', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(35, '{"n": 5}', '"0 1 1 2 3"', FALSE), (35, '{"n": 1}', '"0"', FALSE), (35, '{"n": 8}', '"0 1 1 2 3 5 8 13"', FALSE),
(35, '{"n": 10}', '"0 1 1 2 3 5 8 13 21 34"', TRUE), (35, '{"n": 3}', '"0 1 1"', TRUE);

-- ============================================
-- UPDATE CONCEPT PROBLEM COUNTS
-- ============================================
UPDATE concepts SET practice_problem_count = 5 WHERE slug IN (
  'cpp-foundations', 'cpp-control-flow', 'cpp-loops-iteration',
  'cpp-functions', 'cpp-arrays-vectors', 'cpp-strings', 'cpp-algorithms'
);

-- ============================================
-- C++ COMPETITIVE MODE - 7 LEVELS, 35 PROBLEMS
-- ============================================
-- 5 problems per level, 5 test cases each (3 visible + 2 secret)
-- Total: 35 problems, 175 test cases
-- These are DIFFERENT from the practice problems but cover the same concepts
-- ============================================

USE live_code;

-- ============================================
-- LEVEL 1: C++ Foundations (Competitive)
-- ============================================
-- Same concept_id as practice (level 1 concepts already exist)
-- Adding competitive problems to the existing concepts
SET @concept_id = (SELECT concept_id FROM concepts WHERE slug = 'cpp-foundations' LIMIT 1);

INSERT INTO problems (concept_id, title, description, difficulty, problem_type, practice_type, order_num, hint, explanation) VALUES
(@concept_id, 'Rectangle Area', 'Write a C++ program that reads width and height of a rectangle and prints its area (width * height).', 'Easy', 'competitive', 'practice', 1,
 'Multiply the two input values. Use int for whole number results.',
 'Area of a rectangle is calculated by multiplying width by height.'),
(@concept_id, 'Circle Properties', 'Write a C++ program that reads a radius and prints both the circumference (2 * 3.14159 * r) and area (3.14159 * r * r) of a circle on separate lines. Use double for precision.', 'Easy', 'competitive', 'practice', 2,
 'Use double for radius and results. Print circumference first, then area on new line.',
 'Circle formulas require π. Use 3.14159 as an approximation. Format output with proper precision.'),
(@concept_id, 'Temperature Converter', 'Write a C++ program that reads a Celsius temperature and prints the equivalent Fahrenheit temperature. Formula: F = (C * 9.0/5.0) + 32. Print with 1 decimal place.', 'Easy', 'competitive', 'practice', 3,
 'Use double for temperature. Multiply by 9.0/5.0 (not 9/5 which does integer division). Add 32.',
 'Temperature conversion requires floating-point arithmetic. Integer division truncates, so use 9.0/5.0.'),
(@concept_id, 'Simple Interest', 'Write a C++ program that reads principal, rate (as percentage), and time (in years), then prints the simple interest: (P * R * T) / 100.', 'Easy', 'competitive', 'practice', 4,
 'Use double for monetary values. Multiply all three, then divide by 100.',
 'Simple interest formula: I = P × R × T ÷ 100 where R is the annual rate percentage.'),
(@concept_id, 'Digit Extraction', 'Write a C++ program that reads a two-digit integer and prints the sum of its two digits.', 'Medium', 'competitive', 'practice', 5,
 'Extract tens digit: n / 10. Extract ones digit: n % 10. Add them together.',
 'Integer division by 10 gives the tens place. Modulo 10 gives the ones place.');

-- Level 1 Competitive Test Cases
INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(36, '{"width": 5, "height": 10}', '50', FALSE), (36, '{"width": 3, "height": 7}', '21', FALSE), (36, '{"width": 0, "height": 10}', '0', FALSE),
(36, '{"width": 12, "height": 15}', '180', TRUE), (36, '{"width": 100, "height": 100}', '10000', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(37, '{"radius": 5}', '"31.4159\\n78.5398"', FALSE), (37, '{"radius": 1}', '"6.28318\\n3.14159"', FALSE), (37, '{"radius": 0}', '"0.0\\n0.0"', FALSE),
(37, '{"radius": 10}', '"62.8318\\n314.159"', TRUE), (37, '{"radius": 3}', '"18.8495\\n28.2743"', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(38, '{"celsius": 0}', '32.0', FALSE), (38, '{"celsius": 100}', '212.0', FALSE), (38, '{"celsius": -40}', '-40.0', FALSE),
(38, '{"celsius": 37}', '98.6', TRUE), (38, '{"celsius": 25}', '77.0', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(39, '{"principal": 1000, "rate": 5, "time": 2}', '100.0', FALSE), (39, '{"principal": 500, "rate": 10, "time": 1}', '50.0', FALSE), (39, '{"principal": 0, "rate": 5, "time": 3}', '0.0', FALSE),
(39, '{"principal": 2500, "rate": 3, "time": 4}', '300.0', TRUE), (39, '{"principal": 10000, "rate": 7, "time": 5}', '3500.0', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(40, '{"n": 23}', '5', FALSE), (40, '{"n": 10}', '1', FALSE), (40, '{"n": 99}', '18', FALSE),
(40, '{"n": 45}', '9', TRUE), (40, '{"n": 11}', '2', TRUE);

-- ============================================
-- LEVEL 2: C++ Control Flow (Competitive)
-- ============================================
SET @concept_id = (SELECT concept_id FROM concepts WHERE slug = 'cpp-control-flow' LIMIT 1);

INSERT INTO problems (concept_id, title, description, difficulty, problem_type, practice_type, order_num, hint, explanation) VALUES
(@concept_id, 'Valid Triangle', 'Write a C++ program that reads three side lengths and prints "Valid" if they can form a triangle, or "Invalid" otherwise. Triangle inequality: sum of any two sides > third side.', 'Easy', 'competitive', 'practice', 1,
 'Check all three conditions: a+b>c AND a+c>b AND b+c>a. All must be true.',
 'The triangle inequality theorem states that any side must be less than the sum of the other two.'),
(@concept_id, 'Valid Voting Age', 'Write a C++ program that reads an age and prints "Eligible" if 18 or older, or "Not Eligible" if under 18.', 'Easy', 'competitive', 'practice', 2,
 'Simple if-else: if (age >= 18) print "Eligible", else print "Not Eligible".',
 'Voting eligibility is determined by a simple age threshold check.'),
(@concept_id, 'Shipping Cost', 'Write a C++ program that reads a package weight and prints the shipping cost: $5 for <=2kg, $10 for <=5kg, $15 for <=10kg, $25 for >10kg.', 'Medium', 'competitive', 'practice', 3,
 'Use if-else if chain checking weight ranges from smallest to largest.',
 'Tiered pricing requires checking ranges in order from lowest to highest.'),
(@concept_id, 'Rock Paper Scissors', 'Write a C++ program that reads two characters (R, P, or S) representing two players choices and prints "Player 1", "Player 2", or "Draw". R beats S, S beats P, P beats R.', 'Medium', 'competitive', 'practice', 4,
 'Compare the two inputs. Check for draw first (p1 == p2). Then check winning conditions for Player 1.',
 'Rock-Paper-Scissors has three winning conditions and three losing conditions.'),
(@concept_id, 'Date Validator', 'Write a C++ program that reads day, month, and year and prints "Valid" if the date exists, "Invalid" otherwise. Account for days in each month and leap years.', 'Hard', 'competitive', 'practice', 5,
 'Check month range (1-12). Determine max days for that month. February has 29 in leap years, 28 otherwise. Validate day range.',
 'Date validation requires month-specific day limits and leap year calculation for February.');

-- Level 2 Competitive Test Cases
INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(41, '{"a": 3, "b": 4, "c": 5}', '"Valid"', FALSE), (41, '{"a": 1, "b": 2, "c": 10}', '"Invalid"', FALSE), (41, '{"a": 5, "b": 5, "c": 5}', '"Valid"', FALSE),
(41, '{"a": 7, "b": 10, "c": 5}', '"Valid"', TRUE), (41, '{"a": 0, "b": 0, "c": 0}', '"Invalid"', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(42, '{"age": 20}', '"Eligible"', FALSE), (42, '{"age": 17}', '"Not Eligible"', FALSE), (42, '{"age": 18}', '"Eligible"', FALSE),
(42, '{"age": 65}', '"Eligible"', TRUE), (42, '{"age": 10}', '"Not Eligible"', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(43, '{"weight": 1}', '5', FALSE), (43, '{"weight": 4}', '10', FALSE), (43, '{"weight": 15}', '25', FALSE),
(43, '{"weight": 8}', '15', TRUE), (43, '{"weight": 2}', '5', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(44, '{"p1": "R", "p2": "S"}', '"Player 1"', FALSE), (44, '{"p1": "P", "p2": "R"}', '"Player 1"', FALSE), (44, '{"p1": "S", "p2": "S"}', '"Draw"', FALSE),
(44, '{"p1": "S", "p2": "P"}', '"Player 1"', TRUE), (44, '{"p1": "R", "p2": "P"}', '"Player 2"', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(45, '{"day": 29, "month": 2, "year": 2024}', '"Valid"', FALSE), (45, '{"day": 29, "month": 2, "year": 2023}', '"Invalid"', FALSE), (45, '{"day": 31, "month": 4, "year": 2024}', '"Invalid"', FALSE),
(45, '{"day": 31, "month": 12, "year": 2024}', '"Valid"', TRUE), (45, '{"day": 0, "month": 1, "year": 2024}', '"Invalid"', TRUE);

-- ============================================
-- LEVEL 3: C++ Loops & Iteration (Competitive)
-- ============================================
SET @concept_id = (SELECT concept_id FROM concepts WHERE slug = 'cpp-loops-iteration' LIMIT 1);

INSERT INTO problems (concept_id, title, description, difficulty, problem_type, practice_type, order_num, hint, explanation) VALUES
(@concept_id, 'Sum of Evens', 'Write a C++ program that reads N and prints the sum of all even numbers from 1 to N (inclusive).', 'Easy', 'competitive', 'practice', 1,
 'Loop from 1 to N. If i % 2 == 0, add to sum. Print the total.',
 'Even numbers are divisible by 2. Use modulo to check each number in the range.'),
(@concept_id, 'Print Pattern', 'Write a C++ program that reads N and prints a right triangle of asterisks with N rows. Row i has i asterisks.', 'Easy', 'competitive', 'practice', 2,
 'Use nested loops: outer loop for rows (1 to N), inner loop prints i asterisks, then print newline.',
 'Nested loops allow creating 2D patterns. The outer loop controls rows, inner loop controls columns.'),
(@concept_id, 'Sum of Squares', 'Write a C++ program that reads N and prints the sum of squares from 1 to N: 1² + 2² + ... + N².', 'Medium', 'competitive', 'practice', 3,
 'Loop from 1 to N. Add i * i to an accumulator. Print the result.',
 'Sum of squares is a common mathematical series. Use long long to avoid overflow for large N.'),
(@concept_id, 'Collatz Sequence', 'Write a C++ program that reads N and prints the Collatz sequence starting from N until reaching 1. If N is even, divide by 2. If odd, multiply by 3 and add 1. Print each number on the same line separated by spaces.', 'Medium', 'competitive', 'practice', 4,
 'Use while(n > 1): print n, if n%2==0 n/=2 else n=n*3+1. Print 1 at the end.',
 'The Collatz conjecture states this always reaches 1. It demonstrates while loops with dynamic conditions.'),
(@concept_id, 'Prime Factors', 'Write a C++ program that reads N and prints its prime factors in ascending order, separated by spaces. Each factor should appear as many times as it divides N.', 'Hard', 'competitive', 'practice', 5,
 'While n % 2 == 0: print 2, n /= 2. Then for i=3 to sqrt(n) step 2: while n%i==0 print i, n/=i. If n>2, print n.',
 'Prime factorization breaks a number into its prime building blocks by repeated division.');

-- Level 3 Competitive Test Cases
INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(46, '{"n": 10}', '30', FALSE), (46, '{"n": 1}', '0', FALSE), (46, '{"n": 5}', '6', FALSE),
(46, '{"n": 20}', '110', TRUE), (46, '{"n": 0}', '0', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(47, '{"n": 3}', '"*\\n**\\n***"', FALSE), (47, '{"n": 1}', '"*"', FALSE), (47, '{"n": 5}', '"*\\n**\\n***\\n****\\n*****"', FALSE),
(47, '{"n": 4}', '"*\\n**\\n***\\n****"', TRUE), (47, '{"n": 0}', '""', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(48, '{"n": 3}', '14', FALSE), (48, '{"n": 1}', '1', FALSE), (48, '{"n": 5}', '55', FALSE),
(48, '{"n": 10}', '385', TRUE), (48, '{"n": 7}', '140', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(49, '{"n": 6}', '"6 3 10 5 16 8 4 2 1"', FALSE), (49, '{"n": 1}', '"1"', FALSE), (49, '{"n": 8}', '"8 4 2 1"', FALSE),
(49, '{"n": 3}', '"3 10 5 16 8 4 2 1"', TRUE), (49, '{"n": 10}', '"10 5 16 8 4 2 1"', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(50, '{"n": 12}', '"2 2 3"', FALSE), (50, '{"n": 7}', '"7"', FALSE), (50, '{"n": 100}', '"2 2 5 5"', FALSE),
(50, '{"n": 84}', '"2 2 3 7"', TRUE), (50, '{"n": 97}', '"97"', TRUE);

-- ============================================
-- LEVEL 4: C++ Functions (Competitive)
-- ============================================
SET @concept_id = (SELECT concept_id FROM concepts WHERE slug = 'cpp-functions' LIMIT 1);

INSERT INTO problems (concept_id, title, description, difficulty, problem_type, practice_type, order_num, hint, explanation) VALUES
(@concept_id, 'Absolute Value', 'Write a C++ program with a function int absolute(int n) that returns the absolute value. Read an integer, call the function, and print the result.', 'Easy', 'competitive', 'practice', 1,
 'if (n < 0) return -n; else return n; or use the ternary operator: return (n < 0) ? -n : n;',
 'Absolute value converts negative numbers to positive while leaving positive numbers unchanged.'),
(@concept_id, 'Is Prime Function', 'Write a C++ program with a function bool isPrime(int n) that returns true if n is prime. Read an integer, call the function, and print "Prime" or "Not Prime".', 'Medium', 'competitive', 'practice', 2,
 'Handle n<=1 as not prime. Check divisibility from 2 to sqrt(n). If any i divides n, return false.',
 'Encapsulating primality testing in a function makes it reusable and easier to test.'),
(@concept_id, 'Sum of Range Function', 'Write a C++ program with a function int sumRange(int a, int b) that returns the sum of all integers from a to b (inclusive). Read two integers, call the function, and print the result.', 'Easy', 'competitive', 'practice', 3,
 'Use a loop from min(a,b) to max(a,b). Or use the formula: (b-a+1)*(a+b)/2 for efficiency.',
 'Functions can encapsulate mathematical formulas, making main() cleaner and more readable.'),
(@concept_id, 'Is Palindrome Function', 'Write a C++ program with a function bool isPalindrome(int n) that returns true if the number reads the same forwards and backwards. Read an integer, call the function, and print "Palindrome" or "Not Palindrome".', 'Medium', 'competitive', 'practice', 4,
 'Reverse the number digit by digit. If the reversed number equals the original, it is a palindrome.',
 'Checking numeric palindromes requires digit extraction and reconstruction, similar to reversing a number.'),
(@concept_id, 'Nth Prime Function', 'Write a C++ program with a function int nthPrime(int n) that returns the nth prime number (2 is the 1st prime). Read N, call the function, and print the result.', 'Hard', 'competitive', 'practice', 5,
 'Count primes starting from 2. Use a helper isPrime() function. Stop when count reaches n.',
 'Combining functions (nthPrime calling isPrime) demonstrates modular code organization and reusability.');

-- Level 4 Competitive Test Cases
INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(51, '{"n": -5}', '5', FALSE), (51, '{"n": 0}', '0', FALSE), (51, '{"n": 42}', '42', FALSE),
(51, '{"n": -100}', '100', TRUE), (51, '{"n": 999}', '999', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(52, '{"n": 7}', '"Prime"', FALSE), (52, '{"n": 10}', '"Not Prime"', FALSE), (52, '{"n": 2}', '"Prime"', FALSE),
(52, '{"n": 97}', '"Prime"', TRUE), (52, '{"n": 1}', '"Not Prime"', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(53, '{"a": 1, "b": 5}', '15', FALSE), (53, '{"a": 5, "b": 1}', '15', FALSE), (53, '{"a": 3, "b": 3}', '3', FALSE),
(53, '{"a": 10, "b": 20}', '165', TRUE), (53, '{"a": -3, "b": 3}', '0', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(54, '{"n": 121}', '"Palindrome"', FALSE), (54, '{"n": 123}', '"Not Palindrome"', FALSE), (54, '{"n": 5}', '"Palindrome"', FALSE),
(54, '{"n": 12321}', '"Palindrome"', TRUE), (54, '{"n": 100}', '"Not Palindrome"', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(55, '{"n": 1}', '2', FALSE), (55, '{"n": 5}', '11', FALSE), (55, '{"n": 10}', '29', FALSE),
(55, '{"n": 3}', '5', TRUE), (55, '{"n": 7}', '17', TRUE);

-- ============================================
-- LEVEL 5: C++ Arrays & Vectors (Competitive)
-- ============================================
SET @concept_id = (SELECT concept_id FROM concepts WHERE slug = 'cpp-arrays-vectors' LIMIT 1);

INSERT INTO problems (concept_id, title, description, difficulty, problem_type, practice_type, order_num, hint, explanation) VALUES
(@concept_id, 'Average of Array', 'Write a C++ program that reads N followed by N integers and prints their average with 2 decimal places.', 'Easy', 'competitive', 'practice', 1,
 'Sum all elements, divide by N (as double). Use printf("%.2f") or cout with fixed and setprecision(2).',
 'Calculating an average requires summing all elements and dividing by the count. Use double for precision.'),
(@concept_id, 'Second Largest', 'Write a C++ program that reads N followed by N integers and prints the second largest element. Assume all elements are distinct.', 'Medium', 'competitive', 'practice', 2,
 'Find the maximum. Then find the maximum among remaining elements that is less than the maximum.',
 'Finding second largest requires two passes or tracking both largest and second largest in one pass.'),
(@concept_id, 'Remove Duplicates', 'Write a C++ program that reads N followed by N integers and prints the array with consecutive duplicates removed (keep the first occurrence of each sequence).', 'Medium', 'competitive', 'practice', 3,
 'Print the first element. Loop from index 1: if arr[i] != arr[i-1], print arr[i]. This removes consecutive duplicates.',
 'Removing consecutive duplicates compares each element with the previous one.'),
(@concept_id, 'Rotate Array Right', 'Write a C++ program that reads N, then N integers, then K (rotation count). Print the array rotated right by K positions.', 'Medium', 'competitive', 'practice', 4,
 'Effective rotation: K = K % N. Print elements from N-K to N-1, then from 0 to N-K-1.',
 'Array rotation shifts elements. Using modulo handles cases where K > N.'),
(@concept_id, 'Majority Element', 'Write a C++ program that reads N followed by N integers and prints the majority element (appears more than N/2 times). Assume one always exists.', 'Hard', 'competitive', 'practice', 5,
 'Use Moore Voting Algorithm: maintain candidate and count. If count==0, set candidate=arr[i]. If arr[i]==candidate, count++. Else count--.',
 'The majority element appears more than half the time. Moore Voting finds it in O(N) time and O(1) space.');

-- Level 5 Competitive Test Cases
INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(56, '{"arr": [1, 2, 3, 4, 5]}', '3.00', FALSE), (56, '{"arr": [10, 20, 30]}', '20.00', FALSE), (56, '{"arr": [7]}', '7.00', FALSE),
(56, '{"arr": [1, 1, 1, 1]}', '1.00', TRUE), (56, '{"arr": [100, 200, 300, 400]}', '250.00', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(57, '{"arr": [5, 1, 9, 3, 7]}', '7', FALSE), (57, '{"arr": [10, 20]}', '10', FALSE), (57, '{"arr": [1, 5, 3, 9, 2]}', '5', FALSE),
(57, '{"arr": [100, 200, 300]}', '200', TRUE), (57, '{"arr": [8, 3, 12, 5]}', '8', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(58, '{"arr": [1, 1, 2, 2, 3, 3, 3]}', '"1 2 3"', FALSE), (58, '{"arr": [5, 5, 5]}', '"5"', FALSE), (58, '{"arr": [1, 2, 3]}', '"1 2 3"', FALSE),
(58, '{"arr": [4, 4, 1, 1, 1, 2]}', '"4 1 2"', TRUE), (58, '{"arr": [7]}', '"7"', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(59, '{"arr": [1, 2, 3, 4, 5], "k": 2}', '"4 5 1 2 3"', FALSE), (59, '{"arr": [1, 2, 3], "k": 1}', '"3 1 2"', FALSE), (59, '{"arr": [1, 2, 3], "k": 3}', '"1 2 3"', FALSE),
(59, '{"arr": [10, 20, 30, 40], "k": 6}', '"30 40 10 20"', TRUE), (59, '{"arr": [5], "k": 10}', '"5"', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(60, '{"arr": [3, 3, 4, 2, 4, 4, 2, 4, 4]}', '4', FALSE), (60, '{"arr": [1, 1, 1, 1, 2, 1, 1]}', '1', FALSE), (60, '{"arr": [5, 5, 5, 5, 5]}', '5', FALSE),
(60, '{"arr": [2, 2, 1, 1, 1, 2, 2]}', '2', TRUE), (60, '{"arr": [7, 7, 7, 8, 7, 7]}', '7', TRUE);

-- ============================================
-- LEVEL 6: C++ Strings (Competitive)
-- ============================================
SET @concept_id = (SELECT concept_id FROM concepts WHERE slug = 'cpp-strings' LIMIT 1);

INSERT INTO problems (concept_id, title, description, difficulty, problem_type, practice_type, order_num, hint, explanation) VALUES
(@concept_id, 'Uppercase Converter', 'Write a C++ program that reads a string and prints it with all lowercase letters converted to uppercase. Use toupper() from <cctype>.', 'Easy', 'competitive', 'practice', 1,
 'Loop through each character. If islower(c), print char(toupper(c)). Otherwise print c as-is.',
 'toupper() converts lowercase to uppercase. Non-letter characters are unchanged.'),
(@concept_id, 'Character Frequency', 'Write a C++ program that reads a string and a character, then prints how many times that character appears (case sensitive).', 'Easy', 'competitive', 'practice', 2,
 'Loop through the string. Increment count whenever s[i] matches the target character.',
 'Character frequency counts exact matches. Use a simple counter variable.'),
(@concept_id, 'Remove Spaces', 'Write a C++ program that reads a line of text and prints it with all spaces removed.', 'Easy', 'competitive', 'practice', 3,
 'Loop through the string. If current char is not space, print it. Skip spaces.',
 'Removing characters involves filtering: only output characters that meet the condition.'),
(@concept_id, 'Anagram Check', 'Write a C++ program that reads two strings and prints "Anagrams" if they contain the same characters (same frequency), or "Not Anagrams" otherwise. Case sensitive.', 'Medium', 'competitive', 'practice', 4,
 'Sort both strings using sort() from <algorithm>. If sorted strings are equal, they are anagrams.',
 'Anagrams have identical character counts. Sorting makes identical strings if they are anagrams.'),
(@concept_id, 'Longest Word', 'Write a C++ program that reads a line of text and prints the longest word. If multiple words have the same maximum length, print the first one.', 'Medium', 'competitive', 'practice', 5,
 'Use istringstream to split words. Track the longest word length and the word itself. Print the longest.',
 'Splitting text into words uses stringstream. Track maximum length as you process each word.');

-- Level 6 Competitive Test Cases
INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(61, '{"s": "hello"}', '"HELLO"', FALSE), (61, '{"s": "C++"}', '"C++"', FALSE), (61, '{"s": "Hello World"}', '"HELLO WORLD"', FALSE),
(61, '{"s": "abc123"}', '"ABC123"', TRUE), (61, '{"s": ""}', '""', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(62, '{"s": "hello", "ch": "l"}', '2', FALSE), (62, '{"s": "Mississippi", "ch": "s"}', '4', FALSE), (62, '{"s": "abc", "ch": "z"}', '0', FALSE),
(62, '{"s": "AAaa", "ch": "A"}', '2', TRUE), (62, '{"s": "programming", "ch": "m"}', '2', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(63, '{"s": "hello world"}', '"helloworld"', FALSE), (63, '{"s": "a b c"}', '"abc"', FALSE), (63, '{"s": "nospaces"}', '"nospaces"', FALSE),
(63, '{"s": "   leading and trailing   "}', '"leadingandtrailing"', TRUE), (63, '{"s": ""}', '""', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(64, '{"s1": "listen", "s2": "silent"}', '"Anagrams"', FALSE), (64, '{"s1": "hello", "s2": "world"}', '"Not Anagrams"', FALSE), (64, '{"s1": "abc", "s2": "cba"}', '"Anagrams"', FALSE),
(64, '{"s1": "aabb", "s2": "abab"}', '"Anagrams"', TRUE), (64, '{"s1": "abc", "s2": "ab"}', '"Not Anagrams"', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(65, '{"s": "The quick brown fox"}', '"quick"', FALSE), (65, '{"s": "hello"}', '"hello"', FALSE), (65, '{"s": "a bb ccc dddd"}', '"dddd"', FALSE),
(65, '{"s": "one two three four five"}', '"three"', TRUE), (65, '{"s": "cat dog bird"}', '"bird"', TRUE);

-- ============================================
-- LEVEL 7: C++ Algorithms (Competitive)
-- ============================================
SET @concept_id = (SELECT concept_id FROM concepts WHERE slug = 'cpp-algorithms' LIMIT 1);

INSERT INTO problems (concept_id, title, description, difficulty, problem_type, practice_type, order_num, hint, explanation) VALUES
(@concept_id, 'Selection Sort', 'Write a C++ program that reads N followed by N integers, sorts them using selection sort, and prints the sorted array.', 'Medium', 'competitive', 'practice', 1,
 'For each position i, find the minimum element from i to N-1 and swap it with arr[i].',
 'Selection sort repeatedly selects the smallest remaining element and places it at the correct position. O(N²).'),
(@concept_id, 'Linear Search Count', 'Write a C++ program that reads N, then N sorted integers, then a value X. Print the number of occurrences of X using binary search to find the first and last occurrence.', 'Hard', 'competitive', 'practice', 2,
 'Use two binary searches: one to find the first occurrence, one to find the last. Count = last - first + 1.',
 'Binary search can be modified to find boundaries. First occurrence: keep searching left even when found.'),
(@concept_id, 'Sieve of Eratosthenes', 'Write a C++ program that reads N and prints all prime numbers up to N (inclusive) separated by spaces.', 'Hard', 'competitive', 'practice', 3,
 'Create a bool array isPrime[N+1] initialized to true. Set 0 and 1 to false. For i from 2 to sqrt(N): if isPrime[i], mark multiples as false. Print all indices where isPrime is true.',
 'The Sieve of Eratosthenes is an efficient algorithm for finding all primes up to a limit. O(N log log N).'),
(@concept_id, 'LCM Calculation', 'Write a C++ program that reads two positive integers and prints their LCM (least common multiple). Hint: LCM(a,b) = (a * b) / GCD(a,b).', 'Medium', 'competitive', 'practice', 4,
 'Compute GCD using the Euclidean algorithm. Then LCM = (a / GCD) * b (dividing first avoids overflow).',
 'LCM is the smallest number divisible by both inputs. The GCD-LCM relationship provides an efficient formula.'),
(@concept_id, 'Count Primes in Range', 'Write a C++ program that reads L and R and prints the number of prime numbers between L and R (inclusive).', 'Hard', 'competitive', 'practice', 5,
 'Create a helper isPrime() function. Loop from L to R and count primes. For efficiency, precompute primes up to R using the Sieve.',
 'Counting primes in a range combines primality testing with iterative counting. Precomputation improves performance.');

-- Level 7 Competitive Test Cases
INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(66, '{"arr": [64, 25, 12, 22, 11]}', '"11 12 22 25 64"', FALSE), (66, '{"arr": [1, 2, 3, 4, 5]}', '"1 2 3 4 5"', FALSE), (66, '{"arr": [5]}', '"5"', FALSE),
(66, '{"arr": [9, 8, 7, 6, 5]}', '"5 6 7 8 9"', TRUE), (66, '{"arr": [-3, 0, 7, -1, 4]}', '"-3 -1 0 4 7"', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(67, '{"arr": [1, 2, 2, 2, 3, 4], "x": 2}', '3', FALSE), (67, '{"arr": [1, 3, 5, 7, 9], "x": 5}', '1', FALSE), (67, '{"arr": [1, 2, 3, 4, 5], "x": 10}', '0', FALSE),
(67, '{"arr": [1, 1, 1, 1, 1], "x": 1}', '5', TRUE), (67, '{"arr": [2, 4, 6, 6, 6, 8, 10], "x": 6}', '3', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(68, '{"n": 10}', '"2 3 5 7"', FALSE), (68, '{"n": 1}', '""', FALSE), (68, '{"n": 20}', '"2 3 5 7 11 13 17 19"', FALSE),
(68, '{"n": 30}', '"2 3 5 7 11 13 17 19 23 29"', TRUE), (68, '{"n": 2}', '"2"', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(69, '{"a": 4, "b": 6}', '12', FALSE), (69, '{"a": 7, "b": 13}', '91', FALSE), (69, '{"a": 1, "b": 1}', '1', FALSE),
(69, '{"a": 12, "b": 18}', '36', TRUE), (69, '{"a": 100, "b": 10}', '100', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(70, '{"l": 1, "r": 10}', '4', FALSE), (70, '{"l": 10, "r": 20}', '4', FALSE), (70, '{"l": 1, "r": 1}', '0', FALSE),
(70, '{"l": 20, "r": 50}', '7', TRUE), (70, '{"l": 90, "r": 100}', '1', TRUE);

-- ============================================
-- UPDATE COMPETITIVE PROBLEM COUNTS
-- ============================================
UPDATE concepts SET competitive_problem_count = 5 WHERE slug IN (
  'cpp-foundations', 'cpp-control-flow', 'cpp-loops-iteration',
  'cpp-functions', 'cpp-arrays-vectors', 'cpp-strings', 'cpp-algorithms'
);


-- ============================================
-- GUIDED EXERCISES - FILL IN THE BLANKS
-- ============================================
-- 10 guided problems across 5 levels
-- Each has a code template with ___ placeholders
-- ============================================

USE live_code;

-- ============================================
-- LEVEL 1: C++ Foundations (2 guided)
-- ============================================
SET @concept_id = (SELECT concept_id FROM concepts WHERE slug = 'cpp-foundations' LIMIT 1);

-- Guided #1: Hello C++ with blanks
INSERT INTO problems (concept_id, title, description, difficulty, problem_type, practice_type, order_num, hint, explanation, guided_template) VALUES
(@concept_id, 'Complete the Greeting', 
 'Fill in the blanks to create a program that prints "Hello, World!" to the console. Replace each ___ with the correct code.',
 'Easy', 'practice', 'guided', 1,
 'The first blank needs the output stream. The second blank is the text to print.',
 'cout is the standard output stream in C++. The << operator sends data to be displayed. Text must be enclosed in double quotes.',
 '___ <iostream>
using namespace std;

int main() {
    ___ << "Hello, ___!";
    return 0;
}');

-- Guided #2: Add Two Numbers with blanks
INSERT INTO problems (concept_id, title, description, difficulty, problem_type, practice_type, order_num, hint, explanation, guided_template) VALUES
(@concept_id, 'Complete the Adder',
 'Fill in the blanks to create a program that reads two integers and prints their sum. Replace each ___ with the correct code.',
 'Easy', 'practice', 'guided', 2,
 'Remember: cin reads input, cout prints output. Use >> for input, << for output.',
 'cin reads from standard input using the >> operator. The sum is calculated with the + operator and output with cout.',
 '#include <iostream>
using namespace std;

int main() {
    int a, b;
    ___ >> a >> b;
    cout << a ___ b;
    return 0;
}');

-- Test cases for Guided #1
INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(71, '{}', '"Hello, World!"', FALSE),
(71, '{}', '"Hello, World!"', FALSE),
(71, '{}', '"Hello, World!"', FALSE),
(71, '{}', '"Hello, World!"', TRUE),
(71, '{}', '"Hello, World!"', TRUE);

-- Test cases for Guided #2
INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(72, '{"a": 5, "b": 10}', '15', FALSE),
(72, '{"a": -3, "b": 7}', '4', FALSE),
(72, '{"a": 0, "b": 0}', '0', FALSE),
(72, '{"a": 100, "b": 200}', '300', TRUE),
(72, '{"a": -50, "b": -25}', '-75', TRUE);

-- ============================================
-- LEVEL 2: C++ Control Flow (2 guided)
-- ============================================
SET @concept_id = (SELECT concept_id FROM concepts WHERE slug = 'cpp-control-flow' LIMIT 1);

-- Guided #3: Maximum of Two with blanks
INSERT INTO problems (concept_id, title, description, difficulty, problem_type, practice_type, order_num, hint, explanation, guided_template) VALUES
(@concept_id, 'Complete the Max Finder',
 'Fill in the blanks to create a program that reads two integers and prints the larger one. Replace each ___ with the correct code.',
 'Easy', 'practice', 'guided', 1,
 'The if statement checks a condition. Use > to compare which number is larger.',
 'if statements allow your program to make decisions. The else block runs when the condition is false.',
 '#include <iostream>
using namespace std;

int main() {
    int a, b;
    cin >> a >> b;
    ___ (a > b) {
        cout << ___;
    } ___ {
        cout << b;
    }
    return 0;
}');

-- Guided #4: Even/Odd Checker with blanks
INSERT INTO problems (concept_id, title, description, difficulty, problem_type, practice_type, order_num, hint, explanation, guided_template) VALUES
(@concept_id, 'Complete the Even Checker',
 'Fill in the blanks to create a program that reads an integer and prints "Even" or "Odd". Replace each ___ with the correct code.',
 'Easy', 'practice', 'guided', 2,
 'Use % to check divisibility. A number is even if n % 2 equals 0.',
 'The modulo operator % returns the remainder after division. Even numbers have a remainder of 0 when divided by 2.',
 '#include <iostream>
using namespace std;

int main() {
    int n;
    cin >> n;
    if (n ___ 2 == 0) {
        cout << "___";
    } else {
        cout << "Odd";
    }
    return 0;
}');

-- Test cases for Guided #3
INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(73, '{"a": 5, "b": 10}', '10', FALSE),
(73, '{"a": 7, "b": 3}', '7', FALSE),
(73, '{"a": -1, "b": -5}', '-1', FALSE),
(73, '{"a": 42, "b": 42}', '42', TRUE),
(73, '{"a": 0, "b": -100}', '0', TRUE);

-- Test cases for Guided #4
INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(74, '{"n": 4}', '"Even"', FALSE),
(74, '{"n": 7}', '"Odd"', FALSE),
(74, '{"n": 0}', '"Even"', FALSE),
(74, '{"n": 100}', '"Even"', TRUE),
(74, '{"n": -3}', '"Odd"', TRUE);

-- ============================================
-- LEVEL 3: C++ Loops & Iteration (2 guided)
-- ============================================
SET @concept_id = (SELECT concept_id FROM concepts WHERE slug = 'cpp-loops-iteration' LIMIT 1);

-- Guided #5: Sum 1 to N with blanks
INSERT INTO problems (concept_id, title, description, difficulty, problem_type, practice_type, order_num, hint, explanation, guided_template) VALUES
(@concept_id, 'Complete the Sum Loop',
 'Fill in the blanks to create a program that reads N and prints the sum from 1 to N. Replace each ___ with the correct code.',
 'Easy', 'practice', 'guided', 1,
 'The for loop needs initialization, condition, and increment. Use sum += i to accumulate.',
 'A for loop repeats code a specific number of times. The accumulator pattern builds up a result across iterations.',
 '#include <iostream>
using namespace std;

int main() {
    int n, sum = 0;
    cin >> n;
    for (int i = ___; i <= ___; ___) {
        sum += ___;
    }
    cout << sum;
    return 0;
}');

-- Guided #6: Factorial with blanks
INSERT INTO problems (concept_id, title, description, difficulty, problem_type, practice_type, order_num, hint, explanation, guided_template) VALUES
(@concept_id, 'Complete the Factorial',
 'Fill in the blanks to create a program that reads N and prints N! (factorial). Replace each ___ with the correct code.',
 'Easy', 'practice', 'guided', 2,
 'Initialize result to 1. Multiply result by i in each iteration. 0! = 1.',
 'Factorial is the product of all positive integers up to N. Start with result = 1 and multiply by each number.',
 '#include <iostream>
using namespace std;

int main() {
    int n;
    ___ result = 1;
    cin >> n;
    for (int i = 1; i <= ___; i++) {
        result ___ i;
    }
    cout << result;
    return 0;
}');

-- Test cases for Guided #5
INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(75, '{"n": 5}', '15', FALSE),
(75, '{"n": 1}', '1', FALSE),
(75, '{"n": 10}', '55', FALSE),
(75, '{"n": 100}', '5050', TRUE),
(75, '{"n": 0}', '0', TRUE);

-- Test cases for Guided #6
INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(76, '{"n": 5}', '120', FALSE),
(76, '{"n": 0}', '1', FALSE),
(76, '{"n": 1}', '1', FALSE),
(76, '{"n": 10}', '3628800', TRUE),
(76, '{"n": 7}', '5040', TRUE);

-- ============================================
-- LEVEL 4: C++ Functions (2 guided)
-- ============================================
SET @concept_id = (SELECT concept_id FROM concepts WHERE slug = 'cpp-functions' LIMIT 1);

-- Guided #7: Add Function with blanks
INSERT INTO problems (concept_id, title, description, difficulty, problem_type, practice_type, order_num, hint, explanation, guided_template) VALUES
(@concept_id, 'Complete the Add Function',
 'Fill in the blanks to create a program with a function that adds two numbers. Replace each ___ with the correct code.',
 'Easy', 'practice', 'guided', 1,
 'Functions need a return type, name, parameters, and a return statement.',
 'Functions encapsulate reusable logic. They take parameters as input and return a value as output.',
 '#include <iostream>
using namespace std;

int ___(int a, int b) {
    ___ a + b;
}

int main() {
    int x, y;
    cin >> x >> y;
    cout << add(___, ___);
    return 0;
}');

-- Guided #8: Absolute Value Function with blanks
INSERT INTO problems (concept_id, title, description, difficulty, problem_type, practice_type, order_num, hint, explanation, guided_template) VALUES
(@concept_id, 'Complete the Absolute Function',
 'Fill in the blanks to create a program with a function that returns the absolute value. Replace each ___ with the correct code.',
 'Easy', 'practice', 'guided', 2,
 'If n is negative, return -n. Otherwise return n.',
 'Absolute value converts negative numbers to positive. The function signature needs a return type and parameter type.',
 '#include <iostream>
using namespace std;

int absolute(int ___) {
    if (n ___ 0) {
        return ___;
    }
    return n;
}

int main() {
    int num;
    cin >> num;
    cout << absolute(___);
    return 0;
}');

-- Test cases for Guided #7
INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(77, '{"x": 5, "y": 10}', '15', FALSE),
(77, '{"x": -3, "y": 7}', '4', FALSE),
(77, '{"x": 0, "y": 0}', '0', FALSE),
(77, '{"x": 100, "y": 200}', '300', TRUE),
(77, '{"x": -50, "y": -25}', '-75', TRUE);

-- Test cases for Guided #8
INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(78, '{"num": -5}', '5', FALSE),
(78, '{"num": 0}', '0', FALSE),
(78, '{"num": 42}', '42', FALSE),
(78, '{"num": -100}', '100', TRUE),
(78, '{"num": 999}', '999', TRUE);

-- ============================================
-- LEVEL 5: C++ Arrays & Vectors (2 guided)
-- ============================================
SET @concept_id = (SELECT concept_id FROM concepts WHERE slug = 'cpp-arrays-vectors' LIMIT 1);

-- Guided #9: Array Sum with blanks
INSERT INTO problems (concept_id, title, description, difficulty, problem_type, practice_type, order_num, hint, explanation, guided_template) VALUES
(@concept_id, 'Complete the Array Sum',
 'Fill in the blanks to create a program that reads N and N integers into a vector, then prints their sum. Replace each ___ with the correct code.',
 'Easy', 'practice', 'guided', 1,
 'Include <vector>. Create vector<int> arr(N). Loop with arr[i] to access elements.',
 'vector is a dynamic array. arr.size() returns the number of elements. Access elements with arr[index].',
 '#include <iostream>
#include <___>
using namespace std;

int main() {
    int N, sum = 0;
    cin >> N;
    vector<int> ___(N);
    for (int i = 0; i < ___; i++) {
        cin >> arr[___];
        sum += ___[i];
    }
    cout << sum;
    return 0;
}');

-- Guided #10: Find Maximum with blanks
INSERT INTO problems (concept_id, title, description, difficulty, problem_type, practice_type, order_num, hint, explanation, guided_template) VALUES
(@concept_id, 'Complete the Max Finder',
 'Fill in the blanks to create a program that reads N and N integers into a vector, then prints the maximum. Replace each ___ with the correct code.',
 'Easy', 'practice', 'guided', 2,
 'Initialize max_val with the first element. Loop through and update when you find a larger value.',
 'Finding a maximum requires comparing each element against the current maximum and updating when a larger value is found.',
 '#include <iostream>
#include <vector>
using namespace std;

int main() {
    int N;
    cin >> N;
    vector<int> arr(N);
    for (int i = 0; i < N; i++) {
        cin >> arr[i];
    }
    int max_val = arr[___];
    for (int i = 1; i < ___; i++) {
        if (arr[i] ___ max_val) {
            max_val = ___[i];
        }
    }
    cout << max_val;
    return 0;
}');

-- Test cases for Guided #9
INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(79, '{"arr": [1, 2, 3, 4, 5]}', '15', FALSE),
(79, '{"arr": [10, 20, 30]}', '60', FALSE),
(79, '{"arr": [-1, 1]}', '0', FALSE),
(79, '{"arr": [100, 200, 300, 400]}', '1000', TRUE),
(79, '{"arr": [7]}', '7', TRUE);

-- Test cases for Guided #10
INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(80, '{"arr": [1, 5, 3, 9, 2]}', '9', FALSE),
(80, '{"arr": [-5, -2, -9, -1]}', '-1', FALSE),
(80, '{"arr": [42]}', '42', FALSE),
(80, '{"arr": [100, 200, 150, 300, 250]}', '300', TRUE),
(80, '{"arr": [0, 0, 0, 0]}', '0', TRUE);


-- ============================================
-- LEVEL 6: C++ Strings - Competitive (5 problems)
-- ============================================
USE live_code;
SET @concept_id = (SELECT concept_id FROM concepts WHERE slug = 'cpp-strings' LIMIT 1);

INSERT INTO problems (concept_id, title, description, difficulty, problem_type, order_num, hint, explanation) VALUES
(@concept_id, 'Uppercase Converter', 'Write a C++ program that reads a string and prints it with all lowercase letters converted to uppercase using toupper().', 'Easy', 'competitive', 1,
 'Include <cctype>. Loop through each character. Use islower() and toupper().',
 'Character conversion functions from <cctype> handle case changes. Non-letter characters are unchanged.'),
(@concept_id, 'Character Frequency', 'Write a C++ program that reads a string and a character, then prints how many times that character appears. Case sensitive.', 'Easy', 'competitive', 2,
 'Loop through the string. Increment a counter each time s[i] matches the target character.',
 'Character counting uses a simple accumulator pattern with a conditional check.'),
(@concept_id, 'Remove Spaces', 'Write a C++ program that reads a line of text and prints it with all spaces removed.', 'Easy', 'competitive', 3,
 'Loop through each character. If it is not a space, print it. Use getline() to read the whole line.',
 'Filtering characters involves checking a condition and only outputting when it is met.'),
(@concept_id, 'Anagram Check', 'Write a C++ program that reads two strings and prints "Anagrams" if they contain the same characters in the same frequencies, or "Not Anagrams" otherwise.', 'Medium', 'competitive', 4,
 'Sort both strings using sort() from <algorithm>. If the sorted strings are equal, they are anagrams.',
 'Anagrams have identical sorted forms. Time complexity is O(N log N) for sorting.'),
(@concept_id, 'Longest Word', 'Write a C++ program that reads a line of text and prints the longest word. If multiple have the same max length, print the first one.', 'Medium', 'competitive', 5,
 'Use istringstream from <sstream> to split words. Track the longest word and its length.',
 'String streams make word tokenization easy. Track maximum as you process each token.');

-- Level 6 Test Cases
INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(81, '{"s": "hello"}', '"HELLO"', FALSE), (81, '{"s": "C++"}', '"C++"', FALSE), (81, '{"s": "Hello World"}', '"HELLO WORLD"', FALSE),
(81, '{"s": "abc123"}', '"ABC123"', TRUE), (81, '{"s": ""}', '""', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(82, '{"s": "hello", "ch": "l"}', '2', FALSE), (82, '{"s": "Mississippi", "ch": "s"}', '4', FALSE), (82, '{"s": "abc", "ch": "z"}', '0', FALSE),
(82, '{"s": "AAaa", "ch": "A"}', '2', TRUE), (82, '{"s": "programming", "ch": "m"}', '2', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(83, '{"s": "hello world"}', '"helloworld"', FALSE), (83, '{"s": "a b c"}', '"abc"', FALSE), (83, '{"s": "nospaces"}', '"nospaces"', FALSE),
(83, '{"s": "   leading and trailing   "}', '"leadingandtrailing"', TRUE), (83, '{"s": ""}', '""', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(84, '{"s1": "listen", "s2": "silent"}', '"Anagrams"', FALSE), (84, '{"s1": "hello", "s2": "world"}', '"Not Anagrams"', FALSE), (84, '{"s1": "abc", "s2": "cba"}', '"Anagrams"', FALSE),
(84, '{"s1": "aabb", "s2": "abab"}', '"Anagrams"', TRUE), (84, '{"s1": "abc", "s2": "ab"}', '"Not Anagrams"', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(85, '{"s": "The quick brown fox"}', '"quick"', FALSE), (85, '{"s": "hello"}', '"hello"', FALSE), (85, '{"s": "a bb ccc dddd"}', '"dddd"', FALSE),
(85, '{"s": "one two three four five"}', '"three"', TRUE), (85, '{"s": "cat dog bird"}', '"bird"', TRUE);

-- ============================================
-- LEVEL 7: C++ Algorithms - Competitive (5 problems)
-- ============================================
SET @concept_id = (SELECT concept_id FROM concepts WHERE slug = 'cpp-algorithms' LIMIT 1);

INSERT INTO problems (concept_id, title, description, difficulty, problem_type, order_num, hint, explanation) VALUES
(@concept_id, 'Selection Sort', 'Write a C++ program that reads N followed by N integers, sorts them using selection sort, and prints the sorted array separated by spaces.', 'Medium', 'competitive', 1,
 'For each position i from 0 to N-2, find the minimum element from i to N-1 and swap it with arr[i].',
 'Selection sort repeatedly selects the smallest remaining element and places it at the correct position. O(N²) time.'),
(@concept_id, 'Count Occurrences with Binary Search', 'Write a C++ program that reads a sorted array (N, then N sorted integers) and a value X. Print the count of occurrences of X using binary search.', 'Hard', 'competitive', 2,
 'Find the first occurrence with binary search (keep searching left). Find the last occurrence (keep searching right). Count = last - first + 1.',
 'Binary search can find boundaries by continuing to search even after finding a match.'),
(@concept_id, 'Sieve of Eratosthenes', 'Write a C++ program that reads N and prints all prime numbers up to N separated by spaces. Use the Sieve of Eratosthenes algorithm.', 'Hard', 'competitive', 3,
 'Create a boolean array of size N+1 initialized to true. Set indices 0 and 1 to false. For i from 2 to sqrt(N): if isPrime[i] is true, mark all multiples of i as false.',
 'The Sieve efficiently finds all primes up to N by eliminating multiples. O(N log log N) time.'),
(@concept_id, 'LCM of Two Numbers', 'Write a C++ program that reads two positive integers and prints their LCM (Least Common Multiple). Use the formula: LCM(a,b) = a / GCD(a,b) * b.', 'Medium', 'competitive', 4,
 'First compute GCD using the Euclidean algorithm. Then divide a by GCD and multiply by b to avoid overflow.',
 'LCM is the smallest number divisible by both inputs. The GCD-LCM relationship gives an efficient formula.'),
(@concept_id, 'Count Primes in Range', 'Write a C++ program that reads L and R and prints the count of prime numbers between L and R (inclusive).', 'Hard', 'competitive', 5,
 'Create a helper function isPrime(n) that checks divisibility up to sqrt(n). Loop from L to R counting primes.',
 'For large ranges, precompute primes using the Sieve up to R, then count in the range for efficiency.');

-- Level 7 Test Cases
INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(86, '{"arr": [64, 25, 12, 22, 11]}', '"11 12 22 25 64"', FALSE), (86, '{"arr": [1, 2, 3, 4, 5]}', '"1 2 3 4 5"', FALSE), (86, '{"arr": [5]}', '"5"', FALSE),
(86, '{"arr": [9, 8, 7, 6, 5]}', '"5 6 7 8 9"', TRUE), (86, '{"arr": [-3, 0, 7, -1, 4]}', '"-3 -1 0 4 7"', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(87, '{"arr": [1, 2, 2, 2, 3, 4], "x": 2}', '3', FALSE), (87, '{"arr": [1, 3, 5, 7, 9], "x": 5}', '1', FALSE), (87, '{"arr": [1, 2, 3, 4, 5], "x": 10}', '0', FALSE),
(87, '{"arr": [1, 1, 1, 1, 1], "x": 1}', '5', TRUE), (87, '{"arr": [2, 4, 6, 6, 6, 8, 10], "x": 6}', '3', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(88, '{"n": 10}', '"2 3 5 7"', FALSE), (88, '{"n": 1}', '""', FALSE), (88, '{"n": 20}', '"2 3 5 7 11 13 17 19"', FALSE),
(88, '{"n": 30}', '"2 3 5 7 11 13 17 19 23 29"', TRUE), (88, '{"n": 2}', '"2"', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(89, '{"a": 4, "b": 6}', '12', FALSE), (89, '{"a": 7, "b": 13}', '91', FALSE), (89, '{"a": 1, "b": 1}', '1', FALSE),
(89, '{"a": 12, "b": 18}', '36', TRUE), (89, '{"a": 100, "b": 10}', '100', TRUE);

INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(90, '{"l": 1, "r": 10}', '4', FALSE), (90, '{"l": 10, "r": 20}', '4', FALSE), (90, '{"l": 1, "r": 1}', '0', FALSE),
(90, '{"l": 20, "r": 50}', '7', TRUE), (90, '{"l": 90, "r": 100}', '1', TRUE);

-- Update competitive problem counts
UPDATE concepts SET competitive_problem_count = 5 WHERE slug IN ('cpp-strings', 'cpp-algorithms');