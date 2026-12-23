import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteFrame } from "@/components/site-frame";
import { Lookbook } from "@/components/lookbook";
import { MODEL_IDS, isModelId } from "@/lib/specs";

// Explore → a model: photos only (riders for MIRA). Specifications and accessories live on
// /mira, /riva and /vira, which the Home page links to.
export function generateStaticParams() {
  return MODEL_IDS.map((model) => ({ model }));
}

export async function generateMetadata({ params }: { params: Promise<{ model: string }> }): Promise<Metadata> {
  const { model } = await params;
  return { title: isModelId(model) ? `MRIGA — ${model.toUpperCase()} lookbook` : "MRIGA — Explore" };
}

export default async function Page({ params }: { params: Promise<{ model: string }> }) {
  const { model } = await params;
  if (!isModelId(model)) notFound();
  return (
    <SiteFrame>
      <Lookbook model={model} />
    </SiteFrame>
  );
}
