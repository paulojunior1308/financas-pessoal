-- CreateExtension
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- CreateEnum
CREATE TYPE "context_type" AS ENUM ('pessoal', 'empresa');

-- CreateEnum
CREATE TYPE "expense_type" AS ENUM ('fixa', 'variavel');

-- CreateEnum
CREATE TYPE "payment_method" AS ENUM ('dinheiro', 'debito', 'cartao', 'pix');

-- CreateEnum
CREATE TYPE "job_type" AS ENUM ('projeto', 'hora_avulsa', 'recorrente');

-- CreateEnum
CREATE TYPE "job_status" AS ENUM ('pago', 'parcial', 'pendente', 'ativo');

-- CreateTable
CREATE TABLE "income" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "context" "context_type" NOT NULL,
    "description" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "received_at" DATE NOT NULL,
    "is_recurring" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "income_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "categories" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "context" "context_type" NOT NULL,
    "name" TEXT NOT NULL,
    "icon" TEXT,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "credit_cards" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "context" "context_type" NOT NULL,
    "name" TEXT NOT NULL,
    "closing_day" INTEGER NOT NULL,
    "due_day" INTEGER NOT NULL,
    "limit_amount" DECIMAL(12,2),

    CONSTRAINT "credit_cards_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "expenses" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "context" "context_type" NOT NULL,
    "description" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "expense_date" DATE NOT NULL,
    "type" "expense_type" NOT NULL,
    "category_id" UUID,
    "payment_method" "payment_method" NOT NULL,
    "credit_card_id" UUID,
    "installment_current" INTEGER,
    "installment_total" INTEGER,
    "is_recurring" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "expenses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clients" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "contact" TEXT,
    "started_at" DATE NOT NULL DEFAULT CURRENT_DATE,

    CONSTRAINT "clients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "client_jobs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "type" "job_type" NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "status" "job_status" NOT NULL,
    "installment_current" INTEGER,
    "installment_total" INTEGER,
    "started_at" DATE NOT NULL DEFAULT CURRENT_DATE,

    CONSTRAINT "client_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_payments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "job_id" UUID NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "paid_at" DATE,
    "due_date" DATE NOT NULL,
    "status" "job_status" NOT NULL,

    CONSTRAINT "job_payments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "idx_income_user_context" ON "income"("user_id", "context", "received_at");

-- CreateIndex
CREATE INDEX "idx_categories_user_context" ON "categories"("user_id", "context");

-- CreateIndex
CREATE INDEX "idx_credit_cards_user_context" ON "credit_cards"("user_id", "context");

-- CreateIndex
CREATE INDEX "idx_expenses_user_context" ON "expenses"("user_id", "context", "expense_date");

-- CreateIndex
CREATE INDEX "idx_clients_user" ON "clients"("user_id");

-- CreateIndex
CREATE INDEX "idx_client_jobs_user_client" ON "client_jobs"("user_id", "client_id");

-- CreateIndex
CREATE INDEX "idx_job_payments_job" ON "job_payments"("job_id");

-- AddForeignKey
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_credit_card_id_fkey" FOREIGN KEY ("credit_card_id") REFERENCES "credit_cards"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_jobs" ADD CONSTRAINT "client_jobs_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_payments" ADD CONSTRAINT "job_payments_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "client_jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
