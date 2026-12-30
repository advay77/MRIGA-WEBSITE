-- Prices from the showroom (30 Dec 2026) and two new names. Rows are matched by their seed id,
-- so an accessory added later in the admin is not touched.

UPDATE "Accessory" SET "price" = '₹249', "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = 'seed-mini-helmet-keychain';
UPDATE "Accessory" SET "price" = '₹799', "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = 'seed-charm-tote';
UPDATE "Accessory" SET "price" = '₹499', "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = 'seed-fluffy-eyes-tote';
UPDATE "Accessory" SET "price" = '₹599', "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = 'seed-tweed-charm-handbag';
UPDATE "Accessory" SET "price" = '₹599', "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = 'seed-fluffy-specs-handbag';
UPDATE "Accessory" SET "price" = '₹349', "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = 'seed-unicorn-pop-sling';
UPDATE "Accessory" SET "price" = '₹349', "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = 'seed-bunny-pop-sling';
UPDATE "Accessory" SET "price" = '₹349', "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = 'seed-doll-pop-sling';
UPDATE "Accessory" SET "price" = '₹349', "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = 'seed-bear-pop-sling';
UPDATE "Accessory" SET "price" = '₹399', "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = 'seed-silicone-zip-pouch';
UPDATE "Accessory" SET "price" = '₹799', "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = 'seed-mini-vanity-case';
UPDATE "Accessory" SET "price" = '₹799', "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = 'seed-bunny-vanity-case';
UPDATE "Accessory" SET "price" = '₹799', "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = 'seed-quilted-vanity-case';
UPDATE "Accessory" SET "price" = '₹399', "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = 'seed-kitten-plush-keychain';
UPDATE "Accessory" SET "price" = '₹399', "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = 'seed-costume-plush-keychain';
UPDATE "Accessory" SET "price" = '₹399', "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = 'seed-teddy-keychain';
UPDATE "Accessory" SET "price" = '₹399', "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = 'seed-dreamy-plush-keychain';
UPDATE "Accessory" SET "price" = '₹399', "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = 'seed-bucket-hat-keychain';
UPDATE "Accessory" SET "price" = '₹349', "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = 'seed-jersey-keychain';
UPDATE "Accessory" SET "price" = '₹299', "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = 'seed-bow-bag-charm';
UPDATE "Accessory" SET "price" = '₹149', "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = 'seed-organza-hair-bow';

UPDATE "Accessory" SET "name" = 'Hello Kitty keychain', "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = 'seed-costume-plush-keychain';
UPDATE "Accessory" SET "name" = 'Bow', "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = 'seed-organza-hair-bow';
