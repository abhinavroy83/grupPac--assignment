const MIN_ROTATION_DURATION_MINUTES = 1;
const MAX_ROTATION_DURATION_MINUTES = 1440; // 24 hours max per slot
const DEFAULT_ROTATION_DURATION_MINUTES = 5;

/**
 * Build a human-readable rotation summary for a list of schedule items.
 * Useful for debugging and admin views.
 *
 * @param {Array} scheduledItems - Array of { content, schedule } objects
 * @returns {Array}
 */
const buildRotationSummary = (scheduledItems) => {
  if (!scheduledItems || scheduledItems.length === 0) return [];

  return scheduledItems
    .sort((a, b) => a.schedule.rotationOrder - b.schedule.rotationOrder)
    .map((item, idx) => ({
      position: idx + 1,
      contentId: item.content.id,
      title: item.content.title,
      subject: item.content.subject,
      durationMinutes: item.schedule.duration,
      startTime: item.content.startTime,
      endTime: item.content.endTime,
    }));
};

/**
 * Validate duration is within acceptable bounds.
 * @param {number} duration
 * @returns {boolean}
 */
const isValidDuration = (duration) => {
  const d = parseInt(duration);
  return !isNaN(d) && d >= MIN_ROTATION_DURATION_MINUTES && d <= MAX_ROTATION_DURATION_MINUTES;
};

module.exports = {
  MIN_ROTATION_DURATION_MINUTES,
  MAX_ROTATION_DURATION_MINUTES,
  DEFAULT_ROTATION_DURATION_MINUTES,
  buildRotationSummary,
  isValidDuration,
};
