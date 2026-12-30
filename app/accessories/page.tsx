import type { Metadata } from "next";
import { SiteFrame } from "@/components/site-frame";
import { AccessoriesPage } from "@/components/accessories-page";

export const metadata: Metadata = {
  title: "MRIGA — Accessories",
  description: "Bags, keychains, vanity cases and bows to ride with your MRIGA scooter. Order from the Rohini showroom on WhatsApp.",
};

export default function Page() {
  return (
    <SiteFrame>
      <AccessoriesPage />
    </SiteFrame>
  );
}
