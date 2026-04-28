const path = require('path');
const fs = require('fs');
const prisma = require('../config/prisma');
const { cache } = require('../config/redis');

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';

/**
 * Upload new content (Teacher only)
 */
const uploadContent = async ({ title, description, subject, startTime, endTime, duration }, file, teacherId) => {
  const fileUrl = `${BASE_URL}/uploads/${file.filename}`;

  const content = await prisma.content.create({
    data: {
      title: title.trim(),
      description: description ? description.trim() : null,
      subject: subject.trim().toLowerCase(),
      filePath: file.path,
      fileUrl,
      fileType: file.mimetype,
      fileSize: file.size,
      uploadedBy: teacherId,
      status: 'PENDING',
      startTime: startTime ? new Date(startTime) : null,
      endTime: endTime ? new Date(endTime) : null,
    },
    include: { uploader: { select: { id: true, name: true, email: true } } },
  });

  // If schedule details provided, set up the slot and schedule
  if (startTime && endTime) {
    await upsertSchedule(content.id, subject.trim().toLowerCase(), teacherId, duration || 5);
  }

  // Invalidate live cache for this teacher
  await cache.delPattern(`live:${teacherId}:*`);

  return content;
};

/**
 * Get all content uploaded by a teacher (with pagination + filters)
 */
const getTeacherContent = async (teacherId, { page = 1, limit = 10, status, subject }) => {
  const skip = (parseInt(page) - 1) * parseInt(limit);
  const where = { uploadedBy: teacherId };

  if (status) where.status = status.toUpperCase();
  if (subject) where.subject = subject.toLowerCase();

  const [content, total] = await prisma.$transaction([
    prisma.content.findMany({
      where,
      skip,
      take: parseInt(limit),
      orderBy: { createdAt: 'desc' },
      include: {
        schedules: { include: { slot: true } },
        approver: { select: { id: true, name: true } },
      },
    }),
    prisma.content.count({ where }),
  ]);

  return { content, total };
};

/**
 * Update content schedule (Teacher only, must be their content)
 */
const updateContentSchedule = async (contentId, teacherId, { startTime, endTime, duration }) => {
  const content = await prisma.content.findUnique({ where: { id: contentId } });

  if (!content) throw { statusCode: 404, message: 'Content not found.' };
  if (content.uploadedBy !== teacherId) throw { statusCode: 403, message: 'Not authorized to update this content.' };
  if (content.status === 'REJECTED') throw { statusCode: 400, message: 'Cannot schedule rejected content.' };

  const updated = await prisma.content.update({
    where: { id: contentId },
    data: {
      startTime: startTime ? new Date(startTime) : content.startTime,
      endTime: endTime ? new Date(endTime) : content.endTime,
    },
  });

  // Update or create schedule
  if (duration) {
    await upsertSchedule(contentId, content.subject, teacherId, parseInt(duration));
  }

  await cache.delPattern(`live:${teacherId}:*`);
  return updated;
};

/**
 * Get all content (Principal view) with filters and pagination
 */
const getAllContent = async ({ page = 1, limit = 10, status, subject, teacherId }) => {
  const skip = (parseInt(page) - 1) * parseInt(limit);
  const where = {};

  if (status) where.status = status.toUpperCase();
  if (subject) where.subject = subject.toLowerCase();
  if (teacherId) where.uploadedBy = teacherId;

  const [content, total] = await prisma.$transaction([
    prisma.content.findMany({
      where,
      skip,
      take: parseInt(limit),
      orderBy: { createdAt: 'desc' },
      include: {
        uploader: { select: { id: true, name: true, email: true } },
        approver: { select: { id: true, name: true } },
        schedules: { include: { slot: true } },
      },
    }),
    prisma.content.count({ where }),
  ]);

  return { content, total };
};

/**
 * Approve or Reject content (Principal only)
 */
const reviewContent = async (contentId, principalId, { action, rejectionReason }) => {
  const content = await prisma.content.findUnique({ where: { id: contentId } });

  if (!content) throw { statusCode: 404, message: 'Content not found.' };
  if (content.status !== 'PENDING') {
    throw { statusCode: 400, message: `Content is already ${content.status.toLowerCase()}.` };
  }

  const isApprove = action.toLowerCase() === 'approve';

  const updated = await prisma.content.update({
    where: { id: contentId },
    data: {
      status: isApprove ? 'APPROVED' : 'REJECTED',
      approvedBy: isApprove ? principalId : null,
      approvedAt: isApprove ? new Date() : null,
      rejectionReason: isApprove ? null : rejectionReason.trim(),
    },
    include: {
      uploader: { select: { id: true, name: true, email: true } },
    },
  });

  // Invalidate cache for this teacher's live feed
  await cache.delPattern(`live:${content.uploadedBy}:*`);

  return updated;
};

/**
 * Get live/active content for a specific teacher
 * This is the public broadcasting endpoint
 */
const getLiveContent = async (teacherId, subject) => {
  const cacheKey = `live:${teacherId}:${subject || 'all'}`;
  const cached = await cache.get(cacheKey);
  if (cached) return cached;

  // Verify teacher exists
  const teacher = await prisma.user.findUnique({
    where: { id: teacherId, role: 'TEACHER' },
    select: { id: true, name: true },
  });

  if (!teacher) return { teacher: null, activeContent: null, message: 'No content available' };

  const now = new Date();
  const where = {
    uploadedBy: teacherId,
    status: 'APPROVED',
    startTime: { not: null, lte: now },
    endTime: { not: null, gte: now },
  };

  if (subject) where.subject = subject.toLowerCase();

  // Fetch approved content with schedule info
  const scheduledContent = await prisma.contentSchedule.findMany({
    where: {
      content: where,
    },
    include: {
      content: true,
      slot: true,
    },
    orderBy: { rotationOrder: 'asc' },
  });

  if (scheduledContent.length === 0) {
    const result = { teacher, activeContent: null, message: 'No content available' };
    await cache.set(cacheKey, result, 30); // cache for 30 seconds
    return result;
  }

  // Group by subject for independent rotation
  const bySubject = {};
  for (const item of scheduledContent) {
    const subj = item.content.subject;
    if (!bySubject[subj]) bySubject[subj] = [];
    bySubject[subj].push({ content: item.content, schedule: item });
  }

  const { getActiveContent, getTimeRemainingForActive } = require('../utils/scheduler');

  // If specific subject requested
  if (subject) {
    const items = bySubject[subject.toLowerCase()] || [];
    const active = getActiveContent(items);
    const timeRemaining = active ? getTimeRemainingForActive(items) : 0;

    if (!active) {
      const result = { teacher, activeContent: null, message: 'No content available' };
      await cache.set(cacheKey, result, 30);
      return result;
    }

    // Track analytics
    await trackView(active.id, active.subject, teacherId);

    const result = {
      teacher,
      activeContent: sanitizeContent(active),
      timeRemainingSeconds: timeRemaining,
      message: 'Live content fetched successfully',
    };
    await cache.set(cacheKey, result, 30);
    return result;
  }

  // Return active content per subject (all subjects)
  const activeBySubject = {};
  for (const [subj, items] of Object.entries(bySubject)) {
    const active = getActiveContent(items);
    if (active) {
      await trackView(active.id, subj, teacherId);
      activeBySubject[subj] = {
        content: sanitizeContent(active),
        timeRemainingSeconds: getTimeRemainingForActive(items),
      };
    }
  }

  if (Object.keys(activeBySubject).length === 0) {
    const result = { teacher, activeContent: null, message: 'No content available' };
    await cache.set(cacheKey, result, 30);
    return result;
  }

  const result = {
    teacher,
    activeContent: activeBySubject,
    message: 'Live content fetched successfully',
  };
  await cache.set(cacheKey, result, 30);
  return result;
};

/**
 * Delete content (Teacher - only their own, only if pending)
 */
const deleteContent = async (contentId, teacherId) => {
  const content = await prisma.content.findUnique({ where: { id: contentId } });

  if (!content) throw { statusCode: 404, message: 'Content not found.' };
  if (content.uploadedBy !== teacherId) throw { statusCode: 403, message: 'Not authorized.' };
  if (content.status === 'APPROVED') {
    throw { statusCode: 400, message: 'Cannot delete approved content. Contact principal.' };
  }

  // Delete file from disk
  try {
    if (fs.existsSync(content.filePath)) fs.unlinkSync(content.filePath);
  } catch {}

  await prisma.content.delete({ where: { id: contentId } });
  await cache.delPattern(`live:${teacherId}:*`);

  return { deleted: true };
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

const upsertSchedule = async (contentId, subject, teacherId, duration) => {
  // Upsert the content slot for this subject+teacher combination
  let slot = await prisma.contentSlot.findUnique({
    where: { subject_teacherId: { subject, teacherId } },
  });

  if (!slot) {
    slot = await prisma.contentSlot.create({ data: { subject, teacherId } });
  }

  // Get current max rotation order in this slot
  const maxOrder = await prisma.contentSchedule.findFirst({
    where: { slotId: slot.id },
    orderBy: { rotationOrder: 'desc' },
    select: { rotationOrder: true },
  });

  const nextOrder = maxOrder ? maxOrder.rotationOrder + 1 : 1;

  // Upsert schedule for this content
  const existing = await prisma.contentSchedule.findFirst({
    where: { contentId, slotId: slot.id },
  });

  if (existing) {
    await prisma.contentSchedule.update({
      where: { id: existing.id },
      data: { duration: parseInt(duration) },
    });
  } else {
    await prisma.contentSchedule.create({
      data: {
        contentId,
        slotId: slot.id,
        rotationOrder: nextOrder,
        duration: parseInt(duration),
      },
    });
  }
};

const trackView = async (contentId, subject, teacherId) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    await prisma.analytics.upsert({
      where: { contentId_date: { contentId, date: today } },
      create: { contentId, subject, teacherId, viewCount: 1, date: today },
      update: { viewCount: { increment: 1 } },
    });
  } catch {
    // analytics failure should not break the main flow
  }
};

const sanitizeContent = (content) => ({
  id: content.id,
  title: content.title,
  description: content.description,
  subject: content.subject,
  fileUrl: content.fileUrl,
  fileType: content.fileType,
  startTime: content.startTime,
  endTime: content.endTime,
});

module.exports = {
  uploadContent,
  getTeacherContent,
  updateContentSchedule,
  getAllContent,
  reviewContent,
  getLiveContent,
  deleteContent,
};
