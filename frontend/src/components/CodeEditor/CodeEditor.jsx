/* istanbul ignore file */
/**
 * CodeEditor.jsx
 * --------------
 * Shared Monaco editor wrapper that loads Monaco locally and on demand.
 */

import React, { useEffect, useState } from "react";
import Editor, { loader } from "@monaco-editor/react";
import { appEnv } from "../../config/env";
import "./CodeEditor.css";
import { useTheme } from "../../context/ThemeContext";

let monacoConfigPromise = null;

const configureLocalMonaco = () => {
  if (!monacoConfigPromise) {
    const publicUrl = appEnv.publicUrl.replace(/\/$/, "");
    loader.config({ paths: { vs: `${publicUrl}/monaco/vs` } });
    monacoConfigPromise = loader.init();
  }
  return monacoConfigPromise;
};

const CodeEditor = ({ loading, ...props }) => {
  const { resolvedTheme } = useTheme();
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const loadingNode = loading || <div className="editor-loading">Loading editor...</div>;

  useEffect(() => {
    let mounted = true;
    configureLocalMonaco()
      .then(() => {
        if (mounted) setReady(true);
      })
      .catch((error) => {
        console.error("Failed to load local Monaco editor", error);
        if (mounted) setLoadError(true);
      });

    return () => {
      mounted = false;
    };
  }, []);

  if (loadError) {
    return (
      <div className="editor-loading editor-loading-error">
        Code editor failed to load. Refresh the page to try again.
      </div>
    );
  }

  if (!ready) {
    return loadingNode;
  }

  return <Editor loading={loadingNode} theme={resolvedTheme === "dark" ? "vs-dark" : "vs"} {...props} />;
};

export default CodeEditor;
