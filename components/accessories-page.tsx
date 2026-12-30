"use client";

import Link from "next/link";
import { AccessoryShelf } from "@/components/accessory-shelf";
import { useModels } from "@/components/site-content";

// /accessories: every accessory the desk has put live, with type chips. Menu: Accessories.
export function AccessoriesPage() {
  const { accessoryList } = useModels();
  return (
    <main className="page">
      <section className="phead">
        <div className="wrap">
          <span className="eyebrow fade-up"><span className="dot"></span>Accessories</span>
          <h1 className="h1 mixed"><span className="ln"><span>Little extras</span></span><span className="ln"><span>to ride with.</span></span></h1>
          <p className="lead fade-up d2" style={{ fontSize: "15px" }}>
            Bags, keychains, vanity cases and hair bows for MIRA, RIVA and VIRA riders. Tap a card to see more photos, and ask the showroom on WhatsApp for price and stock.
          </p>
        </div>
      </section>
      {accessoryList.length ? (
        <AccessoryShelf
          items={accessoryList}
          title={null}
          firstView={null}
          ask={(item) => `Hi MRIGA, I'd like to know about the ${item}.`}
          askAll="Hi MRIGA, I'd like to know about your accessories."
          pageLink={false}
        />
      ) : (
        <section className="sec">
          <div className="wrap acc-empty">
            <p>New accessories are on their way. Meanwhile, see the scooters.</p>
            <Link className="btn btn-p" href="/collection">Explore the scooters</Link>
          </div>
        </section>
      )}
    </main>
  );
}
