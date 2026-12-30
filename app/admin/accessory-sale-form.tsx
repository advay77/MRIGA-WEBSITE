import { saveOrder } from "@/lib/admin-actions";
import { NOTE_MAX, ORDER_STATUSES } from "@/lib/leads";
import { SubmitButton } from "@/components/admin-controls";

type SaleItem = { id: string; name: string; price: string; inStock: boolean };

// Admin → Orders: record a bag, keychain or other accessory sold at the showroom.
export function AccessorySaleForm({ items: saleItems }: { items: SaleItem[] }) {
  return (
    <section className="desk-panel" id="new-accessory-sale">
      <h2>Record an accessory sale</h2>
      <p>For bags, keychains and other accessories sold at the showroom. Name and mobile are optional for a walk-in. Leave the amount empty to use the accessory&apos;s price times the quantity.</p>
      {saleItems.length === 0 ? <p className="desk-note">Add accessories in the Accessories section first.</p> : (
        <form className="form" action={saveOrder}>
          <input type="hidden" name="kind" value="ACCESSORY" />
          <div className="field-grid order-grid">
            <div className="fld wide"><label htmlFor="a-item">Accessory</label>
              <select id="a-item" name="accessoryId" className="plain-in" required defaultValue="">
                <option value="" disabled>Choose an accessory</option>
                {saleItems.map((item) => <option key={item.id} value={item.id}>{item.name}{item.price ? ` · ${item.price}` : ""}{item.inStock ? "" : " · sold out"}</option>)}
              </select>
            </div>
            <div className="fld"><label htmlFor="a-qty">Quantity</label><input id="a-qty" name="quantity" className="plain-in" type="number" min={1} max={99} defaultValue={1} required /></div>
            <div className="fld"><label htmlFor="a-colour">Colour (optional)</label><input id="a-colour" name="colour" className="plain-in" maxLength={40} placeholder="e.g. Pink" /></div>
            <div className="fld"><label htmlFor="a-amount">Amount (₹, optional)</label><input id="a-amount" name="amount" className="plain-in" inputMode="numeric" maxLength={9} placeholder="Price × quantity" /></div>
            <div className="fld"><label htmlFor="a-status">Status</label><select id="a-status" name="status" className="plain-in" defaultValue="DELIVERED">{ORDER_STATUSES.map((status) => <option key={status.id} value={status.id}>{status.id === "DELIVERED" ? "Delivered (handed over)" : status.label}</option>)}</select></div>
            <div className="fld"><label htmlFor="a-name">Customer name (optional)</label><input id="a-name" name="name" className="plain-in" maxLength={80} autoComplete="off" placeholder="Walk-in customer" /></div>
            <div className="fld"><label htmlFor="a-phone">Mobile (optional)</label><input id="a-phone" name="phone" className="plain-in" inputMode="tel" maxLength={16} autoComplete="off" /></div>
            <div className="fld wide"><label htmlFor="a-note">Note</label><input id="a-note" name="note" className="plain-in" maxLength={NOTE_MAX} placeholder="e.g. paid by UPI" /></div>
          </div>
          <SubmitButton className="btn btn-p" pending="Saving…">Save accessory sale</SubmitButton>
        </form>
      )}
    </section>
  );
}
