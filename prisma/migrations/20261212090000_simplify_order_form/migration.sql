-- The order form no longer asks for logo placement or decoration method.
ALTER TABLE "OrderItem" ALTER COLUMN "placement" DROP NOT NULL;
ALTER TABLE "OrderItem" ALTER COLUMN "methodSlug" DROP NOT NULL;

-- New colours, offered for every product.
INSERT INTO "Color" ("slug", "name", "hex") VALUES
  ('yellow', 'Жёлтый', '#f2c230'),
  ('purple', 'Фиолетовый', '#6b3fa0'),
  ('brown', 'Коричневый', '#6d4c3d')
ON CONFLICT ("slug") DO NOTHING;

UPDATE "Product" SET "colors" = array_append("colors", 'yellow') WHERE NOT ('yellow' = ANY("colors"));
UPDATE "Product" SET "colors" = array_append("colors", 'purple') WHERE NOT ('purple' = ANY("colors"));
UPDATE "Product" SET "colors" = array_append("colors", 'brown') WHERE NOT ('brown' = ANY("colors"));

-- Minimum order is 50 pieces per item for every product (the owner can still change it in the catalog).
UPDATE "Product" SET "minQty" = 50;
