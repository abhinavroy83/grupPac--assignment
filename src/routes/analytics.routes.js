const express = require('express');
const router = express.Router();
const analyticsController = require('../controllers/analytics.controller');
const { authenticate } = require('../middlewares/auth.middleware');

/**
 * @swagger
 * tags:
 *   name: Analytics
 *   description: Subject-wise analytics and usage tracking
 */

/**
 * @swagger
 * /api/analytics:
 *   get:
 *     summary: Get subject-wise analytics
 *     description: |
 *       - Principal sees system-wide analytics (or filter by teacherId)
 *       - Teacher sees only their own analytics
 *     tags: [Analytics]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: days
 *         schema: { type: integer, default: 7 }
 *         description: Number of past days to include
 *       - in: query
 *         name: teacherId
 *         schema: { type: string }
 *         description: Filter by teacher (Principal only)
 *     responses:
 *       200:
 *         description: Analytics data
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 data:
 *                   type: object
 *                   properties:
 *                     period: { type: string }
 *                     subjectStats: { type: array }
 *                     topContent: { type: array }
 *                     dailyTrend: { type: array }
 *                     teacherBreakdown: { type: array }
 */
router.get('/', authenticate, analyticsController.getAnalytics);

/**
 * @swagger
 * /api/analytics/summary:
 *   get:
 *     summary: Get content count summary by status
 *     tags: [Analytics]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: teacherId
 *         schema: { type: string }
 *         description: Filter by teacher (Principal only)
 *     responses:
 *       200:
 *         description: Summary counts
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 total: { type: integer }
 *                 pending: { type: integer }
 *                 approved: { type: integer }
 *                 rejected: { type: integer }
 */
router.get('/summary', authenticate, analyticsController.getSummary);

module.exports = router;
