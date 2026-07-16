-- ============================================
-- LIVE CODE ARENA - SEED DATA (30 PROBLEMS)
-- ============================================
-- Run this after creating the database schema.
-- Test cases use JSON format with named parameters.
-- Each concept has 10 problems (6 Easy, 2 Medium, 2 Hard).
-- ============================================

USE live_code;

-- ============================================
-- CLEAR EXISTING DATA (if re-running)
-- ============================================
DELETE FROM test_cases WHERE problem_id IN (SELECT problem_id FROM problems);
DELETE FROM problems;
DELETE FROM concepts;

-- Reset auto-increment
ALTER TABLE concepts AUTO_INCREMENT = 1;
ALTER TABLE problems AUTO_INCREMENT = 1;
ALTER TABLE test_cases AUTO_INCREMENT = 1;

-- ============================================
-- CONCEPTS (3 topics)
-- ============================================
INSERT INTO concepts (name, description) VALUES
('Variables and Data Types', 'Basic variable declarations, data types, arithmetic operations, and string formatting'),
('Conditionals', 'If-else statements, comparisons, and basic decision logic'),
('Loops', 'For loops, while loops, and basic iteration patterns');

-- ============================================
-- PROBLEMS (10 per concept = 30 total)
-- ============================================

-- ============================================
-- Concept 1: Variables and Data Types (10 problems)
-- ============================================
INSERT INTO problems (concept_id, title, description, difficulty) VALUES
(1, 'Add Two Numbers', 
 'Write a function add_numbers(a, b) that takes two integers and returns their sum.',
 'Easy'),

(1, 'Multiply Three Numbers', 
 'Write a function multiply_three(a, b, c) that takes three integers and returns their product.',
 'Easy'),

(1, 'Calculate Average', 
 'Write a function calculate_average(a, b, c, d) that takes four numbers and returns their average as a float.',
 'Easy'),

(1, 'Greet Person', 
 'Write a function greet(name) that takes a string name and returns "Hello, {name}!". For example, greet("Alice") should return "Hello, Alice!".',
 'Easy'),

(1, 'Convert Minutes to Seconds', 
 'Write a function minutes_to_seconds(minutes) that takes an integer representing minutes and returns the equivalent number of seconds.',
 'Easy'),

(1, 'Convert Temperature', 
 'Write a function celsius_to_fahrenheit(c) that converts Celsius to Fahrenheit using the formula F = (C * 9/5) + 32. Return the result rounded to 2 decimal places.',
 'Easy'),

(1, 'String Length Without Len', 
 'Write a function string_length(s) that takes a string and returns the number of characters in it without using the built-in len() function. Use a loop to count.',
 'Medium'),

(1, 'Swap Two Values', 
 'Write a function swap_values(a, b) that takes two values and returns them as a list with their order swapped. For example, swap_values(3, 7) returns [7, 3].',
 'Medium'),

(1, 'Calculate BMI', 
 'Write a function calculate_bmi(weight, height) that takes weight in kg and height in meters, and returns the BMI rounded to 1 decimal place. BMI = weight / (height * height). Also return the category: "Underweight" if BMI < 18.5, "Normal" if 18.5-24.9, "Overweight" if 25-29.9, "Obese" if >= 30. Return a tuple (bmi_value, category).',
 'Hard'),

(1, 'Convert Seconds to Time String', 
 'Write a function seconds_to_time(seconds) that converts a number of seconds into a formatted string "Xh Ym Zs". For example, seconds_to_time(3661) returns "1h 1m 1s". Handle edge cases like 0 seconds.',
 'Hard');

-- ============================================
-- Concept 2: Conditionals (10 problems)
-- ============================================
INSERT INTO problems (concept_id, title, description, difficulty) VALUES
(2, 'Check Even or Odd', 
 'Write a function is_even(n) that takes an integer n and returns True if n is even, False if n is odd.',
 'Easy'),

(2, 'Find the Larger Number', 
 'Write a function max_of_two(a, b) that takes two numbers and returns the larger one.',
 'Easy'),

(2, 'Temperature Status', 
 'Write a function temperature_status(temp) that returns "Hot" if temp > 30, "Warm" if temp is between 20 and 30 (inclusive), and "Cold" if temp < 20.',
 'Easy'),

(2, 'Grade Calculator', 
 'Write a function calculate_grade(score) that takes an integer score (0-100) and returns "A" if score >= 90, "B" if score >= 80, "C" if score >= 70, "D" if score >= 60, and "F" if score < 60.',
 'Easy'),

(2, 'Number Sign', 
 'Write a function number_sign(n) that takes a number and returns "positive" if n > 0, "negative" if n < 0, and "zero" if n == 0.',
 'Easy'),

(2, 'Valid Age for Voting', 
 'Write a function can_vote(age) that returns True if age is 18 or older, and False otherwise.',
 'Easy'),

(2, 'Is Leap Year', 
 'Write a function is_leap_year(year) that returns True if the year is a leap year, False otherwise. A year is a leap year if divisible by 4, but not by 100 unless also divisible by 400.',
 'Medium'),

(2, 'Calculate Discount', 
 'Write a function calculate_discount(amount) that returns the final price after discount: no discount for amounts under 100, 10% off for 100-499, 20% off for 500-999, and 30% off for 1000+. Return the discounted price rounded to 2 decimals.',
 'Medium'),

(2, 'Triangle Type', 
 'Write a function triangle_type(a, b, c) that takes three side lengths and returns "equilateral" if all sides equal, "isosceles" if exactly two sides equal, "scalene" if no sides equal, and "invalid" if the sides cannot form a triangle (sum of any two sides must be greater than the third).',
 'Hard'),

(2, 'Rock Paper Scissors', 
 'Write a function rps_result(p1, p2) that takes two strings ("rock", "paper", or "scissors") and returns "Player 1 wins", "Player 2 wins", or "Draw" based on standard Rock Paper Scissors rules.',
 'Hard');

-- ============================================
-- Concept 3: Loops (10 problems)
-- ============================================
INSERT INTO problems (concept_id, title, description, difficulty) VALUES
(3, 'Sum From 1 to N', 
 'Write a function sum_to_n(n) that takes a positive integer n and returns the sum of all numbers from 1 to n.',
 'Easy'),

(3, 'Count Vowels', 
 'Write a function count_vowels(s) that takes a string s and returns the number of vowels (a, e, i, o, u) in it. The function should be case insensitive.',
 'Easy'),

(3, 'Repeat String', 
 'Write a function repeat_string(s, n) that takes a string s and an integer n and returns the string repeated n times.',
 'Easy'),

(3, 'Count Down', 
 'Write a function countdown(n) that takes a positive integer n and returns a list of numbers from n down to 1. For example, countdown(5) should return [5, 4, 3, 2, 1].',
 'Easy'),

(3, 'Multiplication Table', 
 'Write a function multiplication_table(n) that takes a positive integer n and returns a list containing the first 10 multiples of n (i.e., n*1, n*2, ..., n*10).',
 'Easy'),

(3, 'Factorial', 
 'Write a function factorial(n) that takes a non-negative integer n and returns n! (n factorial). factorial(0) should return 1.',
 'Easy'),

(3, 'Sum of Digits', 
 'Write a function sum_of_digits(n) that takes a positive integer and returns the sum of its digits. For example, sum_of_digits(123) returns 6.',
 'Medium'),

(3, 'Find All Divisors', 
 'Write a function find_divisors(n) that takes a positive integer and returns a sorted list of all its divisors (numbers that divide n evenly). For example, find_divisors(12) returns [1, 2, 3, 4, 6, 12].',
 'Medium'),

(3, 'Is Prime Number', 
 'Write a function is_prime(n) that takes an integer greater than 1 and returns True if n is a prime number (only divisible by 1 and itself), False otherwise.',
 'Hard'),

(3, 'Fibonacci Sequence', 
 'Write a function fibonacci(n) that takes a positive integer n and returns a list of the first n Fibonacci numbers. The sequence starts with 0, 1. For example, fibonacci(5) returns [0, 1, 1, 2, 3].',
 'Hard');

-- ============================================
-- TEST CASES (JSON format with named parameters)
-- ============================================

-- ============================================
-- Concept 1: Variables and Data Types
-- ============================================

-- Problem 1: Add Two Numbers
INSERT INTO test_cases (problem_id, input_data, expected_output) VALUES
(1, '{"a": 2, "b": 3}', '5'),
(1, '{"a": -1, "b": 5}', '4'),
(1, '{"a": 0, "b": 0}', '0');

-- Problem 2: Multiply Three Numbers
INSERT INTO test_cases (problem_id, input_data, expected_output) VALUES
(2, '{"a": 2, "b": 3, "c": 4}', '24'),
(2, '{"a": 1, "b": 1, "c": 1}', '1'),
(2, '{"a": 5, "b": 0, "c": 10}', '0');

-- Problem 3: Calculate Average
INSERT INTO test_cases (problem_id, input_data, expected_output) VALUES
(3, '{"a": 10, "b": 20, "c": 30, "d": 40}', '25.0'),
(3, '{"a": 1, "b": 2, "c": 3, "d": 4}', '2.5'),
(3, '{"a": 0, "b": 0, "c": 0, "d": 0}', '0.0');

-- Problem 4: Greet Person
INSERT INTO test_cases (problem_id, input_data, expected_output) VALUES
(4, '{"name": "Alice"}', '"Hello, Alice!"'),
(4, '{"name": "Bob"}', '"Hello, Bob!"'),
(4, '{"name": "World"}', '"Hello, World!"');

-- Problem 5: Convert Minutes to Seconds
INSERT INTO test_cases (problem_id, input_data, expected_output) VALUES
(5, '{"minutes": 1}', '60'),
(5, '{"minutes": 5}', '300'),
(5, '{"minutes": 0}', '0');

-- Problem 6: Convert Temperature
INSERT INTO test_cases (problem_id, input_data, expected_output) VALUES
(6, '{"c": 0}', '32.0'),
(6, '{"c": 100}', '212.0'),
(6, '{"c": -40}', '-40.0');

-- Problem 7: String Length Without Len
INSERT INTO test_cases (problem_id, input_data, expected_output) VALUES
(7, '{"s": "hello"}', '5'),
(7, '{"s": ""}', '0'),
(7, '{"s": "programming"}', '11');

-- Problem 8: Swap Two Values
INSERT INTO test_cases (problem_id, input_data, expected_output) VALUES
(8, '{"a": 3, "b": 7}', '[7, 3]'),
(8, '{"a": "hello", "b": "world"}', '["world", "hello"]'),
(8, '{"a": true, "b": false}', '[false, true]');

-- Problem 9: Calculate BMI
INSERT INTO test_cases (problem_id, input_data, expected_output) VALUES
(9, '{"weight": 70, "height": 1.75}', '[22.9, "Normal"]'),
(9, '{"weight": 50, "height": 1.60}', '[19.5, "Normal"]'),
(9, '{"weight": 100, "height": 1.80}', '[30.9, "Obese"]');

-- Problem 10: Convert Seconds to Time String
INSERT INTO test_cases (problem_id, input_data, expected_output) VALUES
(10, '{"seconds": 3661}', '"1h 1m 1s"'),
(10, '{"seconds": 60}', '"0h 1m 0s"'),
(10, '{"seconds": 0}', '"0h 0m 0s"');

-- ============================================
-- Concept 2: Conditionals
-- ============================================

-- Problem 11: Check Even or Odd
INSERT INTO test_cases (problem_id, input_data, expected_output) VALUES
(11, '{"n": 4}', 'true'),
(11, '{"n": 7}', 'false'),
(11, '{"n": 0}', 'true');

-- Problem 12: Find the Larger Number
INSERT INTO test_cases (problem_id, input_data, expected_output) VALUES
(12, '{"a": 5, "b": 10}', '10'),
(12, '{"a": 7, "b": 3}', '7'),
(12, '{"a": -1, "b": -5}', '-1');

-- Problem 13: Temperature Status
INSERT INTO test_cases (problem_id, input_data, expected_output) VALUES
(13, '{"temp": 35}', '"Hot"'),
(13, '{"temp": 25}', '"Warm"'),
(13, '{"temp": 10}', '"Cold"'),
(13, '{"temp": 20}', '"Warm"'),
(13, '{"temp": 30}', '"Warm"');

-- Problem 14: Grade Calculator
INSERT INTO test_cases (problem_id, input_data, expected_output) VALUES
(14, '{"score": 95}', '"A"'),
(14, '{"score": 85}', '"B"'),
(14, '{"score": 75}', '"C"'),
(14, '{"score": 65}', '"D"'),
(14, '{"score": 55}', '"F"');

-- Problem 15: Number Sign
INSERT INTO test_cases (problem_id, input_data, expected_output) VALUES
(15, '{"n": 42}', '"positive"'),
(15, '{"n": -7}', '"negative"'),
(15, '{"n": 0}', '"zero"');

-- Problem 16: Valid Age for Voting
INSERT INTO test_cases (problem_id, input_data, expected_output) VALUES
(16, '{"age": 20}', 'true'),
(16, '{"age": 17}', 'false'),
(16, '{"age": 18}', 'true');

-- Problem 17: Is Leap Year
INSERT INTO test_cases (problem_id, input_data, expected_output) VALUES
(17, '{"year": 2024}', 'true'),
(17, '{"year": 1900}', 'false'),
(17, '{"year": 2000}', 'true'),
(17, '{"year": 2023}', 'false');

-- Problem 18: Calculate Discount
INSERT INTO test_cases (problem_id, input_data, expected_output) VALUES
(18, '{"amount": 50}', '50.0'),
(18, '{"amount": 200}', '180.0'),
(18, '{"amount": 750}', '600.0'),
(18, '{"amount": 1200}', '840.0');

-- Problem 19: Triangle Type
INSERT INTO test_cases (problem_id, input_data, expected_output) VALUES
(19, '{"a": 5, "b": 5, "c": 5}', '"equilateral"'),
(19, '{"a": 5, "b": 5, "c": 8}', '"isosceles"'),
(19, '{"a": 3, "b": 4, "c": 5}', '"scalene"'),
(19, '{"a": 1, "b": 2, "c": 10}', '"invalid"');

-- Problem 20: Rock Paper Scissors
INSERT INTO test_cases (problem_id, input_data, expected_output) VALUES
(20, '{"p1": "rock", "p2": "scissors"}', '"Player 1 wins"'),
(20, '{"p1": "paper", "p2": "rock"}', '"Player 1 wins"'),
(20, '{"p1": "scissors", "p2": "paper"}', '"Player 1 wins"'),
(20, '{"p1": "rock", "p2": "rock"}', '"Draw"');

-- ============================================
-- Concept 3: Loops
-- ============================================

-- Problem 21: Sum From 1 to N
INSERT INTO test_cases (problem_id, input_data, expected_output) VALUES
(21, '{"n": 5}', '15'),
(21, '{"n": 1}', '1'),
(21, '{"n": 10}', '55');

-- Problem 22: Count Vowels
INSERT INTO test_cases (problem_id, input_data, expected_output) VALUES
(22, '{"s": "hello"}', '2'),
(22, '{"s": "Python"}', '1'),
(22, '{"s": "AEIOU"}', '5');

-- Problem 23: Repeat String
INSERT INTO test_cases (problem_id, input_data, expected_output) VALUES
(23, '{"s": "hi", "n": 3}', '"hihihi"'),
(23, '{"s": "a", "n": 5}', '"aaaaa"'),
(23, '{"s": "test", "n": 0}', '""');

-- Problem 24: Count Down
INSERT INTO test_cases (problem_id, input_data, expected_output) VALUES
(24, '{"n": 5}', '[5, 4, 3, 2, 1]'),
(24, '{"n": 3}', '[3, 2, 1]'),
(24, '{"n": 1}', '[1]');

-- Problem 25: Multiplication Table
INSERT INTO test_cases (problem_id, input_data, expected_output) VALUES
(25, '{"n": 2}', '[2, 4, 6, 8, 10, 12, 14, 16, 18, 20]'),
(25, '{"n": 3}', '[3, 6, 9, 12, 15, 18, 21, 24, 27, 30]'),
(25, '{"n": 7}', '[7, 14, 21, 28, 35, 42, 49, 56, 63, 70]');

-- Problem 26: Factorial
INSERT INTO test_cases (problem_id, input_data, expected_output) VALUES
(26, '{"n": 5}', '120'),
(26, '{"n": 1}', '1'),
(26, '{"n": 0}', '1');

-- Problem 27: Sum of Digits
INSERT INTO test_cases (problem_id, input_data, expected_output) VALUES
(27, '{"n": 123}', '6'),
(27, '{"n": 9999}', '36'),
(27, '{"n": 0}', '0');

-- Problem 28: Find All Divisors
INSERT INTO test_cases (problem_id, input_data, expected_output) VALUES
(28, '{"n": 12}', '[1, 2, 3, 4, 6, 12]'),
(28, '{"n": 7}', '[1, 7]'),
(28, '{"n": 1}', '[1]');

-- Problem 29: Is Prime Number
INSERT INTO test_cases (problem_id, input_data, expected_output) VALUES
(29, '{"n": 7}', 'true'),
(29, '{"n": 10}', 'false'),
(29, '{"n": 2}', 'true'),
(29, '{"n": 1}', 'false');

-- Problem 30: Fibonacci Sequence
INSERT INTO test_cases (problem_id, input_data, expected_output) VALUES
(30, '{"n": 5}', '[0, 1, 1, 2, 3]'),
(30, '{"n": 1}', '[0]'),
(30, '{"n": 8}', '[0, 1, 1, 2, 3, 5, 8, 13]');