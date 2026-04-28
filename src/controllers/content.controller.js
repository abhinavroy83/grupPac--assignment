const contentService = require('../services/content.service');
const { sendSuccess, sendError, sendPaginated } = require('../utils/response');

/**
 * POST /api/content/upload
 * Teacher uploads content
 */
const uploadContent = async (req, res) => {
  try {
    const { title, description, subject, startTime, endTime, duration } = req.body;
    const content = await contentService.uploadContent(
      { title, description, subject, startTime, endTime, duration },
      req.file,
      req.user.id
    );
    return sendSuccess(res, content, 'Content uploaded successfully. Awaiting principal approval.', 201);
  } catch (err) {
    return sendError(res, err.message || 'Upload failed.', err.statusCode || 500, err);
  }
};

/**
 * GET /api/content/my
 * Teacher views their own content
 */
const getMyContent = async (req, res) => {
  try {
    const { page, limit, status, subject } = req.query;
    const { content, total } = await contentService.getTeacherContent(req.user.id, {
      page,
      limit,
      status,
      subject,
    });
    return sendPaginated(res, content, total, page || 1, limit || 10, 'Content fetched successfully.');
  } catch (err) {
    return sendError(res, err.message || 'Failed to fetch content.', err.statusCode || 500, err);
  }
};

/**
 * PATCH /api/content/:id/schedule
 * Teacher updates schedule for their content
 */
const updateSchedule = async (req, res) => {
  try {
    const updated = await contentService.updateContentSchedule(
      req.params.id,
      req.user.id,
      req.body
    );
    return sendSuccess(res, updated, 'Schedule updated successfully.');
  } catch (err) {
    return sendError(res, err.message || 'Failed to update schedule.', err.statusCode || 500, err);
  }
};

/**
 * DELETE /api/content/:id
 * Teacher deletes their pending content
 */
const deleteContent = async (req, res) => {
  try {
    const result = await contentService.deleteContent(req.params.id, req.user.id);
    return sendSuccess(res, result, 'Content deleted successfully.');
  } catch (err) {
    return sendError(res, err.message || 'Failed to delete content.', err.statusCode || 500, err);
  }
};

/**
 * GET /api/content/all
 * Principal views all content with filters
 */
const getAllContent = async (req, res) => {
  try {
    const { page, limit, status, subject, teacherId } = req.query;
    const { content, total } = await contentService.getAllContent({
      page,
      limit,
      status,
      subject,
      teacherId,
    });
    return sendPaginated(res, content, total, page || 1, limit || 10, 'All content fetched.');
  } catch (err) {
    return sendError(res, err.message || 'Failed to fetch content.', err.statusCode || 500, err);
  }
};

/**
 * PATCH /api/content/:id/review
 * Principal approves or rejects content
 */
const reviewContent = async (req, res) => {
  try {
    const updated = await contentService.reviewContent(req.params.id, req.user.id, req.body);
    const action = req.body.action.toLowerCase();
    return sendSuccess(res, updated, `Content ${action}d successfully.`);
  } catch (err) {
    return sendError(res, err.message || 'Review action failed.', err.statusCode || 500, err);
  }
};

/**
 * GET /api/content/live/:teacherId
 * Public endpoint — students access live content
 */
const getLiveContent = async (req, res) => {
  try {
    const { teacherId } = req.params;
    const { subject } = req.query;
    const result = await contentService.getLiveContent(teacherId, subject);
    return sendSuccess(res, result, result.message || 'Live content fetched.');
  } catch (err) {
    return sendError(res, err.message || 'Failed to fetch live content.', err.statusCode || 500, err);
  }
};

module.exports = {
  uploadContent,
  getMyContent,
  updateSchedule,
  deleteContent,
  getAllContent,
  reviewContent,
  getLiveContent,
};
