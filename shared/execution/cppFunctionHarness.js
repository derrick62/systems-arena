const CPP_FUNCTION_PREFIX = `#include <cstdlib>
#include <iostream>
#include <vector>
#include <string>
#include <sstream>
#include <iomanip>

using namespace std;

`;

const CPP_PRINT_HELPERS = `
string formatDouble(double value) {
    ostringstream oss;
    oss << setprecision(15) << value;
    string s = oss.str();
    if (s.find('.') == string::npos && s.find('e') == string::npos) {
        s += ".0";
    }
    if (s.find('.') != string::npos) {
        while (s.size() > 1 && s.back() == '0') {
            s.pop_back();
        }
        if (s.back() == '.') {
            s += '0';
        }
    }
    return s;
}

void printJson(const string &value) {
    cout << value;
}

void printJson(bool value) {
    cout << (value ? "true" : "false");
}

void printJson(double value) {
    cout << formatDouble(value);
}

template<typename T>
void printJson(const vector<T> &vec) {
    cout << "[";
    for (size_t i = 0; i < vec.size(); ++i) {
        printJson(vec[i]);
        if (i + 1 < vec.size()) {
            cout << ", ";
        }
    }
    cout << "]";
}

template<typename T>
void printJson(const T &value) {
    cout << value;
}

template<typename T>
void printResult(const T &value) {
    printJson(value);
}

void printResult(const string &value) {
    cout << value;
}
`;

const parseCppParameterSpecs = (signature) => {
  if (!signature || typeof signature !== "string") return [];

  const match = signature.match(/\(([^)]*)\)/);
  if (!match || !match[1]) return [];

  return match[1]
    .split(",")
    .map((param) => param.trim())
    .filter(Boolean)
    .map((param) => {
      const parts = param.split(/\s+/).filter(Boolean);
      const name = parts.pop();
      const type = parts.length > 0 ? parts.join(" ") : null;
      return { name, type };
    });
};

const getFunctionName = (signature, fallback = "solution") => {
  if (!signature || typeof signature !== "string") return fallback;
  const match = signature.match(/([A-Za-z_][A-Za-z0-9_]*)\s*\(/);
  return match ? match[1] : fallback;
};

const formatCppValue = (value, type) => {
  if (value === null || value === undefined) return "0";
  const normalizedType = type ? type.toLowerCase() : null;

  if (normalizedType && /vector\s*<\s*([^>]+)\s*>/.test(normalizedType)) {
    const innerType = normalizedType.match(/vector\s*<\s*([^>]+)\s*>/)[1];
    if (Array.isArray(value)) {
      return `vector<${innerType}>{${value
        .map((item) => formatCppValue(item, innerType))
        .join(", ")}}`;
    }
    return `vector<${innerType}>{}`;
  }

  if (normalizedType && normalizedType.includes("string")) {
    return JSON.stringify(String(value));
  }

  if (normalizedType && normalizedType.includes("char")) {
    const castValue = String(value || "\0");
    const charValue = castValue.length === 1 ? castValue : castValue[0];
    return `'${charValue.replace(/'/g, "\\'")}'`;
  }

  if (normalizedType && (normalizedType.includes("bool") || normalizedType === "boolean")) {
    return value ? "true" : "false";
  }

  if (normalizedType && (normalizedType.includes("double") || normalizedType.includes("float"))) {
    return Number(value).toString();
  }

  if (
    normalizedType &&
    (normalizedType.includes("int") ||
      normalizedType.includes("long") ||
      normalizedType.includes("short"))
  ) {
    return Number(value).toString();
  }

  if (Array.isArray(value)) {
    return `{${value.map((item) => formatCppValue(item)).join(", ")}}`;
  }

  if (typeof value === "string") return JSON.stringify(value);
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "number") return Number.isFinite(value) ? value.toString() : "0";

  return "0";
};

const buildArgs = (inputData, functionSignature) => {
  const parsed = typeof inputData === "string" ? JSON.parse(inputData) : inputData;
  const params = parseCppParameterSpecs(functionSignature);

  if (Array.isArray(parsed)) {
    return parsed.map((value, index) => formatCppValue(value, params[index]?.type));
  }

  if (parsed && typeof parsed === "object") {
    if (params.length > 0) {
      return params.map(({ name, type }) => formatCppValue(parsed[name], type));
    }
    return Object.values(parsed).map((value) => formatCppValue(value));
  }

  if (params.length === 1) {
    return [formatCppValue(parsed, params[0].type)];
  }

  return parsed !== undefined ? [formatCppValue(parsed)] : [];
};

const buildSingleCaseFunctionSource = ({
  userCode,
  testCase,
  functionName,
  functionSignature,
}) => {
  const args = buildArgs(testCase.input_data, functionSignature);
  const invocation = `auto result = ${functionName}(${args.join(", ")});`;

  return `${CPP_FUNCTION_PREFIX}${userCode}
${CPP_PRINT_HELPERS}

int main() {
    ${invocation}
    printResult(result);
    return 0;
}`;
};

const buildMultiCaseFunctionSource = ({ userCode, functionSignature, testCases }) => {
  const functionName = getFunctionName(functionSignature);
  const cases = testCases
    .map((testCase, index) => {
      const args = buildArgs(testCase.input_data, functionSignature);
      return `        case ${index}: {
            auto result = ${functionName}(${args.join(", ")});
            printResult(result);
            return 0;
        }`;
    })
    .join("\n");

  return `${CPP_FUNCTION_PREFIX}${userCode}
${CPP_PRINT_HELPERS}

int main(int argc, char** argv) {
    int caseIndex = argc > 1 ? atoi(argv[1]) : 0;
    switch (caseIndex) {
${cases}
        default:
            cerr << "Unknown test case index.";
            return 2;
    }
}`;
};

module.exports = {
  CPP_FUNCTION_PREFIX,
  CPP_PRINT_HELPERS,
  parseCppParameterSpecs,
  getFunctionName,
  formatCppValue,
  buildArgs,
  buildSingleCaseFunctionSource,
  buildMultiCaseFunctionSource,
};
