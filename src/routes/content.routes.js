const express = require('express');
const router = express.Router();
const contentController = require('../controllers/content.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const { handleUpload } = require('../middlewares/upload.middleware');
const { validateContentUpload, validateApproval, validateSchedule } = require('../middlewares/validation.middleware');
const { publicApiLimiter } = require('../middlewares/rateLimiter.middleware');

/**
 * @swagger
 * tags:
 *   name: Content
 *   description: Content management endpoints
 */

/**
 * @swagger
 * /api/content/upload:
 *   post:
 *     summary: Upload new content (Teacher only)
 *     tags: [Content]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [title, subject, file]
 *             properties:
 *               title:
 *                 type: string
 *                 example: "Chapter 5 - Algebra"
 *               subject:
 *                 type: string
 *                 example: "maths"
 *               description:
 *                 type: string
 *               file:
 *                 type: string
 *                 format: binary
 *               startTime:
 *                 type: string
 *                 format: date-time
 *                 example: "2025-01-01T09:00:00.000Z"
 *               endTime:
 *                 type: string
 *                 format: date-time
 *                 example: "2025-01-01T17:00:00.000Z"
 *               duration:
 *                 type: integer
 *                 description: Rotation duration in minutes
 *                 example: 5
 *     responses:
 *       201:
 *         description: Content uploaded, pending approval
 *       400:
 *         description: Validation error
 *       403:
 *         description: Not a teacher
 */
router.post(
  '/upload',
  authenticate,
  authorize('TEACHER'),
  handleUpload('file'),
  validateContentUpload,
  contentController.uploadContent
);

/**
 * @swagger
 * /api/content/my:
 *   get:
 *     summary: Get teacher's own uploaded content
 *     tags: [Content]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema: { type: integer, default: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 10 }
 *       - in: query
 *         name: status
 *         schema: { type: string, enum: [PENDING, APPROVED, REJECTED] }
 *       - in: query
 *         name: subject
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Paginated content list
 */
router.get('/my', authenticate, authorize('TEACHER'), contentController.getMyContent);

/**
 * @swagger
 * /api/content/{id}/schedule:
 *   patch:
 *     summary: Update schedule for content (Teacher only)
 *     tags: [Content]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               startTime: { type: string, format: date-time }
 *               endTime: { type: string, format: date-time }
 *               duration: { type: integer, description: "Minutes per rotation" }
 *     responses:
 *       200:
 *         description: Schedule updated
 */
router.patch(
  '/:id/schedule',
  authenticate,
  authorize('TEACHER'),
  validateSchedule,
  contentController.updateSchedule
);

/**
 * @swagger
 * /api/content/{id}:
 *   delete:
 *     summary: Delete pending content (Teacher only)
 *     tags: [Content]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Deleted successfully
 *       400:
 *         description: Cannot delete approved content
 */
router.delete('/:id', authenticate, authorize('TEACHER'), contentController.deleteContent);

/**
 * @swagger
 * /api/content/all:
 *   get:
 *     summary: Get all content — Principal view
 *     tags: [Content]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema: { type: integer, default: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 10 }
 *       - in: query
 *         name: status
 *         schema: { type: string, enum: [PENDING, APPROVED, REJECTED] }
 *       - in: query
 *         name: subject
 *         schema: { type: string }
 *       - in: query
 *         name: teacherId
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Paginated content list
 */
router.get('/all', authenticate, authorize('PRINCIPAL'), contentController.getAllContent);

/**
 * @swagger
 * /api/content/{id}/review:
 *   patch:
 *     summary: Approve or reject content (Principal only)
 *     tags: [Content]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [action]
 *             properties:
 *               action:
 *                 type: string
 *                 enum: [approve, reject]
 *                 example: "approve"
 *               rejectionReason:
 *                 type: string
 *                 example: "Content is not relevant to curriculum."
 *     responses:
 *       200:
 *         description: Content reviewed
 *       400:
 *         description: Already reviewed or invalid action
 */
router.patch('/:id/review', authenticate, authorize('PRINCIPAL'), validateApproval, contentController.reviewContent);

/**
 * @swagger
 * /api/content/live/{teacherId}:
 *   get:
 *     summary: Get live/active content for a teacher (Public endpoint for students)
 *     tags: [Content]
 *     security: []
 *     parameters:
 *       - in: path
 *         name: teacherId
 *         required: true
 *         schema: { type: string }
 *         description: The UUID of the teacher
 *       - in: query
 *         name: subject
 *         schema: { type: string }
 *         description: Filter by subject (optional)
 *     responses:
 *       200:
 *         description: Currently active content or "No content available"
 */
router.get('/live/:teacherId', publicApiLimiter, contentController.getLiveContent);

module.exports = router;
