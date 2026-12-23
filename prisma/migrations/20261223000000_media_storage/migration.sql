-- Photos can now live in Supabase Storage: the row keeps the object path, and bytes stay only
-- for photos uploaded before the move (or when storage is not configured).
ALTER TABLE "MediaAsset" ALTER COLUMN "bytes" DROP NOT NULL,
ADD COLUMN     "path" TEXT,
ADD COLUMN     "size" INTEGER,
ADD COLUMN     "width" INTEGER,
ADD COLUMN     "height" INTEGER;
