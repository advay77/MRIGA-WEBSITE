import Link from "next/link";
import { accessoryPhoto, deleteAccessory, moveAccessory, saveAccessory, saveMedia } from "@/lib/admin-actions";
import { ACCESSORY_CATEGORIES, ACCESSORY_LIMITS, categoryLabel, nextPhotoSlot, photoSlotOf } from "@/lib/accessories";
import { ConfirmSubmit, PhotoPicker, SubmitButton } from "@/components/admin-controls";
import { prisma } from "@/lib/db";
import { MODEL_IDS, SPECS, isModelId } from "@/lib/specs";
import { MAX_UPLOAD_BYTES, MAX_UPLOAD_LABEL } from "@/lib/uploads";
import { MAX_DIRECT_BYTES, MAX_DIRECT_LABEL, storageEnabled } from "@/lib/storage";

type Query = { saved?: string; item?: string; show?: string; slot?: string };

const NOTES: Record<string, { text: string; bad?: boolean }> = {
  "acc-new": { text: "Accessory added. Add a photo below: it shows on the site once it has one." },
  "acc-saved": { text: "Saved. The model pages show it now." },
  "acc-saved-hidden": { text: "Saved. It stays hidden from the site until you untick Hide." },
  "acc-moved": { text: "Moved." },
  "acc-cover": { text: "Cover photo changed." },
  "acc-photo-removed": { text: "Photo removed." },
  "acc-name": { text: "Give the accessory a name of at least 2 letters.", bad: true },
  "acc-models": { text: "Tick at least one model to show it on.", bad: true },
  "acc-error": { text: "Something was not valid. Nothing was saved.", bad: true },
};

function Note({ code }: { code?: string }) {
  const note = code ? NOTES[code] : null;
  if (!note) return null;
  return <p className={note.bad ? "desk-note bad" : "desk-note"} role={note.bad ? "alert" : "status"}>{note.text}</p>;
}

function Fields({ prefix, name = "", category = "bags", price = "", note = "", models = [...MODEL_IDS] as string[] }: { prefix: string; name?: string; category?: string; price?: string; note?: string; models?: string[] }) {
  return (
    <>
      <div className="field-grid accd-grid">
        <div className="fld"><label htmlFor={`${prefix}-name`}>Name</label><input id={`${prefix}-name`} name="name" className="plain-in" required minLength={2} maxLength={ACCESSORY_LIMITS.name} defaultValue={name} placeholder="e.g. Mini helmet keychain" /></div>
        <div className="fld"><label htmlFor={`${prefix}-cat`}>Type</label>
          <select id={`${prefix}-cat`} name="category" className="plain-in" defaultValue={category}>
            {ACCESSORY_CATEGORIES.map((entry) => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
          </select>
        </div>
        <div className="fld"><label htmlFor={`${prefix}-price`}>Price (optional)</label><input id={`${prefix}-price`} name="price" className="plain-in" maxLength={ACCESSORY_LIMITS.price} defaultValue={price} placeholder="Empty shows Ask for price" /></div>
        <div className="fld wide"><label htmlFor={`${prefix}-note`}>One line about it</label><input id={`${prefix}-note`} name="note" className="plain-in" maxLength={ACCESSORY_LIMITS.note} defaultValue={note} /></div>
      </div>
      <fieldset className="accd-models">
        <legend>Show on</legend>
        {MODEL_IDS.map((id) => (
          <label key={id} className="check"><input type="checkbox" name={`m_${id}`} defaultChecked={models.includes(id)} /> {SPECS[id].name}</label>
        ))}
      </fieldset>
    </>
  );
}

// Admin: every accessory on the model pages, in site order. Add, edit, reorder, hide, delete,
// and manage each one's photos (upload, make cover, remove).
export async function AccessoriesPanel({ query }: { query: Query }) {
  const all = await prisma.accessory.findMany({ orderBy: [{ position: "asc" }, { createdAt: "asc" }] });
  return <AccessoriesView all={all} query={query} direct={storageEnabled()} />;
}

type Row = { id: string; name: string; category: string; note: string; price: string; models: string[]; photos: string[]; hidden: boolean };

export function AccessoriesView({ all, query, direct }: { all: Row[]; query: Query; direct: boolean }) {
  const show = query.show && isModelId(query.show) ? query.show : null;
  const list = show ? all.filter((item) => item.models.includes(show)) : all;
  const live = (item: Row) => !item.hidden && item.photos.length > 0;
  const chip = (id: string | null, label: string, count: number) => (
    <Link key={label} className={show === id ? "on" : undefined} aria-current={show === id ? "true" : undefined} href={id ? `/admin?section=accessories&show=${id}` : "/admin?section=accessories"}>{label} <span>{count}</span></Link>
  );
  return (
    <div className="desk-stack">
      <section className="desk-panel" id="new-accessory">
        <h2>Add an accessory</h2>
        <p>Save the details first, then add its photos. An accessory shows on the model pages once it has a photo.</p>
        {!query.item ? <Note code={query.saved} /> : null}
        {query.saved === "acc-deleted" ? <p className="desk-note" role="status">Accessory deleted, with its uploaded photos.</p> : null}
        <form className="form" action={saveAccessory}>
          <Fields prefix="new" />
          <SubmitButton className="btn btn-p" pending="Adding…">Add accessory</SubmitButton>
        </form>
      </section>

      <section className="desk-panel">
        <h2>{list.length} {list.length === 1 ? "accessory" : "accessories"}{show ? ` on ${SPECS[show].name}` : ""}</h2>
        <p>In the order the model pages show them. {all.filter(live).length} of {all.length} are live on the site.</p>
        <div className="desk-chips" aria-label="Show accessories for a model">
          {chip(null, "All", all.length)}
          {MODEL_IDS.map((id) => chip(id, SPECS[id].name, all.filter((item) => item.models.includes(id)).length))}
        </div>
        {list.length === 0 ? <p className="desk-note">No accessories here yet. Add one above.</p> : null}
        <ul className="accd-list">
          {list.map((item) => {
            const index = all.findIndex((entry) => entry.id === item.id);
            const slot = nextPhotoSlot(item.id, item.photos);
            const mine = query.item === item.id;
            return (
              <li key={item.id} id={`acc-${item.id}`} className={mine && query.saved ? "accd-item just-saved" : "accd-item"}>
                <div className="accd-top">
                  <div>
                    <b className="accd-name">{item.name}</b>
                    <span className="accd-meta">{categoryLabel(item.category)} · {item.models.map((id) => (isModelId(id) ? SPECS[id].name : id)).join(", ") || "No model"}</span>
                  </div>
                  {live(item) ? <span className="desk-pill ok">Live</span> : item.hidden ? <span className="desk-pill off">Hidden</span> : <span className="desk-pill wait">Needs a photo</span>}
                </div>
                {mine ? <Note code={query.saved === "acc-saved" && item.hidden ? "acc-saved-hidden" : query.saved} /> : null}
                {mine && query.saved === "photo-error" ? <p className="desk-note bad" role="alert">Use a JPG, PNG, or WEBP under {direct ? MAX_DIRECT_LABEL : MAX_UPLOAD_LABEL}.</p> : null}
                {mine && query.saved?.startsWith("acc-item-") ? <p className="desk-note" role="status">Photo added. It is live now.</p> : null}

                <div className="accd-photos">
                  {item.photos.map((photo, at) => {
                    const uploadSlot = photoSlotOf(photo);
                    return (
                      <figure key={photo} className="accd-photo" id={uploadSlot ? `photo-${uploadSlot}` : undefined}>
                        {/* eslint-disable-next-line @next/next/no-img-element -- built-in files and the /media route */}
                        <img src={photo} alt={`${item.name}, photo ${at + 1}`} loading="lazy" />
                        {at === 0 ? <em className="accd-cover">Cover</em> : null}
                        <div className="accd-photo-tools">
                          {at > 0 ? (
                            <form action={accessoryPhoto}>
                              <input type="hidden" name="id" value={item.id} />
                              <input type="hidden" name="photo" value={photo} />
                              <input type="hidden" name="do" value="cover" />
                              <SubmitButton className="ulink" pending="…">Make cover</SubmitButton>
                            </form>
                          ) : null}
                          <form action={accessoryPhoto}>
                            <input type="hidden" name="id" value={item.id} />
                            <input type="hidden" name="photo" value={photo} />
                            <input type="hidden" name="do" value="remove" />
                            <ConfirmSubmit className="ulink accd-remove" pending="…" message={`Remove this photo from ${item.name}?`}>Remove</ConfirmSubmit>
                          </form>
                        </div>
                      </figure>
                    );
                  })}
                  {slot ? (
                    <div className="accd-add" id={`photo-${slot}`}>
                      <form action={saveMedia} className="photo-form">
                        <input type="hidden" name="slot" value={slot} />
                        <PhotoPicker current="" slot={slot} direct={direct} maxBytes={direct ? MAX_DIRECT_BYTES : MAX_UPLOAD_BYTES} maxLabel={direct ? MAX_DIRECT_LABEL : MAX_UPLOAD_LABEL} />
                      </form>
                      <small>Add photo {item.photos.length + 1} of {ACCESSORY_LIMITS.photos}. Square photos look best.</small>
                    </div>
                  ) : <small className="accd-full">All {ACCESSORY_LIMITS.photos} photos used. Remove one to add another.</small>}
                </div>

                <details className="accd-edit" open={mine && Boolean(query.saved && NOTES[query.saved]?.bad)}>
                  <summary>Edit details</summary>
                  <form className="form" action={saveAccessory}>
                    <input type="hidden" name="id" value={item.id} />
                    <Fields prefix={item.id} name={item.name} category={item.category} price={item.price} note={item.note} models={item.models} />
                    <label className="check"><input type="checkbox" name="hidden" defaultChecked={item.hidden} /> Hide from the site for now</label>
                    <div className="accd-foot">
                      <SubmitButton className="btn btn-g btn-sm" pending="Saving…">Save</SubmitButton>
                      <ConfirmSubmit className="lead-delete" formAction={deleteAccessory} pending="Deleting…" message={`Delete ${item.name} and its uploaded photos? It cannot be undone.`}>Delete accessory</ConfirmSubmit>
                    </div>
                  </form>
                </details>

                <form action={moveAccessory} className="accd-move">
                  <input type="hidden" name="id" value={item.id} />
                  <span>Place {index + 1} of {all.length}</span>
                  <button type="submit" name="dir" value="up" className="btn btn-l btn-sm" disabled={index === 0} aria-label={`Move ${item.name} up`}>Move up</button>
                  <button type="submit" name="dir" value="down" className="btn btn-l btn-sm" disabled={index === all.length - 1} aria-label={`Move ${item.name} down`}>Move down</button>
                </form>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
