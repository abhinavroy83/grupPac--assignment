const analyticsService = require('../services/analytics.service');
const { sendSuccess, sendError } = require('../utils/response');

/**
 * GET /api/analytics
 * Principal: system-wide analytics
 * Teacher: their own analytics
 */
const getAnalytics = async (req, res) => {
  try {
    const { days } = req.query;
    const teacherId = req.user.role === 'TEACHER' ? req.user.id : req.query.teacherId;

    const data = await analyticsService.getSubjectAnalytics({ teacherId, days });
    return sendSuccess(res, data, 'Analytics fetched successfully.');
  } catch (err) {
    return sendError(res, err.message || 'Failed to fetch analytics.', err.statusCode || 500, err);
  }
};

/**
 * GET /api/analytics/summary
 * Content count summary by status
 */
const getSummary = async (req, res) => {
  try {
    const teacherId = req.user.role === 'TEACHER' ? req.user.id : req.query.teacherId;
    const data = await analyticsService.getContentSummary(teacherId);
    return sendSuccess(res, data, 'Summary fetched successfully.');
  } catch (err) {
    return sendError(res, err.message || 'Failed to fetch summary.', err.statusCode || 500, err);
  }
};

module.exports = { getAnalytics, getSummary };
