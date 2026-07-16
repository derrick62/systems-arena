import React from "react";
import "./VisibleTestCases.css";

const pickValue = (item, keys) => {
  for (const key of keys) {
    if (item?.[key] !== undefined && item?.[key] !== null) {
      return String(item[key]);
    }
  }
  return "";
};

const normalizeCases = (cases) => {
  if (!Array.isArray(cases)) return [];

  return cases
    .filter((item) => item && item.is_secret !== true && item.isSecret !== true)
    .map((item) => ({
      input: pickValue(item, ["input", "input_data", "stdin", "sampleInput"]),
      expected: pickValue(item, [
        "expectedOutput",
        "expected_output",
        "expected",
        "output",
        "sampleOutput",
      ]),
      label: item.label || item.name || item.title || null,
    }))
    .filter((item) => item.input || item.expected);
};

const getProblemCases = (problem) =>
  normalizeCases(
    problem?.visibleTestCases ||
      problem?.visible_test_cases ||
      problem?.testCases ||
      problem?.test_cases ||
      problem?.examples ||
      []
  );

const VisibleTestCases = ({ problem, cases, maxCases = 3 }) => {
  const visibleCases = normalizeCases(cases).length
    ? normalizeCases(cases)
    : getProblemCases(problem);

  if (!visibleCases.length) return null;

  return (
    <section className="visible-test-cases" aria-label="Visible test cases">
      <div className="visible-test-cases-header">
        <div>
          <span className="visible-test-cases-kicker">Visible Checks</span>
          <h3>Test cases</h3>
        </div>
        <span>{Math.min(visibleCases.length, maxCases)} shown</span>
      </div>
      <div className="visible-test-cases-list">
        {visibleCases.slice(0, maxCases).map((testCase, index) => (
          <details key={`${testCase.input}-${index}`} open={index === 0}>
            <summary>{testCase.label || `Case ${index + 1}`}</summary>
            <div className="visible-test-case-grid">
              <div>
                <strong>Input</strong>
                <pre>{testCase.input || "(empty)"}</pre>
              </div>
              <div>
                <strong>Expected output</strong>
                <pre>{testCase.expected || "(empty)"}</pre>
              </div>
            </div>
          </details>
        ))}
      </div>
    </section>
  );
};

export default VisibleTestCases;
