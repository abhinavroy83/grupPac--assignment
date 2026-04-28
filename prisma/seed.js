const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();

async function main() {
  const principalPassword = await bcrypt.hash("principal@123", 10);
  const teacher1Password = await bcrypt.hash("teacher@123", 10);
  const teacher2Password = await bcrypt.hash("teacher@123", 10);

  const principal = await prisma.user.upsert({
    where: { email: "principal@school.com" },
    update: {},
    create: {
      name: "Principal Admin",
      email: "principal@school.com",
      passwordHash: principalPassword,
      role: "PRINCIPAL",
    },
  });

  const teacher1 = await prisma.user.upsert({
    where: { email: "teacher1@school.com" },
    update: {},
    create: {
      name: "Teacher One",
      email: "teacher1@school.com",
      passwordHash: teacher1Password,
      role: "TEACHER",
    },
  });

  const teacher2 = await prisma.user.upsert({
    where: { email: "teacher2@school.com" },
    update: {},
    create: {
      name: "Teacher Two",
      email: "teacher2@school.com",
      passwordHash: teacher2Password,
      role: "TEACHER",
    },
  });

  // Dummy content slot for teacher1
  const slot = await prisma.contentSlot.upsert({
    where: {
      subject_teacherId: { subject: "Mathematics", teacherId: teacher1.id },
    },
    update: {},
    create: {
      subject: "Mathematics",
      teacherId: teacher1.id,
    },
  });

  // Dummy approved content uploaded by teacher1
  const content = await prisma.content.upsert({
    where: { id: "seed-content-teacher1-001" },
    update: {},
    create: {
      id: "seed-content-teacher1-001",
      title: "Introduction to Algebra",
      description:
        "A beginner-friendly lesson on algebraic expressions and equations.",
      subject: "Mathematics",
      filePath: "./storage/files/dummy-algebra.pdf",
      fileUrl: "http://localhost:3000/files/dummy-algebra.pdf",
      fileType: "application/pdf",
      fileSize: 204800,
      uploadedBy: teacher1.id,
      status: "APPROVED",
      approvedBy: principal.id,
      approvedAt: new Date(),
      startTime: new Date("2026-05-01T08:00:00Z"),
      endTime: new Date("2026-05-01T09:00:00Z"),
    },
  });

  // Schedule the content in teacher1's slot
  await prisma.contentSchedule.upsert({
    where: { id: "seed-schedule-teacher1-001" },
    update: {},
    create: {
      id: "seed-schedule-teacher1-001",
      contentId: content.id,
      slotId: slot.id,
      rotationOrder: 1,
      duration: 5,
    },
  });

  console.log("Seeded users:", { principal, teacher1, teacher2 });
  console.log("Seeded teacher1 content:", { slot, content });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
