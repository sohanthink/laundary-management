-- AlterTable
ALTER TABLE "Category" ADD COLUMN "sortOrder" INTEGER NOT NULL DEFAULT 0;

-- Keep the current A–Z order until the shop rearranges categories.
WITH ordered AS (
  SELECT id, (ROW_NUMBER() OVER (ORDER BY name ASC) - 1) AS rn
  FROM "Category"
)
UPDATE "Category"
SET "sortOrder" = ordered.rn
FROM ordered
WHERE "Category".id = ordered.id;

-- CreateIndex
CREATE INDEX "Category_sortOrder_idx" ON "Category"("sortOrder");
