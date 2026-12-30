import type { Metadata } from "next";
import { SiteFrame } from "@/components/site-frame";
import { AccessoriesPage } from "@/components/accessories-page";

export const metadata: Metadata = {
  title: "MRIGA — Accessories",
  description: "Bags, keychains, vanity cases and hair bows to ride with your MRIGA scooter. Ask the Rohini showroom on WhatsApp for price and stock.",
};

export default function Page() {
  return (
    <SiteFrame>
      <AccessoriesPage />
    </SiteFrame>
  );
}
