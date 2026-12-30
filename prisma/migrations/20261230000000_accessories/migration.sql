-- CreateTable
CREATE TABLE "Accessory" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "price" TEXT NOT NULL DEFAULT '',
    "models" TEXT[],
    "photos" TEXT[],
    "position" INTEGER NOT NULL DEFAULT 0,
    "hidden" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Accessory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Accessory_position_idx" ON "Accessory"("position");


-- Only the server reaches this table.
ALTER TABLE "Accessory" ENABLE ROW LEVEL SECURITY;

-- The first collection from the showroom: 21 accessories, 45 photos, on all three models.
INSERT INTO "Accessory" ("id", "name", "category", "note", "price", "models", "photos", "position", "hidden", "createdAt", "updatedAt") VALUES
('seed-mini-helmet-keychain', 'Mini helmet keychain', 'keychains', 'A tiny helmet for your scooter keys. Unicorn, piggy, capybara or rainbow swirl.', '', ARRAY['mira','riva','vira']::TEXT[], ARRAY['/accessories/mini-helmet-keychain-1.webp','/accessories/mini-helmet-keychain-2.webp']::TEXT[], 1, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('seed-charm-tote', 'Charm tote bag', 'bags', 'Waterproof tote with fun clip-on charms. Orange or pink.', '', ARRAY['mira','riva','vira']::TEXT[], ARRAY['/accessories/charm-tote-1.webp','/accessories/charm-tote-2.webp']::TEXT[], 2, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('seed-fluffy-eyes-tote', 'Fluffy eyes tote', 'bags', 'Soft faux-fur mini tote with big googly eyes. Pink or mauve.', '', ARRAY['mira','riva','vira']::TEXT[], ARRAY['/accessories/fluffy-eyes-tote-1.webp']::TEXT[], 3, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('seed-tweed-charm-handbag', 'Tweed charm handbag', 'bags', 'Tweed top-handle bag with a puffy handle and cute charms, in four colours.', '', ARRAY['mira','riva','vira']::TEXT[], ARRAY['/accessories/tweed-charm-handbag-1.webp','/accessories/tweed-charm-handbag-2.webp']::TEXT[], 4, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('seed-fluffy-specs-handbag', 'Fluffy specs handbag', 'bags', 'Plush flap bag with a pearl handle and a face in big round glasses.', '', ARRAY['mira','riva','vira']::TEXT[], ARRAY['/accessories/fluffy-specs-handbag-1.webp','/accessories/fluffy-specs-handbag-2.webp']::TEXT[], 5, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('seed-unicorn-pop-sling', 'Unicorn pop-it sling bag', 'bags', 'Squishy pop-it sling bag with an adjustable rainbow strap.', '', ARRAY['mira','riva','vira']::TEXT[], ARRAY['/accessories/unicorn-pop-sling-1.webp','/accessories/unicorn-pop-sling-2.webp']::TEXT[], 6, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('seed-bunny-pop-sling', 'Bunny pop-it sling bag', 'bags', 'Pop-it sling bag with a bow-tied bunny face. Lilac, pink or rainbow.', '', ARRAY['mira','riva','vira']::TEXT[], ARRAY['/accessories/bunny-pop-sling-1.webp','/accessories/bunny-pop-sling-2.webp','/accessories/bunny-pop-sling-3.webp']::TEXT[], 7, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('seed-doll-pop-sling', 'Doll pop-it sling bag', 'bags', 'Starry-eyed doll sling bag with a long, adjustable strap.', '', ARRAY['mira','riva','vira']::TEXT[], ARRAY['/accessories/doll-pop-sling-1.webp','/accessories/doll-pop-sling-2.webp','/accessories/doll-pop-sling-3.webp']::TEXT[], 8, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('seed-bear-pop-sling', 'Bear pop-it sling bag', 'bags', 'A little bear in a piggy hood, with squishy pop-it bubbles.', '', ARRAY['mira','riva','vira']::TEXT[], ARRAY['/accessories/bear-pop-sling-1.webp','/accessories/bear-pop-sling-2.webp','/accessories/bear-pop-sling-3.webp']::TEXT[], 9, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('seed-silicone-zip-pouch', 'Silicone zip pouch', 'bags', 'Soft silicone pouch for phone, keys and cards, with a wrist strap.', '', ARRAY['mira','riva','vira']::TEXT[], ARRAY['/accessories/silicone-zip-pouch-1.webp']::TEXT[], 10, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('seed-mini-vanity-case', 'Mini vanity case', 'cases', 'Hard-shell mini case for make-up and essentials. Orange, cream or pink.', '', ARRAY['mira','riva','vira']::TEXT[], ARRAY['/accessories/mini-vanity-case-1.webp','/accessories/mini-vanity-case-2.webp']::TEXT[], 11, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('seed-bunny-vanity-case', 'Bunny face vanity case', 'cases', 'Mini hard case with an embossed bunny face. Cream or pink.', '', ARRAY['mira','riva','vira']::TEXT[], ARRAY['/accessories/bunny-vanity-case-1.webp','/accessories/bunny-vanity-case-2.webp']::TEXT[], 12, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('seed-quilted-vanity-case', 'Quilted vanity case', 'cases', 'Quilted mini case in three dusty pinks, with a zip all round.', '', ARRAY['mira','riva','vira']::TEXT[], ARRAY['/accessories/quilted-vanity-case-1.webp']::TEXT[], 13, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('seed-kitten-plush-keychain', 'Kitten plush keychain', 'keychains', 'A soft kitten in a bee or frog hoodie, on a keyring.', '', ARRAY['mira','riva','vira']::TEXT[], ARRAY['/accessories/kitten-plush-keychain-1.webp','/accessories/kitten-plush-keychain-2.webp','/accessories/kitten-plush-keychain-3.webp']::TEXT[], 14, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('seed-costume-plush-keychain', 'Costume plush keychain', 'keychains', 'Kitty plush in a bunny, bear or sea-creature costume. Four colours.', '', ARRAY['mira','riva','vira']::TEXT[], ARRAY['/accessories/costume-plush-keychain-1.webp','/accessories/costume-plush-keychain-2.webp','/accessories/costume-plush-keychain-3.webp']::TEXT[], 15, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('seed-teddy-keychain', 'Teddy bear keychain', 'keychains', 'Teddy bears in knitted sweaters and a bandana, on a keyring.', '', ARRAY['mira','riva','vira']::TEXT[], ARRAY['/accessories/teddy-keychain-1.webp','/accessories/teddy-keychain-2.webp','/accessories/teddy-keychain-3.webp']::TEXT[], 16, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('seed-dreamy-plush-keychain', 'Dreamy plush keychain', 'keychains', 'Fluffy plush friends with bows, in lilac, black and sky blue.', '', ARRAY['mira','riva','vira']::TEXT[], ARRAY['/accessories/dreamy-plush-keychain-1.webp','/accessories/dreamy-plush-keychain-2.webp','/accessories/dreamy-plush-keychain-3.webp']::TEXT[], 17, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('seed-bucket-hat-keychain', 'Bucket hat plush keychain', 'keychains', 'Plush pals in bucket hats and tees. Mustard, pink, olive or lilac.', '', ARRAY['mira','riva','vira']::TEXT[], ARRAY['/accessories/bucket-hat-keychain-1.webp','/accessories/bucket-hat-keychain-2.webp','/accessories/bucket-hat-keychain-3.webp']::TEXT[], 18, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('seed-jersey-keychain', 'Jersey keychain', 'keychains', 'Mini football and basketball jersey keyrings with a wrist strap.', '', ARRAY['mira','riva','vira']::TEXT[], ARRAY['/accessories/jersey-keychain-1.webp']::TEXT[], 19, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('seed-bow-bag-charm', 'Bow bag charm', 'keychains', 'A mini woven bag with a lace bow, to clip on your bag or keys.', '', ARRAY['mira','riva','vira']::TEXT[], ARRAY['/accessories/bow-bag-charm-1.webp']::TEXT[], 20, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('seed-organza-hair-bow', 'Organza hair bow', 'hair', 'Organza bow clips with pearl centres, in soft pastel colours.', '', ARRAY['mira','riva','vira']::TEXT[], ARRAY['/accessories/organza-hair-bow-1.webp','/accessories/organza-hair-bow-2.webp']::TEXT[], 21, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;
