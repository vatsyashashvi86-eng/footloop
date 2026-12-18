-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "role" AS ENUM ('user', 'admin');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "role" NOT NULL DEFAULT 'user',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shoes" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "brand" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "price_paise" INTEGER NOT NULL,
    "image_url" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shoes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shoe_sizes" (
    "id" TEXT NOT NULL,
    "shoe_id" TEXT NOT NULL,
    "size_uk" INTEGER NOT NULL,
    "stock" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "shoe_sizes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cart_items" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "shoe_size_id" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cart_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "orders" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "total_paise" INTEGER NOT NULL,
    "shipping_name" TEXT NOT NULL,
    "shipping_address" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_items" (
    "id" TEXT NOT NULL,
    "order_id" TEXT NOT NULL,
    "shoe_size_id" TEXT NOT NULL,
    "shoe_name" TEXT NOT NULL,
    "brand" TEXT NOT NULL,
    "size_uk" INTEGER NOT NULL,
    "unit_price_paise" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,

    CONSTRAINT "order_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "shoes_brand_idx" ON "shoes"("brand");

-- CreateIndex
CREATE INDEX "shoes_price_paise_idx" ON "shoes"("price_paise");

-- CreateIndex
CREATE UNIQUE INDEX "shoes_brand_name_key" ON "shoes"("brand", "name");

-- CreateIndex
CREATE INDEX "shoe_sizes_size_uk_stock_idx" ON "shoe_sizes"("size_uk", "stock");

-- CreateIndex
CREATE UNIQUE INDEX "shoe_sizes_shoe_id_size_uk_key" ON "shoe_sizes"("shoe_id", "size_uk");

-- CreateIndex
CREATE UNIQUE INDEX "cart_items_user_id_shoe_size_id_key" ON "cart_items"("user_id", "shoe_size_id");

-- CreateIndex
CREATE INDEX "orders_user_id_created_at_idx" ON "orders"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "order_items_order_id_idx" ON "order_items"("order_id");

-- AddForeignKey
ALTER TABLE "shoe_sizes" ADD CONSTRAINT "shoe_sizes_shoe_id_fkey" FOREIGN KEY ("shoe_id") REFERENCES "shoes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cart_items" ADD CONSTRAINT "cart_items_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cart_items" ADD CONSTRAINT "cart_items_shoe_size_id_fkey" FOREIGN KEY ("shoe_size_id") REFERENCES "shoe_sizes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_shoe_size_id_fkey" FOREIGN KEY ("shoe_size_id") REFERENCES "shoe_sizes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;



-- ---------------------------------------------------------------------------
-- Added by hand: integrity rules Prisma's schema language cannot express.
-- ---------------------------------------------------------------------------

-- Sizes are UK 6 to 11 only, and stock can never go below zero. The stock
-- check is the last line of defence behind the atomic decrement at checkout.
ALTER TABLE "shoe_sizes" ADD CONSTRAINT "shoe_sizes_size_uk_range" CHECK ("size_uk" BETWEEN 6 AND 11);
ALTER TABLE "shoe_sizes" ADD CONSTRAINT "shoe_sizes_stock_not_negative" CHECK ("stock" >= 0);

ALTER TABLE "shoes" ADD CONSTRAINT "shoes_price_positive" CHECK ("price_paise" > 0);

ALTER TABLE "cart_items" ADD CONSTRAINT "cart_items_quantity_positive" CHECK ("quantity" >= 1);

ALTER TABLE "orders" ADD CONSTRAINT "orders_total_not_negative" CHECK ("total_paise" >= 0);

ALTER TABLE "order_items" ADD CONSTRAINT "order_items_quantity_positive" CHECK ("quantity" >= 1);
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_size_uk_range" CHECK ("size_uk" BETWEEN 6 AND 11);
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_unit_price_positive" CHECK ("unit_price_paise" > 0);

-- A size with 0 stock (or less stock than requested) can never enter a cart.
-- Runs on insert, and on updates that raise the quantity or switch the size.
-- Lowering a quantity is always allowed, so users can fix a cart after stock drops.
CREATE FUNCTION "cart_items_require_stock"() RETURNS trigger AS $$
DECLARE
  available INTEGER;
BEGIN
  IF TG_OP = 'UPDATE'
     AND NEW."shoe_size_id" = OLD."shoe_size_id"
     AND NEW."quantity" <= OLD."quantity" THEN
    RETURN NEW;
  END IF;

  SELECT "stock" INTO available FROM "shoe_sizes" WHERE "id" = NEW."shoe_size_id";

  IF available IS NULL OR available < NEW."quantity" THEN
    RAISE EXCEPTION 'Not enough stock for shoe size % (requested %, available %)',
      NEW."shoe_size_id", NEW."quantity", COALESCE(available, 0)
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "cart_items_require_stock"
  BEFORE INSERT OR UPDATE OF "quantity", "shoe_size_id" ON "cart_items"
  FOR EACH ROW EXECUTE FUNCTION "cart_items_require_stock"();
