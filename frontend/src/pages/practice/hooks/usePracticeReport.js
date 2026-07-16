import { useCallback, useEffect, useState } from "react";
import { getErrorMessage } from "../../../utils/errorHandling";

const usePracticeReport = ({ api, problem }) => {
  const [reportOpen, setReportOpen] = useState(false);
  const [reportCategory, setReportCategory] = useState("problem_statement");
  const [reportMessage, setReportMessage] = useState("");
  const [reportNotice, setReportNotice] = useState("");
  const [reportSubmitting, setReportSubmitting] = useState(false);

  useEffect(() => {
    setReportOpen(false);
    setReportCategory("problem_statement");
    setReportMessage("");
    setReportNotice("");
  }, [problem?.problem_id]);

  const closeReport = useCallback(() => {
    setReportOpen(false);
  }, []);

  const toggleReport = useCallback(() => {
    setReportOpen((open) => !open);
  }, []);

  const submitReport = useCallback(
    async (event) => {
      event.preventDefault();

      if (!problem?.problem_id) {
        setReportNotice("Problem is still loading.");
        return;
      }

      if (reportMessage.trim().length < 5) {
        setReportNotice("Add a short note so the team knows what to review.");
        return;
      }

      setReportSubmitting(true);
      setReportNotice("");

      try {
        const response = await api.post("/api/practice/report", {
          problemId: problem.problem_id,
          category: reportCategory,
          context: "practice",
          message: reportMessage,
        });
        setReportMessage("");
        setReportOpen(false);
        setReportNotice(
          response.data?.message || "Thanks. The issue has been sent for review.",
        );
      } catch (err) {
        setReportNotice(getErrorMessage(err, "Failed to send report."));
      } finally {
        setReportSubmitting(false);
      }
    },
    [api, problem, reportCategory, reportMessage],
  );

  return {
    closeReport,
    reportCategory,
    reportMessage,
    reportNotice,
    reportOpen,
    reportSubmitting,
    setReportCategory,
    setReportMessage,
    submitReport,
    toggleReport,
  };
};

export default usePracticeReport;
