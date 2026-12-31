-- New daily activity metric. No existing account, balance or transaction is modified.
CREATE TABLE "DailyUserActivity" (
    "day" DATE NOT NULL,
    "userId" TEXT NOT NULL,
    "role" "UserRole" NOT NULL,
    CONSTRAINT "DailyUserActivity_pkey" PRIMARY KEY ("day", "userId")
);

CREATE INDEX "DailyUserActivity_userId_idx" ON "DailyUserActivity"("userId");

ALTER TABLE "DailyUserActivity" ADD CONSTRAINT "DailyUserActivity_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
