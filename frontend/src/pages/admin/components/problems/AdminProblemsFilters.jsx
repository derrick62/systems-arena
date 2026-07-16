import React from "react";
import { Search, XCircle } from "lucide-react";

const AdminProblemsFilters = ({
  activeFilterCount,
  concepts,
  filterConcept,
  filterDifficulty,
  filterHealth,
  filterType,
  reviewFilters,
  searchTerm,
  onClearFilters,
  onFilterConcept,
  onFilterDifficulty,
  onFilterHealth,
  onFilterType,
  onSearch,
}) => (
  <>
    <div className="review-filter-strip">
      {reviewFilters.map((filter) => (
        <button
          key={filter.value}
          className={`review-filter-chip ${filterHealth === filter.value ? "active" : ""}`}
          onClick={() => onFilterHealth(filter.value)}
        >
          <span>{filter.label}</span>
          <strong>{filter.count}</strong>
        </button>
      ))}
    </div>

    <div className="filters-row problem-filters-row">
      <label className="admin-search-wrap problem-search-wrap">
        <Search size={15} />
        <input
          type="search"
          value={searchTerm}
          onChange={(event) => onSearch(event.target.value)}
          className="filter-search"
          placeholder="Search title, concept, or tag"
        />
      </label>

      <div className="problem-filter-scroll-track" aria-label="Problem filters">
        <select
          value={filterConcept}
          onChange={(event) => onFilterConcept(event.target.value)}
          className="filter-select"
        >
          <option value="all">All Concepts</option>
          {concepts.map((concept) => (
            <option key={concept.concept_id} value={concept.concept_id}>
              {concept.name}
            </option>
          ))}
        </select>
        <select
          value={filterDifficulty}
          onChange={(event) => onFilterDifficulty(event.target.value)}
          className="filter-select"
        >
          <option value="all">All Difficulties</option>
          <option value="Easy">Easy</option>
          <option value="Medium">Medium</option>
          <option value="Hard">Hard</option>
        </select>
        <select
          value={filterType}
          onChange={(event) => onFilterType(event.target.value)}
          className="filter-select"
        >
          <option value="all">All Types</option>
          <option value="competitive">Competitive</option>
          <option value="practice">Practice</option>
        </select>
        <select
          value={filterHealth}
          onChange={(event) => onFilterHealth(event.target.value)}
          className="filter-select"
        >
          <option value="all">All Health</option>
          <option value="judge-blockers">Judge blockers</option>
          <option value="missing-tests">No visible tests</option>
          <option value="missing-secret">No secret tests</option>
          <option value="missing-tags">No tags</option>
          <option value="missing-hint">No hint</option>
          <option value="missing-explanation">No explanation</option>
        </select>
        {activeFilterCount > 0 && (
          <button className="btn btn-secondary" onClick={onClearFilters}>
            <XCircle size={15} />
            Clear Filters
          </button>
        )}
      </div>
    </div>
  </>
);

export default AdminProblemsFilters;
