-- ============================================
-- LIVE CODE ARENA - MULTI-LANGUAGE SEED DATA
-- ============================================
-- Problem format: function = student writes function, script = student writes complete program
-- Function signatures enable multi-language harness generation
-- ============================================

USE live_code;

-- ============================================
-- LEVELS
-- ============================================
INSERT INTO curriculum_levels (name, slug, order_num, description) VALUES
('Foundations', 'foundations', 1, 'The absolute basics every programmer needs to know.'),
('Control Flow', 'control-flow', 2, 'Making decisions and repeating actions.'),
('Data Structures', 'data-structures', 3, 'Organizing and storing data effectively.'),
('Functions & Modularity', 'functions-modularity', 4, 'Writing reusable, organized, and professional code.'),
('Algorithms', 'algorithms', 5, 'Solving problems efficiently.'),
('Advanced Data Structures', 'advanced-data-structures', 6, 'Beyond the basics. Stacks, queues, linked lists, trees, and graphs.'),
('Problem-Solving Patterns', 'problem-solving-patterns', 7, 'The mental toolkit for technical interviews.');

-- ============================================
-- LEVEL 1: FOUNDATIONS - Topic 1.1: Variables & Assignment
-- ============================================
INSERT INTO concepts (level_id, name, slug, order_num, description, learning_objectives, practice_problem_count, competitive_problem_count) VALUES
(1, 'Variables & Assignment', 'variables-assignment', 1, 'Declaring variables, assigning values, and using basic data types.', 'Understand how to declare variables, assign values, and use basic data types.', 8, 5);

-- ============================================
-- PRACTICE PROBLEMS (problem_format = 'script')
-- ============================================

-- Guided #1 (SCRIPT MODE)
INSERT INTO problems (concept_id, title, function_signature, description, difficulty, problem_type, problem_format, practice_type, order_num, hint, explanation) VALUES
(1, 'Store Your Name', NULL, 'Store your name in a variable and print a greeting.\n\nCreate a variable `name` with your name as a string. Then print "Hello, " followed by the name.', 'Easy', 'practice', 'script', 'guided', 1, 'Strings go in quotes. Use = to assign. Use print() to display.', 'Variables store data using =. Strings must be wrapped in quotes. print() displays output.');

-- Guided #2 (SCRIPT MODE)
INSERT INTO problems (concept_id, title, function_signature, description, difficulty, problem_type, problem_format, practice_type, order_num, hint, explanation) VALUES
(1, 'Store Two Numbers', NULL, 'Store two numbers in variables and print them.\n\nCreate variables `x = 10` and `y = 20`. Print both on separate lines.', 'Easy', 'practice', 'script', 'guided', 2, 'Numbers don''t need quotes. Use print() for each variable.', 'Numbers are assigned directly. Each print() outputs on a new line.');

-- Independent #3 (FUNCTION MODE)
INSERT INTO problems (concept_id, title, function_signature, description, difficulty, problem_type, problem_format, practice_type, order_num, hint, explanation) VALUES
(1, 'Create a Profile', 'createProfile(username, age, score)', 'Write a function that returns a formatted profile string.\n\nThe function should take three parameters and return strings in the format:\n"Username: {username}", "Age: {age}", "Score: {score}"', 'Easy', 'practice', 'function', 'practice', 3, 'Use f-strings: f"Username: {username}"', 'f-strings embed variables directly in strings using curly braces.');

-- ============================================
-- COMPETITIVE PROBLEMS (problem_format = 'function')
-- ============================================

INSERT INTO problems (concept_id, title, function_signature, description, difficulty, problem_type, problem_format, order_num) VALUES
(1, 'Rectangle Area', 'rectangleArea(width, height)', 'Write a function that takes width and height of a rectangle and returns its area (width * height).', 'Easy', 'competitive', 'function', 1),
(1, 'Personal Greeting', 'personalGreeting(name, age)', 'Write a function that takes a name and age and returns a greeting string: "Hello {name}, you are {age} years old!"', 'Easy', 'competitive', 'function', 2),
(1, 'Calculate Total', 'calculateTotal(price, quantity)', 'Write a function that takes a price per item and quantity, and returns the total cost as a float.', 'Easy', 'competitive', 'function', 3);

-- ============================================
-- TEST CASES (C++ function mode with positional JSON arrays)
-- ============================================

-- Practice Problem 1 (Script mode - no input needed)
INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(1, '{}', '"Hello, Alice!"', FALSE);

-- Practice Problem 2 (Script mode)
INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(2, '{}', '10\n20', FALSE);

-- Practice Problem 3 (Function mode with positional args)
INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(3, '["coder123", 25, 95.5]', '"Username: coder123\\nAge: 25\\nScore: 95.5"', FALSE),
(3, '["alice99", 30, 87.0]', '"Username: alice99\\nAge: 30\\nScore: 87.0"', FALSE),
(3, '["testuser", 20, 100.0]', '"Username: testuser\\nAge: 20\\nScore: 100.0"', TRUE);

-- Competitive Problem 1 (Function mode)
INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(4, '[5, 10]', '50', FALSE),
(4, '[3, 7]', '21', FALSE),
(4, '[0, 10]', '0', FALSE),
(4, '[100, 200]', '20000', TRUE);

-- Competitive Problem 2
INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(5, '["Alice", 25]', '"Hello Alice, you are 25 years old!"', FALSE),
(5, '["Bob", 30]', '"Hello Bob, you are 30 years old!"', FALSE);

-- Competitive Problem 3
INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(6, '[10.5, 3]', '31.5', FALSE),
(6, '[5.0, 0]', '0.0', FALSE);

-- ============================================
-- TOPIC 1.3: Arithmetic Operations
-- ============================================
INSERT INTO concepts (level_id, name, slug, order_num, description, learning_objectives, practice_problem_count, competitive_problem_count) VALUES
(1, 'Arithmetic Operations', 'arithmetic-operations', 3, 'Addition, subtraction, multiplication, division, modulo, exponentiation, and order of operations.', 'Perform calculations using all arithmetic operators. Understand operator precedence.', 8, 5);

-- PRACTICE: Guided #1 (FUNCTION MODE)
INSERT INTO problems (concept_id, title, function_signature, description, difficulty, problem_type, problem_format, practice_type, order_num, hint, explanation) VALUES
(3, 'Add Two Numbers', 'addNumbers(a, b)', 'Write a function that takes two integers and returns their sum.', 'Easy', 'practice', 'function', 'guided', 1, 'Use the + operator: return a + b.', 'The + operator performs addition. Python uses standard arithmetic operators.');

-- PRACTICE: Guided #2 (FUNCTION MODE)
INSERT INTO problems (concept_id, title, function_signature, description, difficulty, problem_type, problem_format, practice_type, order_num, hint, explanation) VALUES
(3, 'All Four Operations', 'allOperations(a, b)', 'Write a function that takes two numbers and returns a list with four values:\n[a + b, a - b, a * b, a / b]\n\nThe division result should be a float.', 'Easy', 'practice', 'function', 'guided', 2, 'Return a list: [a + b, a - b, a * b, a / b].', 'Python supports all basic arithmetic. / always returns a float.');

-- PRACTICE: Independent #3 (FUNCTION MODE)
INSERT INTO problems (concept_id, title, function_signature, description, difficulty, problem_type, problem_format, practice_type, order_num, hint, explanation) VALUES
(3, 'Integer Division', 'divideWithRemainder(a, b)', 'Write a function that takes two integers and returns a list with two values:\n[a // b, a % b]\n\nThe first is integer division, the second is the remainder.', 'Easy', 'practice', 'function', 'practice', 3, 'Use // for integer division and % for remainder.', '// gives the quotient without remainder. % returns just the remainder.');

-- PRACTICE: Independent #4 (FUNCTION MODE)
INSERT INTO problems (concept_id, title, function_signature, description, difficulty, problem_type, problem_format, practice_type, order_num, hint, explanation) VALUES
(3, 'Power Calculation', 'calculatePower(base, exponent)', 'Write a function that takes a base and exponent and returns base raised to the exponent power. Use the ** operator.', 'Easy', 'practice', 'function', 'practice', 4, 'Use base ** exponent. Any number to power 0 is 1.', 'The ** operator raises a number to a power (exponentiation).');

-- PRACTICE: Independent #5 (FUNCTION MODE)
INSERT INTO problems (concept_id, title, function_signature, description, difficulty, problem_type, problem_format, practice_type, order_num, hint, explanation) VALUES
(3, 'Order of Operations', 'calculateExpression(a, b, c)', 'Write a function that takes three numbers and returns the result of:\n(a + b) * c\n\nThis tests that multiplication happens after addition when parentheses are used.', 'Easy', 'practice', 'function', 'practice', 5, 'Use parentheses: (a + b) * c.', 'Parentheses override default precedence. Addition happens before multiplication.');

-- PRACTICE: Independent #6 (FUNCTION MODE)
INSERT INTO problems (concept_id, title, function_signature, description, difficulty, problem_type, problem_format, practice_type, order_num, hint, explanation) VALUES
(3, 'Calculate Average', 'calculateAverage(a, b, c, d)', 'Write a function that takes four numbers and returns their average (mean).\n\nThe average is (a + b + c + d) / 4.', 'Easy', 'practice', 'function', 'practice', 6, 'Add all numbers, then divide by 4. Use parentheses: (a + b + c + d) / 4.', 'The average is sum divided by count. Parentheses ensure addition happens first.');

-- PRACTICE: Independent #7 (FUNCTION MODE)
INSERT INTO problems (concept_id, title, function_signature, description, difficulty, problem_type, problem_format, practice_type, order_num, hint, explanation) VALUES
(3, 'Celsius to Fahrenheit', 'celsiusToFahrenheit(celsius)', 'Write a function that converts Celsius to Fahrenheit.\n\nFormula: F = (C × 9/5) + 32\n\nRound the result to 2 decimal places.', 'Medium', 'practice', 'function', 'practice', 7, 'Use formula: (celsius * 9/5) + 32. Use round(result, 2).', 'Temperature conversion uses a linear formula. round() limits decimal places.');

-- PRACTICE: Independent #8 (FUNCTION MODE)
INSERT INTO problems (concept_id, title, function_signature, description, difficulty, problem_type, problem_format, practice_type, order_num, hint, explanation) VALUES
(3, 'Split a Bill', 'splitBill(total, tipPercent, people)', 'Write a function that calculates how much each person pays when splitting a bill.\n\n1. Calculate tip: total * tipPercent / 100\n2. Add tip to total\n3. Divide by number of people\n4. Return result rounded to 2 decimal places', 'Medium', 'practice', 'function', 'practice', 8, 'Break into steps. Use round() for the final result.', 'Real-world math involves multiple steps. Breaking problems down makes them manageable.');

-- COMPETITIVE (FUNCTION MODE)
INSERT INTO problems (concept_id, title, function_signature, description, difficulty, problem_type, problem_format, order_num) VALUES
(3, 'Circle Properties', 'circleProperties(radius)', 'Write a function that takes a radius and returns a list [area, circumference]. Use 3.14159 for π. Area = π * r². Circumference = 2 * π * r. Round both to 2 decimal places.', 'Medium', 'competitive', 'function', 1),
(3, 'Compound Interest', 'compoundInterest(principal, rate, years)', 'Write a function that calculates compound interest. Formula: A = P * (1 + r)^years. Return the result rounded to 2 decimal places.', 'Medium', 'competitive', 'function', 2),
(3, 'Convert Seconds', 'convertSeconds(totalSeconds)', 'Write a function that converts seconds into [hours, minutes, seconds]. Example: convertSeconds(3661) returns [1, 1, 1].', 'Medium', 'competitive', 'function', 3),
(3, 'Paint Needed', 'paintNeeded(width, height, length, coats)', 'Write a function that calculates gallons of paint needed. Each gallon covers 350 sq ft. Calculate total wall area for 4 walls, multiply by coats, divide by 350. Round UP to nearest whole number.', 'Hard', 'competitive', 'function', 4),
(3, 'BMI Calculator', 'calculateBMI(weightKg, heightM)', 'Write a function that calculates BMI = weight / height². Return a list [bmi (rounded to 1 decimal), category]. Categories: "Underweight" (< 18.5), "Normal" (18.5-24.9), "Overweight" (25-29.9), "Obese" (≥ 30).', 'Hard', 'competitive', 'function', 5);

-- TEST CASES: Arithmetic Operations
INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(17, '[2, 3]', '5', FALSE),
(17, '[-1, 5]', '4', FALSE),
(17, '[100, 200]', '300', TRUE),
(18, '[20, 4]', '[24, 16, 80, 5.0]', FALSE),
(18, '[10, 2]', '[12, 8, 20, 5.0]', FALSE),
(19, '[17, 5]', '[3, 2]', FALSE),
(19, '[10, 3]', '[3, 1]', FALSE),
(19, '[100, 7]', '[14, 2]', TRUE),
(20, '[2, 3]', '8', FALSE),
(20, '[5, 0]', '1', FALSE),
(20, '[10, 4]', '10000', TRUE),
(21, '[2, 3, 4]', '20', FALSE),
(21, '[10, 5, 2]', '30', FALSE),
(22, '[10, 20, 30, 40]', '25.0', FALSE),
(22, '[1, 2, 3, 4]', '2.5', FALSE),
(23, '[25]', '77.0', FALSE),
(23, '[0]', '32.0', FALSE),
(23, '[100]', '212.0', TRUE),
(24, '[120, 15, 4]', '34.5', FALSE),
(24, '[85, 20, 2]', '51.0', FALSE),
(24, '[200, 10, 8]', '27.5', TRUE);

-- Competitive test cases
INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES
(25, '[5]', '[78.54, 31.42]', FALSE),
(25, '[1]', '[3.14, 6.28]', FALSE),
(26, '[1000, 0.05, 2]', '1102.5', FALSE),
(26, '[500, 0.1, 1]', '550.0', FALSE),
(27, '[3661]', '[1, 1, 1]', FALSE),
(27, '[7200]', '[2, 0, 0]', FALSE),
(28, '[10, 8, 12, 2]', '3', FALSE),
(28, '[8, 9, 10, 1]', '1', FALSE),
(29, '[70, 1.75]', '[22.9, "Normal"]', FALSE),
(29, '[100, 1.80]', '[30.9, "Obese"]', FALSE),
(29, '[50, 1.60]', '[19.5, "Normal"]', TRUE);
