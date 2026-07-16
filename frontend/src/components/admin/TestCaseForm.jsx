/**
 * TestCaseForm.jsx - Test Case Builder Component
 * ----------------------------------------------
 * Form-based test case creation with positional arguments.
 * Supports multi-language problems and secret test cases.
 * Admins enter values in order and expected output.
 * The form auto-generates the JSON array format for storage.
 */

import React, { useState, useEffect } from 'react';
import './TestCaseForm.css';

/**
 * TestCaseForm component.
 *
 * @param {Object} props
 * @param {Object} [props.initialData] - Existing test case data for editing
 * @param {string} [props.problemFormat] - "script" for raw stdin, "function" for arguments
 * @param {Function} props.onSave - Called with { input_data, expected_output, is_secret } on save
 * @param {Function} props.onCancel - Called when cancel is clicked
 */
const TestCaseForm = ({ initialData, problemFormat = 'script', onSave, onCancel }) => {
    const [args, setArgs] = useState([]);
    const [rawInput, setRawInput] = useState('');
    const [expectedOutput, setExpectedOutput] = useState('');
    const [isSecret, setIsSecret] = useState(false);
    const [error, setError] = useState('');
    const isFunctionProblem = problemFormat === 'function';
    const isEditing = Boolean(initialData?.test_case_id);

    // Populate form if editing existing test case
    useEffect(() => {
        if (initialData) {
            if (isFunctionProblem) {
                try {
                    const parsed = JSON.parse(initialData.input_data);

                    // Handle new positional format: [val1, val2, ...]
                    if (Array.isArray(parsed)) {
                        setArgs(parsed.map((val) => ({
                            value: typeof val === 'string' ? val : JSON.stringify(val)
                        })));
                    }
                    // Handle legacy named format: {"key": value, ...}
                    else if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
                        setArgs(Object.entries(parsed).map(([, val]) => ({
                            value: typeof val === 'string' ? val : JSON.stringify(val)
                        })));
                    }
                    // Handle plain JSON value
                    else {
                        setArgs([{ value: typeof parsed === 'string' ? parsed : JSON.stringify(parsed) }]);
                    }
                } catch (e) {
                    // If parsing fails, treat as one raw argument
                    setArgs([{ value: initialData.input_data || '' }]);
                }
            } else {
                setRawInput(initialData.input_data || '');
                setArgs([{ value: '' }]);
            }

            setExpectedOutput(initialData.expected_output || '');
            setIsSecret(Boolean(initialData.is_secret));
        } else {
            setArgs([{ value: '' }]);
            setRawInput('');
            setExpectedOutput('');
            setIsSecret(false);
        }
    }, [initialData, isFunctionProblem]);

    /**
     * Add a new argument row.
     */
    const addArg = () => {
        setArgs([...args, { value: '' }]);
    };

    /**
     * Remove an argument row.
     */
    const removeArg = (index) => {
        if (args.length <= 1) return;
        setArgs(args.filter((_, i) => i !== index));
    };

    /**
     * Update an argument value.
     */
    const updateArg = (index, value) => {
        const updated = [...args];
        updated[index] = { value };
        setArgs(updated);
        setError('');
    };

    /**
     * Build the input_data JSON array string from argument values.
     * Each value is parsed as JSON if possible, otherwise treated as a string.
     */
    const buildInputData = () => {
        if (!isFunctionProblem) return rawInput;

        const values = args.map((arg) => {
            const trimmed = arg.value.trim();
            if (trimmed === '') return '""';
            // Try JSON parse for arrays, objects, numbers, booleans
            try {
                return JSON.stringify(JSON.parse(trimmed));
            } catch (e) {
                // Not valid JSON, treat as string
                return JSON.stringify(trimmed);
            }
        });
        return `[${values.join(', ')}]`;
    };

    /**
     * Handle form submission.
     */
    const handleSubmit = (e) => {
        e.preventDefault();
        setError('');

        // Validate expected output
        if (!expectedOutput.trim()) {
            setError('Expected output is required.');
            return;
        }

        const inputData = buildInputData();

        onSave({
            input_data: inputData,
            expected_output: expectedOutput.trim(),
            is_secret: isSecret,
        });
    };

    const previewInput = buildInputData();

    return (
        <div className="test-case-form-overlay" onClick={onCancel}>
            <div className="test-case-form" onClick={(e) => e.stopPropagation()}>
                <div className="tc-form-header">
                    <h3>{isEditing ? 'Edit Test Case' : 'Add Test Case'}</h3>
                    <button className="tc-close-btn" onClick={onCancel}>x</button>
                </div>

                <form onSubmit={handleSubmit}>
                    {/* Error display */}
                    {error && <div className="tc-error">{error}</div>}

                    {isFunctionProblem ? (
                        <div className="tc-section">
                            <label className="tc-label">
                                Arguments (in order)
                                <span className="tc-label-hint"> - Enter values in the order the function receives them</span>
                            </label>
                            <div className="tc-params-list">
                                {args.map((arg, index) => (
                                    <div key={index} className="tc-param-row">
                                        <span className="tc-param-number">Arg {index + 1}</span>
                                        <input
                                            type="text"
                                            placeholder='e.g., 42 or "hello" or [1,2,3] or true'
                                            value={arg.value}
                                            onChange={(e) => updateArg(index, e.target.value)}
                                            className="tc-param-value"
                                            autoFocus={index === args.length - 1 && arg.value === ''}
                                        />
                                        {args.length > 1 && (
                                            <button
                                                type="button"
                                                className="tc-remove-btn"
                                                onClick={() => removeArg(index)}
                                                title="Remove argument"
                                            >
                                                x
                                            </button>
                                        )}
                                    </div>
                                ))}
                            </div>
                            <button type="button" className="tc-add-btn" onClick={addArg}>
                                + Add Argument
                            </button>
                        </div>
                    ) : (
                        <div className="tc-section">
                            <label className="tc-label">
                                Input (stdin)
                                <span className="tc-label-hint"> - Enter exactly what the program reads</span>
                            </label>
                            <textarea
                                placeholder={'e.g., 5 3\\nor:\\n5\\n1 2 3 4 5'}
                                value={rawInput}
                                onChange={(e) => {
                                    setRawInput(e.target.value);
                                    setError('');
                                }}
                                className="tc-raw-input"
                                rows={5}
                                autoFocus
                            />
                        </div>
                    )}

                    {/* Expected Output */}
                    <div className="tc-section">
                        <label className="tc-label">Expected Output</label>
                        <textarea
                            placeholder={isFunctionProblem ? 'e.g., 5 or "Hello" or [0,1] or true' : 'e.g., 8 or one line of expected stdout'}
                            value={expectedOutput}
                            onChange={(e) => setExpectedOutput(e.target.value)}
                            className="tc-raw-input"
                            rows={3}
                        />
                    </div>

                    {/* Secret Test Case Toggle */}
                    <div className="tc-section">
                        <label className="tc-checkbox-label">
                            <input
                                type="checkbox"
                                checked={isSecret}
                                onChange={(e) => setIsSecret(e.target.checked)}
                            />
                            <span>Secret test case</span>
                        </label>
                        <p className="tc-secret-hint">
                            Secret test cases are evaluated but never shown to students. 
                            They prevent hardcoding answers to visible test cases.
                        </p>
                    </div>

                    {/* Live Preview */}
                    <div className="tc-section">
                        <label className="tc-label">Live Preview</label>
                        <pre className="tc-preview">
{`Input:    ${previewInput}
Expected: ${expectedOutput.trim() || '(empty)'}
Secret:   ${isSecret ? 'Yes' : 'No'}`}
                        </pre>
                    </div>

                    {/* Form Actions */}
                    <div className="tc-form-actions">
                        <button type="submit" className="btn btn-primary">
                            {isEditing ? 'Update Test Case' : 'Save Test Case'}
                        </button>
                        <button type="button" className="btn btn-secondary" onClick={onCancel}>
                            Cancel
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default TestCaseForm;
