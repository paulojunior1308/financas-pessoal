-- AlterTable
ALTER TABLE "expenses" ADD COLUMN "installment_group_id" UUID;

CREATE INDEX "idx_expenses_installment_group" ON "expenses"("user_id", "installment_group_id");
