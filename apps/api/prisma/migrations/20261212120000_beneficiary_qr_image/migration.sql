-- AlterTable: the organizer's own UPI QR code, shown to guests on the pay screen.
ALTER TABLE "beneficiary_accounts" ADD COLUMN "qrImage" BYTEA,
ADD COLUMN "qrImageMime" TEXT,
ADD COLUMN "qrUpdatedAt" TIMESTAMP(3);
