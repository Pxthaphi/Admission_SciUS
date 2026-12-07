-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "admission";

-- CreateEnum
CREATE TYPE "admission"."AdminRole" AS ENUM ('SUPER_ADMIN', 'ADMIN', 'VIEWER');

-- CreateEnum
CREATE TYPE "admission"."DocumentType" AS ENUM ('INTENT_CONFIRM', 'INTENT_WAIVE', 'FEE_PAYMENT', 'FEE_EXEMPT', 'ENROLLMENT_CONFIRM', 'ENROLLMENT_CONTRACT', 'SCHOOL_TRANSFER');

-- CreateEnum
CREATE TYPE "admission"."ReviewStatus" AS ENUM ('PENDING', 'REVISION', 'APPROVED');

-- CreateEnum
CREATE TYPE "admission"."EligibilityStatus" AS ENUM ('PENDING', 'ELIGIBLE', 'INELIGIBLE');

-- CreateEnum
CREATE TYPE "admission"."ExamResultStatus" AS ENUM ('PENDING', 'FAILED', 'PASSED_PRIMARY', 'PASSED_RESERVE');

-- CreateEnum
CREATE TYPE "admission"."FeeOption" AS ENUM ('PAY', 'EXEMPT');

-- CreateEnum
CREATE TYPE "admission"."ConfirmationStatus" AS ENUM ('PENDING', 'CONFIRMED', 'WAIVED');

-- CreateTable
CREATE TABLE "admission"."Admin" (
    "id" SERIAL NOT NULL,
    "username" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "role" "admission"."AdminRole" NOT NULL DEFAULT 'ADMIN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Admin_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admission"."Student" (
    "id" SERIAL NOT NULL,
    "nationalId" TEXT NOT NULL,
    "examId" TEXT,
    "prefix" TEXT,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "dateOfBirth" TIMESTAMP(3),
    "school" TEXT,
    "province" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "addressNo" TEXT,
    "moo" TEXT,
    "road" TEXT,
    "soi" TEXT,
    "village" TEXT,
    "subDistrict" TEXT,
    "district" TEXT,
    "addressProvince" TEXT,
    "postalCode" TEXT,
    "homePhone" TEXT,
    "parentName" TEXT,
    "parentRelation" TEXT,
    "parentPhone" TEXT,
    "parentEmail" TEXT,
    "intentStatus" "admission"."ConfirmationStatus" NOT NULL DEFAULT 'PENDING',
    "intentAt" TIMESTAMP(3),
    "feeOption" "admission"."FeeOption",
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Student_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admission"."Document" (
    "id" SERIAL NOT NULL,
    "studentId" INTEGER NOT NULL,
    "type" "admission"."DocumentType" NOT NULL,
    "fileUrl" TEXT NOT NULL,
    "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Document_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admission"."DocumentReview" (
    "id" SERIAL NOT NULL,
    "studentId" INTEGER NOT NULL,
    "status" "admission"."ReviewStatus" NOT NULL DEFAULT 'PENDING',
    "remark" TEXT,
    "revisionDocTypes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "reviewedBy" INTEGER,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DocumentReview_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admission"."ExamEligibility" (
    "id" SERIAL NOT NULL,
    "studentId" INTEGER NOT NULL,
    "status" "admission"."EligibilityStatus" NOT NULL DEFAULT 'PENDING',
    "remark" TEXT,
    "updatedBy" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExamEligibility_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admission"."ExamRoom" (
    "id" SERIAL NOT NULL,
    "studentId" INTEGER NOT NULL,
    "roomNumber" TEXT NOT NULL,
    "seatNumber" TEXT NOT NULL,
    "updatedBy" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExamRoom_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admission"."ExamResult" (
    "id" SERIAL NOT NULL,
    "studentId" INTEGER NOT NULL,
    "result" "admission"."ExamResultStatus" NOT NULL DEFAULT 'PENDING',
    "rank" INTEGER,
    "remark" TEXT,
    "updatedBy" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExamResult_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admission"."Enrollment" (
    "id" SERIAL NOT NULL,
    "studentId" INTEGER NOT NULL,
    "confirmationStatus" "admission"."ConfirmationStatus" NOT NULL DEFAULT 'PENDING',
    "documentReviewStatus" "admission"."ReviewStatus" NOT NULL DEFAULT 'PENDING',
    "documentRemark" TEXT,
    "revisionDocTypes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "reviewedBy" INTEGER,
    "confirmedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Enrollment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admission"."AuditLog" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "userRole" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "targetTable" TEXT NOT NULL,
    "targetId" INTEGER NOT NULL,
    "oldValue" JSONB,
    "newValue" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admission"."ReserveCallRound" (
    "id" SERIAL NOT NULL,
    "roundNo" INTEGER NOT NULL,
    "rankFrom" INTEGER NOT NULL,
    "rankTo" INTEGER NOT NULL,
    "deadline" TIMESTAMP(3) NOT NULL,
    "createdBy" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReserveCallRound_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admission"."SystemSetting" (
    "id" SERIAL NOT NULL,
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,

    CONSTRAINT "SystemSetting_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Admin_username_key" ON "admission"."Admin"("username");

-- CreateIndex
CREATE UNIQUE INDEX "Student_nationalId_key" ON "admission"."Student"("nationalId");

-- CreateIndex
CREATE UNIQUE INDEX "Student_examId_key" ON "admission"."Student"("examId");

-- CreateIndex
CREATE INDEX "Document_studentId_idx" ON "admission"."Document"("studentId");

-- CreateIndex
CREATE UNIQUE INDEX "DocumentReview_studentId_key" ON "admission"."DocumentReview"("studentId");

-- CreateIndex
CREATE UNIQUE INDEX "ExamEligibility_studentId_key" ON "admission"."ExamEligibility"("studentId");

-- CreateIndex
CREATE UNIQUE INDEX "ExamRoom_studentId_key" ON "admission"."ExamRoom"("studentId");

-- CreateIndex
CREATE UNIQUE INDEX "ExamResult_studentId_key" ON "admission"."ExamResult"("studentId");

-- CreateIndex
CREATE UNIQUE INDEX "Enrollment_studentId_key" ON "admission"."Enrollment"("studentId");

-- CreateIndex
CREATE UNIQUE INDEX "SystemSetting_key_key" ON "admission"."SystemSetting"("key");

-- AddForeignKey
ALTER TABLE "admission"."Document" ADD CONSTRAINT "Document_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "admission"."Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admission"."DocumentReview" ADD CONSTRAINT "DocumentReview_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "admission"."Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admission"."DocumentReview" ADD CONSTRAINT "DocumentReview_reviewedBy_fkey" FOREIGN KEY ("reviewedBy") REFERENCES "admission"."Admin"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admission"."ExamEligibility" ADD CONSTRAINT "ExamEligibility_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "admission"."Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admission"."ExamEligibility" ADD CONSTRAINT "ExamEligibility_updatedBy_fkey" FOREIGN KEY ("updatedBy") REFERENCES "admission"."Admin"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admission"."ExamRoom" ADD CONSTRAINT "ExamRoom_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "admission"."Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admission"."ExamRoom" ADD CONSTRAINT "ExamRoom_updatedBy_fkey" FOREIGN KEY ("updatedBy") REFERENCES "admission"."Admin"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admission"."ExamResult" ADD CONSTRAINT "ExamResult_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "admission"."Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admission"."ExamResult" ADD CONSTRAINT "ExamResult_updatedBy_fkey" FOREIGN KEY ("updatedBy") REFERENCES "admission"."Admin"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admission"."Enrollment" ADD CONSTRAINT "Enrollment_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "admission"."Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admission"."Enrollment" ADD CONSTRAINT "Enrollment_reviewedBy_fkey" FOREIGN KEY ("reviewedBy") REFERENCES "admission"."Admin"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admission"."ReserveCallRound" ADD CONSTRAINT "ReserveCallRound_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "admission"."Admin"("id") ON DELETE SET NULL ON UPDATE CASCADE;

