function increment(map, key) {
  map[key] = (map[key] || 0) + 1;
}

function createStats() {
  return {
    totalLines: 0,
    validLines: 0,
    invalidLines: 0,
    filteredEvents: 0,
    levels: {},
    sources: {},
    topErrors: []
  };
}

function addEvent(stats, event) {
  stats.filteredEvents += 1;
  increment(stats.levels, event.level);
  increment(stats.sources, event.source);
}

function finishStats(stats, errorCounts, topN) {
  stats.topErrors = Object.entries(errorCounts)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'en'))
    .slice(0, topN)
    .map(([eventCode, count]) => ({ eventCode, count }));
  stats.levels = sortObject(stats.levels);
  stats.sources = sortObject(stats.sources);
  return stats;
}

function sortObject(object) {
  return Object.fromEntries(Object.entries(object).sort(([a], [b]) => a.localeCompare(b, 'en')));
}

module.exports = { createStats, addEvent, finishStats };
