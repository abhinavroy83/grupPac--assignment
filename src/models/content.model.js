const CONTENT_STATUS = Object.freeze({
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
});

const ALLOWED_MIME_TYPES = Object.freeze(['image/jpeg', 'image/png', 'image/gif']);

const ALLOWED_EXTENSIONS = Object.freeze(['.jpg', '.jpeg', '.png', '.gif']);

const MAX_FILE_SIZE_BYTES = parseInt(process.env.MAX_FILE_SIZE) || 10 * 1024 * 1024; // 10 MB

const DEFAULT_ROTATION_DURATION_MINUTES = 5;

/**
 * Returns only the fields safe to expose on the public broadcasting API.
 * Never leaks filePath (disk path), uploadedBy internals, etc.
 * @param {Object} content - Raw Prisma content record
 * @returns {Object}
 */
const sanitizeForPublic = (content) => {
  if (!content) return null;
  return {
    id: content.id,
    title: content.title,
    description: content.description,
    subject: content.subject,
    fileUrl: content.fileUrl,
    fileType: content.fileType,
    startTime: content.startTime,
    endTime: content.endTime,
  };
};

/**
 * Returns fields safe to expose to authenticated users (teacher / principal).
 * Includes status, rejection reason, approval info — but still hides raw filePath.
 * @param {Object} content - Raw Prisma content record
 * @returns {Object}
 */
const sanitizeForAuth = (content) => {
  if (!content) return null;
  return {
    id: content.id,
    title: content.title,
    description: content.description,
    subject: content.subject,
    fileUrl: content.fileUrl,
    fileType: content.fileType,
    fileSize: content.fileSize,
    status: content.status,
    rejectionReason: content.rejectionReason,
    approvedAt: content.approvedAt,
    startTime: content.startTime,
    endTime: content.endTime,
    createdAt: content.createdAt,
    uploader: content.uploader || null,
    approver: content.approver || null,
  };
};

/**
 * Check whether a content record is within its active scheduling window.
 * @param {Object} content - Prisma content record
 * @returns {boolean}
 */
const isWithinTimeWindow = (content) => {
  if (!content.startTime || !content.endTime) return false;
  const now = new Date();
  return now >= new Date(content.startTime) && now <= new Date(content.endTime);
};

module.exports = {
  CONTENT_STATUS,
  ALLOWED_MIME_TYPES,
  ALLOWED_EXTENSIONS,
  MAX_FILE_SIZE_BYTES,
  DEFAULT_ROTATION_DURATION_MINUTES,
  sanitizeForPublic,
  sanitizeForAuth,
  isWithinTimeWindow,
};
