-- CreateTable
CREATE TABLE "users" (
    "id" SERIAL NOT NULL,
    "email" TEXT NOT NULL,
    "pass_hash" TEXT NOT NULL,
    "created_at" TEXT NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "token_hash" TEXT NOT NULL,
    "user_id" INTEGER NOT NULL,
    "expires_at" TEXT NOT NULL,
    "created_at" TEXT NOT NULL,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("token_hash")
);

-- CreateTable
CREATE TABLE "settings" (
    "user_id" INTEGER NOT NULL,
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,

    CONSTRAINT "settings_pkey" PRIMARY KEY ("user_id","key")
);

-- CreateTable
CREATE TABLE "attempts" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "section" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "source" TEXT,
    "title" TEXT,
    "content_id" TEXT,
    "raw" INTEGER,
    "total" INTEGER,
    "band" REAL,
    "approx" BOOLEAN NOT NULL DEFAULT false,
    "estimate" BOOLEAN NOT NULL DEFAULT false,
    "details" JSONB,
    "duration_sec" INTEGER,
    "mock_id" INTEGER,
    "created_at" TEXT NOT NULL,

    CONSTRAINT "attempts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "question_results" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "attempt_id" INTEGER NOT NULL,
    "section" TEXT NOT NULL,
    "q_type" TEXT NOT NULL,
    "q_num" INTEGER NOT NULL,
    "correct" BOOLEAN NOT NULL,
    "my_answer" TEXT,
    "correct_answer" TEXT,
    "reason" TEXT,
    "created_at" TEXT NOT NULL,

    CONSTRAINT "question_results_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mistakes" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "section" TEXT NOT NULL,
    "q_type" TEXT,
    "my_answer" TEXT,
    "correct_answer" TEXT,
    "reason" TEXT,
    "note" TEXT,
    "source" TEXT,
    "attempt_id" INTEGER,
    "reviewed" INTEGER NOT NULL DEFAULT 0,
    "created_at" TEXT NOT NULL,

    CONSTRAINT "mistakes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vocab" (
    "user_id" INTEGER NOT NULL,
    "id" TEXT NOT NULL,
    "word" TEXT NOT NULL,
    "meaning" TEXT NOT NULL,
    "collocations" JSONB,
    "example" TEXT,
    "topic" TEXT,
    "origin" TEXT NOT NULL DEFAULT 'bank',
    "ef" REAL NOT NULL DEFAULT 2.5,
    "interval" INTEGER NOT NULL DEFAULT 0,
    "reps" INTEGER NOT NULL DEFAULT 0,
    "due" TEXT,
    "last_reviewed" TEXT,
    "created_at" TEXT NOT NULL,

    CONSTRAINT "vocab_pkey" PRIMARY KEY ("user_id","id")
);

-- CreateTable
CREATE TABLE "activity" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "date" TEXT NOT NULL,
    "section" TEXT NOT NULL,
    "minutes" REAL NOT NULL,
    "slot" TEXT,
    "created_at" TEXT NOT NULL,

    CONSTRAINT "activity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mocks" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "state" JSONB,
    "created_at" TEXT NOT NULL,
    "finished_at" TEXT,

    CONSTRAINT "mocks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "content_usage" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "content_id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "used_at" TEXT NOT NULL,

    CONSTRAINT "content_usage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "coach_sessions" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "content_id" TEXT NOT NULL,
    "task" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'open',
    "attempt_id" INTEGER,
    "state" JSONB NOT NULL,
    "logged_sec" INTEGER NOT NULL DEFAULT 0,
    "created_at" TEXT NOT NULL,
    "updated_at" TEXT NOT NULL,

    CONSTRAINT "coach_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "sessions_user_id_idx" ON "sessions"("user_id");

-- CreateIndex
CREATE INDEX "attempts_user_id_section_created_at_idx" ON "attempts"("user_id", "section", "created_at");

-- CreateIndex
CREATE INDEX "question_results_user_id_section_q_type_idx" ON "question_results"("user_id", "section", "q_type");

-- CreateIndex
CREATE INDEX "mistakes_user_id_section_idx" ON "mistakes"("user_id", "section");

-- CreateIndex
CREATE INDEX "vocab_user_id_due_idx" ON "vocab"("user_id", "due");

-- CreateIndex
CREATE INDEX "activity_user_id_date_idx" ON "activity"("user_id", "date");

-- CreateIndex
CREATE INDEX "mocks_user_id_status_idx" ON "mocks"("user_id", "status");

-- CreateIndex
CREATE INDEX "content_usage_user_id_content_id_idx" ON "content_usage"("user_id", "content_id");

-- CreateIndex
CREATE INDEX "coach_sessions_user_id_updated_at_idx" ON "coach_sessions"("user_id", "updated_at");

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "settings" ADD CONSTRAINT "settings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attempts" ADD CONSTRAINT "attempts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attempts" ADD CONSTRAINT "attempts_mock_id_fkey" FOREIGN KEY ("mock_id") REFERENCES "mocks"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "question_results" ADD CONSTRAINT "question_results_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "question_results" ADD CONSTRAINT "question_results_attempt_id_fkey" FOREIGN KEY ("attempt_id") REFERENCES "attempts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mistakes" ADD CONSTRAINT "mistakes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mistakes" ADD CONSTRAINT "mistakes_attempt_id_fkey" FOREIGN KEY ("attempt_id") REFERENCES "attempts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vocab" ADD CONSTRAINT "vocab_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity" ADD CONSTRAINT "activity_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mocks" ADD CONSTRAINT "mocks_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_usage" ADD CONSTRAINT "content_usage_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coach_sessions" ADD CONSTRAINT "coach_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
