-- CreateEnum
CREATE TYPE "ShopVerificationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "ShopType" AS ENUM ('RETAIL', 'WHOLESALE', 'SUPPLIER', 'RENTAL', 'MIXED');

-- CreateEnum
CREATE TYPE "ProductCondition" AS ENUM ('NEW', 'USED', 'REFURBISHED');

-- CreateEnum
CREATE TYPE "ProductAvailability" AS ENUM ('IN_STOCK', 'OUT_OF_STOCK', 'ON_ORDER');

-- CreateEnum
CREATE TYPE "RentalPriceUnit" AS ENUM ('HOUR', 'DAY', 'WEEK', 'MONTH');

-- CreateEnum
CREATE TYPE "ReviewStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "ShopCategory" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "icon" TEXT,
    "color" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShopCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Shop" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT,
    "categoryId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "type" "ShopType" NOT NULL DEFAULT 'RETAIL',
    "phone" TEXT NOT NULL,
    "whatsapp" TEXT,
    "email" TEXT,
    "website" TEXT,
    "country" TEXT NOT NULL DEFAULT 'Mali',
    "city" TEXT NOT NULL,
    "district" TEXT,
    "address" TEXT,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "logoUrl" TEXT,
    "coverUrl" TEXT,
    "images" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "registrationNumber" TEXT,
    "taxNumber" TEXT,
    "offersSales" BOOLEAN NOT NULL DEFAULT true,
    "offersRental" BOOLEAN NOT NULL DEFAULT false,
    "offersDelivery" BOOLEAN NOT NULL DEFAULT false,
    "offersWholesale" BOOLEAN NOT NULL DEFAULT false,
    "verificationStatus" "ShopVerificationStatus" NOT NULL DEFAULT 'PENDING',
    "verifiedById" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "rejectionReason" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isFeatured" BOOLEAN NOT NULL DEFAULT false,
    "featuredUntil" TIMESTAMP(3),
    "viewsCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Shop_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShopOpeningHour" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "dayOfWeek" INTEGER NOT NULL,
    "opensAt" TEXT,
    "closesAt" TEXT,
    "isClosed" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "ShopOpeningHour_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShopProduct" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "category" TEXT,
    "brand" TEXT,
    "model" TEXT,
    "reference" TEXT,
    "condition" "ProductCondition" NOT NULL DEFAULT 'NEW',
    "price" INTEGER,
    "oldPrice" INTEGER,
    "currency" TEXT NOT NULL DEFAULT 'XOF',
    "availability" "ProductAvailability" NOT NULL DEFAULT 'IN_STOCK',
    "stockQuantity" INTEGER,
    "warranty" TEXT,
    "imageUrl" TEXT,
    "images" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isFeatured" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShopProduct_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RentalEquipment" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "category" TEXT,
    "brand" TEXT,
    "model" TEXT,
    "condition" "ProductCondition" NOT NULL DEFAULT 'USED',
    "price" INTEGER,
    "priceUnit" "RentalPriceUnit" NOT NULL DEFAULT 'DAY',
    "currency" TEXT NOT NULL DEFAULT 'XOF',
    "depositAmount" INTEGER,
    "minimumDuration" INTEGER NOT NULL DEFAULT 1,
    "withOperator" BOOLEAN NOT NULL DEFAULT false,
    "deliveryAvailable" BOOLEAN NOT NULL DEFAULT false,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "isAvailable" BOOLEAN NOT NULL DEFAULT true,
    "imageUrl" TEXT,
    "images" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RentalEquipment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShopPromotion" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "imageUrl" TEXT,
    "discountPercent" INTEGER,
    "oldPrice" INTEGER,
    "newPrice" INTEGER,
    "startsAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShopPromotion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShopReview" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "comment" TEXT,
    "status" "ReviewStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShopReview_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ShopCategory_name_key" ON "ShopCategory"("name");

-- CreateIndex
CREATE UNIQUE INDEX "ShopCategory_slug_key" ON "ShopCategory"("slug");

-- CreateIndex
CREATE INDEX "ShopCategory_isActive_displayOrder_idx" ON "ShopCategory"("isActive", "displayOrder");

-- CreateIndex
CREATE UNIQUE INDEX "Shop_slug_key" ON "Shop"("slug");

-- CreateIndex
CREATE INDEX "Shop_ownerId_idx" ON "Shop"("ownerId");

-- CreateIndex
CREATE INDEX "Shop_categoryId_idx" ON "Shop"("categoryId");

-- CreateIndex
CREATE INDEX "Shop_name_idx" ON "Shop"("name");

-- CreateIndex
CREATE INDEX "Shop_type_idx" ON "Shop"("type");

-- CreateIndex
CREATE INDEX "Shop_city_idx" ON "Shop"("city");

-- CreateIndex
CREATE INDEX "Shop_district_idx" ON "Shop"("district");

-- CreateIndex
CREATE INDEX "Shop_latitude_longitude_idx" ON "Shop"("latitude", "longitude");

-- CreateIndex
CREATE INDEX "Shop_verificationStatus_isActive_idx" ON "Shop"("verificationStatus", "isActive");

-- CreateIndex
CREATE INDEX "Shop_verifiedById_idx" ON "Shop"("verifiedById");

-- CreateIndex
CREATE INDEX "Shop_isFeatured_featuredUntil_idx" ON "Shop"("isFeatured", "featuredUntil");

-- CreateIndex
CREATE INDEX "Shop_createdAt_idx" ON "Shop"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ShopOpeningHour_shopId_dayOfWeek_key" ON "ShopOpeningHour"("shopId", "dayOfWeek");

-- CreateIndex
CREATE INDEX "ShopProduct_shopId_isActive_idx" ON "ShopProduct"("shopId", "isActive");

-- CreateIndex
CREATE INDEX "ShopProduct_name_idx" ON "ShopProduct"("name");

-- CreateIndex
CREATE INDEX "ShopProduct_category_idx" ON "ShopProduct"("category");

-- CreateIndex
CREATE INDEX "ShopProduct_brand_idx" ON "ShopProduct"("brand");

-- CreateIndex
CREATE INDEX "ShopProduct_price_idx" ON "ShopProduct"("price");

-- CreateIndex
CREATE INDEX "ShopProduct_availability_idx" ON "ShopProduct"("availability");

-- CreateIndex
CREATE INDEX "ShopProduct_isFeatured_idx" ON "ShopProduct"("isFeatured");

-- CreateIndex
CREATE INDEX "ShopProduct_createdAt_idx" ON "ShopProduct"("createdAt");

-- CreateIndex
CREATE INDEX "RentalEquipment_shopId_isActive_idx" ON "RentalEquipment"("shopId", "isActive");

-- CreateIndex
CREATE INDEX "RentalEquipment_name_idx" ON "RentalEquipment"("name");

-- CreateIndex
CREATE INDEX "RentalEquipment_category_idx" ON "RentalEquipment"("category");

-- CreateIndex
CREATE INDEX "RentalEquipment_price_idx" ON "RentalEquipment"("price");

-- CreateIndex
CREATE INDEX "RentalEquipment_isAvailable_idx" ON "RentalEquipment"("isAvailable");

-- CreateIndex
CREATE INDEX "RentalEquipment_createdAt_idx" ON "RentalEquipment"("createdAt");

-- CreateIndex
CREATE INDEX "ShopPromotion_shopId_idx" ON "ShopPromotion"("shopId");

-- CreateIndex
CREATE INDEX "ShopPromotion_isActive_startsAt_endsAt_idx" ON "ShopPromotion"("isActive", "startsAt", "endsAt");

-- CreateIndex
CREATE INDEX "ShopPromotion_createdAt_idx" ON "ShopPromotion"("createdAt");

-- CreateIndex
CREATE INDEX "ShopReview_shopId_status_idx" ON "ShopReview"("shopId", "status");

-- CreateIndex
CREATE INDEX "ShopReview_userId_idx" ON "ShopReview"("userId");

-- CreateIndex
CREATE INDEX "ShopReview_rating_idx" ON "ShopReview"("rating");

-- CreateIndex
CREATE INDEX "ShopReview_createdAt_idx" ON "ShopReview"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ShopReview_shopId_userId_key" ON "ShopReview"("shopId", "userId");

-- AddForeignKey
ALTER TABLE "Shop" ADD CONSTRAINT "Shop_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Shop" ADD CONSTRAINT "Shop_verifiedById_fkey" FOREIGN KEY ("verifiedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Shop" ADD CONSTRAINT "Shop_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "ShopCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShopOpeningHour" ADD CONSTRAINT "ShopOpeningHour_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShopProduct" ADD CONSTRAINT "ShopProduct_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RentalEquipment" ADD CONSTRAINT "RentalEquipment_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShopPromotion" ADD CONSTRAINT "ShopPromotion_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShopReview" ADD CONSTRAINT "ShopReview_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShopReview" ADD CONSTRAINT "ShopReview_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
