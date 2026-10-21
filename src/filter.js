function matchesFilters(event, filters) {
  if (filters.from !== null && event.time < filters.from) return false;
  if (filters.to !== null && event.time >= filters.to) return false;
  if (filters.level && event.level !== filters.level) return false;
  if (filters.source && event.source !== filters.source) return false;
  return true;
}

module.exports = { matchesFilters };
