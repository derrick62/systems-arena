import { useCallback, useEffect, useState } from "react";
import api from "../../../services/api";
import useDebouncedValue from "../../../hooks/useDebouncedValue";
import { getErrorMessage } from "../../../utils/errorHandling";
import { ADMIN_PROBLEMS_PAGE_SIZE } from "../utils/adminProblemsUtils";

const defaultMeta = {
  limit: ADMIN_PROBLEMS_PAGE_SIZE,
  offset: 0,
  count: 0,
  hasMore: false,
};

export const useAdminProblemsData = ({
  canManageContent,
  initialConcept = "all",
  initialHealth = "all",
}) => {
  const [problems, setProblems] = useState([]);
  const [concepts, setConcepts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState("");
  const [filterConcept, setFilterConcept] = useState(initialConcept);
  const [filterDifficulty, setFilterDifficulty] = useState("all");
  const [filterType, setFilterType] = useState("all");
  const [filterHealth, setFilterHealth] = useState(initialHealth);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedProblemIds, setSelectedProblemIds] = useState([]);
  const [page, setPage] = useState(0);
  const [meta, setMeta] = useState(defaultMeta);
  const debouncedSearchTerm = useDebouncedValue(searchTerm, 300);

  const fetchData = useCallback(async () => {
    setLoading(true);

    try {
      const params = new URLSearchParams({
        limit: String(ADMIN_PROBLEMS_PAGE_SIZE),
        offset: String(page * ADMIN_PROBLEMS_PAGE_SIZE),
      });

      if (filterConcept !== "all") params.set("concept", filterConcept);
      if (filterDifficulty !== "all") params.set("difficulty", filterDifficulty);
      if (filterType !== "all") params.set("problemType", filterType);
      if (filterHealth !== "all") params.set("health", filterHealth);
      if (debouncedSearchTerm.trim()) params.set("search", debouncedSearchTerm.trim());

      const [probRes, concRes] = await Promise.all([
        api.get(`/api/admin/problems?${params.toString()}`),
        api.getDeduped("/api/admin/concepts"),
      ]);
      const nextProblems = probRes.data.data || [];

      setProblems(nextProblems);
      setMeta(probRes.data.meta || {
        ...defaultMeta,
        offset: page * ADMIN_PROBLEMS_PAGE_SIZE,
      });
      setConcepts(concRes.data.data);
      setSelectedProblemIds((current) =>
        current.filter((id) =>
          nextProblems.some((problem) => problem.problem_id === id),
        ),
      );
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load problems."));
    } finally {
      setLoading(false);
      setHasLoaded(true);
    }
  }, [debouncedSearchTerm, filterConcept, filterDifficulty, filterHealth, filterType, page]);

  useEffect(() => {
    setPage(0);
  }, [debouncedSearchTerm, filterConcept, filterDifficulty, filterHealth, filterType]);

  useEffect(() => {
    if (canManageContent) fetchData();
  }, [canManageContent, fetchData]);

  const clearFilters = () => {
    setFilterConcept("all");
    setFilterDifficulty("all");
    setFilterType("all");
    setFilterHealth("all");
    setSearchTerm("");
  };

  return {
    concepts,
    debouncedSearchTerm,
    error,
    fetchData,
    filterConcept,
    filterDifficulty,
    filterHealth,
    filterType,
    hasLoaded,
    loading,
    meta,
    page,
    problems,
    searchTerm,
    selectedProblemIds,
    setError,
    setFilterConcept,
    setFilterDifficulty,
    setFilterHealth,
    setFilterType,
    setPage,
    setSearchTerm,
    setSelectedProblemIds,
    clearFilters,
  };
};
