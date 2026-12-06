function increment(map, key) {
  map.set(key, (map.get(key) || 0) + 1);
}

function sortedObject(map) {
  return Object.fromEntries(
    [...map.entries()].sort(([a], [b]) => a.localeCompare(b, 'en'))
  );
}

function createAccumulator() {
  return { levels: new Map(), sources: new Map(), errorCounts: new Map() };
}

function createStats() {
  return {
    totalLines: 0,
    validLines: 0,
    invalidLines: 0,
    filteredEvents: 0,
    levels: {},
    sources: {},
    topErrors: [],
    _accumulator: createAccumulator()
  };
}

function addEvent(stats, event, accumulator = stats._accumulator) {
  increment(accumulator.levels, event.level);
  increment(accumulator.sources, event.source);
  if (event.level === 'ERROR') increment(accumulator.errorCounts, event.eventCode);
  stats.filteredEvents += 1;
}

function finishStats(stats, errorCounts = stats._accumulator?.errorCounts, topN = 10) {
  const counts = errorCounts instanceof Map
    ? [...errorCounts.entries()]
    : Object.entries(errorCounts || {});
  stats.topErrors = counts
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'en'))
    .slice(0, topN)
    .map(([eventCode, count]) => ({ eventCode, count }));

  if (stats._accumulator) {
    stats.levels = sortedObject(stats._accumulator.levels);
    stats.sources = sortedObject(stats._accumulator.sources);
    delete stats._accumulator;
  }
  return stats;
}

module.exports = { createStats, createAccumulator, addEvent, finishStats };
