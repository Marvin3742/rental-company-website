-- Admin users: name, role (MASTER/VIEWER), UI language and an active flag.
-- CreateEnum
CREATE TYPE "AdminRole" AS ENUM ('MASTER', 'VIEWER');

-- AlterTable
ALTER TABLE "AdminUser" ADD COLUMN     "active" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "locale" TEXT NOT NULL DEFAULT 'en',
ADD COLUMN     "name" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "role" "AdminRole" NOT NULL DEFAULT 'VIEWER';


-- The login(s) that existed before roles keep full access.
UPDATE "AdminUser" SET "role" = 'MASTER';
