/**
 * Scheduling / Rotation Logic
 *
 * Given a list of approved, time-window-active content items for a subject,
 * determines WHICH content is currently "on air" based on rotation duration.
 *
 * Algorithm:
 * 1. Filter content that is within its start_time / end_time window
 * 2. Sort by rotation_order
 * 3. Calculate the total cycle length (sum of all durations in minutes)
 * 4. Find how many minutes have elapsed since the earliest start_time
 * 5. Use modulo to find position in current cycle
 * 6. Walk through items to find which item owns that position
 */

/**
 * Get currently active content from a list of scheduled content items
 * @param {Array} scheduledItems - Array of { content, schedule } objects
 * @returns {Object|null} - The currently active content or null
 */
const getActiveContent = (scheduledItems) => {
  if (!scheduledItems || scheduledItems.length === 0) return null;

  const now = new Date();

  // Filter items that are within active time window
  const activeItems = scheduledItems.filter((item) => {
    const { content } = item;

    // Must have both start and end time to be schedulable
    if (!content.startTime || !content.endTime) return false;

    const start = new Date(content.startTime);
    const end = new Date(content.endTime);

    return now >= start && now <= end;
  });

  if (activeItems.length === 0) return null;

  // Sort by rotation order
  activeItems.sort((a, b) => a.schedule.rotationOrder - b.schedule.rotationOrder);

  // Calculate total cycle duration in milliseconds
  const totalCycleMs = activeItems.reduce((sum, item) => {
    return sum + item.schedule.duration * 60 * 1000;
  }, 0);

  if (totalCycleMs === 0) return null;

  // Use the earliest start_time among active items as the epoch
  const earliestStart = activeItems.reduce((earliest, item) => {
    const start = new Date(item.content.startTime);
    return start < earliest ? start : earliest;
  }, new Date(activeItems[0].content.startTime));

  // How many ms have elapsed since epoch
  const elapsedMs = now.getTime() - earliestStart.getTime();

  // Position within the current cycle
  const positionInCycle = elapsedMs % totalCycleMs;

  // Walk through items to find who owns this position
  let cursor = 0;
  for (const item of activeItems) {
    const itemDurationMs = item.schedule.duration * 60 * 1000;
    if (positionInCycle < cursor + itemDurationMs) {
      return item.content;
    }
    cursor += itemDurationMs;
  }

  // Fallback: return first item
  return activeItems[0].content;
};

/**
 * Get time remaining (in seconds) for the current active content slot
 * @param {Array} scheduledItems
 * @returns {number} seconds remaining
 */
const getTimeRemainingForActive = (scheduledItems) => {
  if (!scheduledItems || scheduledItems.length === 0) return 0;

  const now = new Date();

  const activeItems = scheduledItems.filter((item) => {
    const { content } = item;
    if (!content.startTime || !content.endTime) return false;
    const start = new Date(content.startTime);
    const end = new Date(content.endTime);
    return now >= start && now <= end;
  });

  if (activeItems.length === 0) return 0;

  activeItems.sort((a, b) => a.schedule.rotationOrder - b.schedule.rotationOrder);

  const totalCycleMs = activeItems.reduce((sum, item) => {
    return sum + item.schedule.duration * 60 * 1000;
  }, 0);

  if (totalCycleMs === 0) return 0;

  const earliestStart = activeItems.reduce((earliest, item) => {
    const start = new Date(item.content.startTime);
    return start < earliest ? start : earliest;
  }, new Date(activeItems[0].content.startTime));

  const elapsedMs = now.getTime() - earliestStart.getTime();
  const positionInCycle = elapsedMs % totalCycleMs;

  let cursor = 0;
  for (const item of activeItems) {
    const itemDurationMs = item.schedule.duration * 60 * 1000;
    if (positionInCycle < cursor + itemDurationMs) {
      return Math.round((cursor + itemDurationMs - positionInCycle) / 1000);
    }
    cursor += itemDurationMs;
  }

  return 0;
};

module.exports = { getActiveContent, getTimeRemainingForActive };
