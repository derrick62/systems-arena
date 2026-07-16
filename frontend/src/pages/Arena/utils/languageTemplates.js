export const LANGUAGE_TEMPLATES = {
  cpp: {
    prefix: `#include <iostream>
#include <vector>
#include <string>
using namespace std;
`,
    suffix: `int main() {
    // Write your code here
    return 0;
}`,
  },
  java: {
    prefix: `import java.util.*;

public class Solution {
`,
    suffix: `    public static void main(String[] args) {
        // Write your code here
    }
}`,
  },
};

export const getStarterCode = (lang) => {
  const template = LANGUAGE_TEMPLATES[lang];
  return template ? `${template.prefix}\n${template.suffix}` : "";
};

export const isStarterCode = (value, lang) => {
  const starter = getStarterCode(lang).replace(/\s+/g, "").trim();
  const current = String(value || "").replace(/\s+/g, "").trim();
  return Boolean(starter) && current === starter;
};
