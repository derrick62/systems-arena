/**
 * harnesses/index.js
 * ------------------
 * Harness loader for the current C++ execution path.
 *
 * Each harness takes: userCode, testCase, functionName (for function mode)
 * Returns: complete executable source code for Piston.
 */

const harnesses = {
    cpp: {
        script: require('./cpp/script'),
        function: require('./cpp/function'),
    },
};

const defaults = harnesses.cpp;

/**
 * Get the appropriate harness for a language and problem format.
 *
 * @param {string} language - 'cpp' or 'c++'
 * @param {string} format - 'script' or 'function'
 * @returns {Object} Harness with a build() method
 */
const getHarness = (language, format) => {
    const lang = (language || 'cpp').toLowerCase();
    const mode = format || 'function';
    const langHarnesses = harnesses[lang === 'c++' ? 'cpp' : lang] || defaults;
    return langHarnesses[mode] || langHarnesses.function;
};

module.exports = { getHarness };
