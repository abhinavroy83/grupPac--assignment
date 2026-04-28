const prisma = require('../config/prisma');

/**
 * Get subject-wise analytics
 * - Most active subjects
 * - Content usage tracking
 * - Optionally filter by teacherId
 */
const getSubjectAnalytics = async ({ teacherId, days = 7 }) => {
  const since = new Date();
  since.setDate(since.getDate() - parseInt(days));
  since.setHours(0, 0, 0, 0);

  const where = { date: { gte: since } };
  if (teacherId) where.teacherId = teacherId;

  // Subject-wise total views
  const subjectStats = await prisma.analytics.groupBy({
    by: ['subject'],
    where,
    _sum: { viewCount: true },
    _count: { contentId: true },
    orderBy: { _sum: { viewCount: 'desc' } },
  });

  // Top content items
  const topContent = await prisma.analytics.findMany({
    where,
    include: {
      content: {
        select: {
          id: true,
          title: true,
          subject: true,
          fileType: true,
          uploader: { select: { name: true } },
        },
      },
    },
    orderBy: { viewCount: 'desc' },
    take: 10,
  });

  // Daily view trend
  const dailyTrend = await prisma.analytics.groupBy({
    by: ['date'],
    where,
    _sum: { viewCount: true },
    orderBy: { date: 'asc' },
  });

  // Teacher-wise breakdown (only for principal)
  let teacherBreakdown = null;
  if (!teacherId) {
    teacherBreakdown = await prisma.analytics.groupBy({
      by: ['teacherId'],
      where,
      _sum: { viewCount: true },
      orderBy: { _sum: { viewCount: 'desc' } },
      take: 10,
    });

    // Hydrate teacher names
    const teacherIds = teacherBreakdown.map((t) => t.teacherId);
    const teachers = await prisma.user.findMany({
      where: { id: { in: teacherIds } },
      select: { id: true, name: true },
    });
    const teacherMap = Object.fromEntries(teachers.map((t) => [t.id, t.name]));
    teacherBreakdown = teacherBreakdown.map((t) => ({
      teacherId: t.teacherId,
      teacherName: teacherMap[t.teacherId] || 'Unknown',
      totalViews: t._sum.viewCount,
    }));
  }

  return {
    period: `Last ${days} days`,
    subjectStats: subjectStats.map((s) => ({
      subject: s.subject,
      totalViews: s._sum.viewCount || 0,
      contentCount: s._count.contentId,
    })),
    topContent: topContent.map((a) => ({
      contentId: a.contentId,
      title: a.content?.title || 'Unknown',
      subject: a.subject,
      fileType: a.content?.fileType,
      teacherName: a.content?.uploader?.name,
      views: a.viewCount,
      date: a.date,
    })),
    dailyTrend: dailyTrend.map((d) => ({
      date: d.date,
      views: d._sum.viewCount || 0,
    })),
    ...(teacherBreakdown ? { teacherBreakdown } : {}),
  };
};

/**
 * Get content status summary counts
 */
const getContentSummary = async (teacherId) => {
  const where = teacherId ? { uploadedBy: teacherId } : {};

  const [total, pending, approved, rejected] = await prisma.$transaction([
    prisma.content.count({ where }),
    prisma.content.count({ where: { ...where, status: 'PENDING' } }),
    prisma.content.count({ where: { ...where, status: 'APPROVED' } }),
    prisma.content.count({ where: { ...where, status: 'REJECTED' } }),
  ]);

  return { total, pending, approved, rejected };
};

module.exports = { getSubjectAnalytics, getContentSummary };
