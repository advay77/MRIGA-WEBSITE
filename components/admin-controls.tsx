"use client";

import { useActionState, useEffect, useId, useState, type ChangeEvent } from "react";
import { useFormStatus } from "react-dom";
import { commitMedia, createStaff, issueLogin, type IssuedLogin } from "@/lib/admin-actions";

// Disables itself and shows a busy label while its form's server action runs,
// so a slow upload or save cannot be submitted twice.
export function SubmitButton({ children, pending, className }: { children: React.ReactNode; pending: string; className?: string }) {
  const status = useFormStatus();
  return (
    <button type="submit" className={className} disabled={status.pending} aria-busy={status.pending}>
      {status.pending ? <span className="spinner" aria-hidden="true" /> : null}
      {status.pending ? pending : children}
    </button>
  );
}

const ACCEPT = ["image/jpeg", "image/png", "image/webp"];

type Picker = { current: string; maxBytes: number; maxLabel: string; slot?: string; direct?: boolean };

// Puts the file straight into the storage bucket through a signed URL, with progress.
function putFile(url: string, file: File, onProgress: (percent: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const body = new FormData();
    body.append("cacheControl", "31536000");
    body.append("", file);
    const request = new XMLHttpRequest();
    request.open("PUT", url);
    request.setRequestHeader("x-upsert", "false");
    request.upload.onprogress = (event) => { if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100)); };
    request.onload = () => (request.status >= 200 && request.status < 300 ? resolve() : reject(new Error(`upload ${request.status}`)));
    request.onerror = () => reject(new Error("network"));
    request.send(body);
  });
}

async function measure(file: File) {
  try {
    const bitmap = await createImageBitmap(file);
    const size = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return size;
  } catch {
    return {};
  }
}

// Shows the current photo, previews the chosen file, and checks type and size before upload.
// The server checks the file's real bytes again; this only saves a wasted round trip.
// With `direct`, the file goes from the browser straight to Supabase Storage (no 4MB limit);
// otherwise it is posted with the surrounding form's server action.
export function PhotoPicker({ current, maxBytes, maxLabel, slot, direct }: Picker) {
  const id = useId();
  const [preview, setPreview] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState<number | null>(null);

  async function upload() {
    if (!file || !slot || progress !== null) return;
    setError("");
    setProgress(0);
    try {
      const ticket = await fetch("/api/admin/media/sign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slot, type: file.type, size: file.size }),
      });
      const data = (await ticket.json().catch(() => ({}))) as { url?: string; path?: string; error?: string };
      if (!ticket.ok || !data.url || !data.path) throw new Error(data.error || "Could not start the upload.");
      await putFile(data.url, file, setProgress);
      // Redirects back to the desk with the new photo live.
      await commitMedia({ slot, path: data.path, name: file.name, ...(await measure(file)) });
    } catch (problem) {
      if (problem && typeof problem === "object" && "digest" in problem) throw problem; // the redirect
      setProgress(null);
      setError(problem instanceof Error && problem.message !== "network" && !problem.message.startsWith("upload ") ? problem.message : "The upload did not finish. Check the connection and try again.");
    }
  }

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    setError("");
    setFile(file ?? null);
    if (!file) {
      setPreview(null);
      setName("");
      return;
    }
    if (!ACCEPT.includes(file.type)) {
      event.target.value = "";
      setFile(null);
      setPreview(null);
      setName("");
      setError("Choose a JPG, PNG, or WEBP image.");
      return;
    }
    if (file.size > maxBytes) {
      event.target.value = "";
      setFile(null);
      setPreview(null);
      setName("");
      setError(`That photo is ${(file.size / 1024 / 1024).toFixed(1)}MB. Use one under ${maxLabel}.`);
      return;
    }
    setPreview(URL.createObjectURL(file));
    setName(`${file.name} · ${Math.max(1, Math.round(file.size / 1024))} KB`);
  }

  return (
    <>
      <div className="photo-frame">
        {/* eslint-disable-next-line @next/next/no-img-element -- local blob preview and a dynamic /media route */}
        {preview ?? current ? <img src={preview ?? current} alt="" /> : <span className="photo-empty">No photo yet</span>}
        {preview ? <span className="photo-tag">New · not saved yet</span> : null}
      </div>
      <label className="photo-drop" htmlFor={id}>
        <input id={id} name={direct ? undefined : "file"} type="file" accept={ACCEPT.join(",")} required onChange={choose} />
        <span>{name || (current ? "Choose a new photo" : "Choose or drop a photo")}</span>
        <small>JPG, PNG, or WEBP · under {maxLabel}</small>
      </label>
      {error ? <p className="desk-note bad" role="alert">{error}</p> : null}
      {preview && direct ? (
        <button type="button" className="btn btn-p btn-sm" onClick={upload} disabled={progress !== null} aria-busy={progress !== null}>
          {progress !== null ? <span className="spinner" aria-hidden="true" /> : null}
          {progress !== null ? (progress < 100 ? `Uploading… ${progress}%` : "Saving…") : current ? "Replace photo" : "Upload photo"}
        </button>
      ) : null}
      {preview && !direct ? <SubmitButton className="btn btn-p btn-sm" pending="Uploading…">{current ? "Replace photo" : "Upload photo"}</SubmitButton> : null}
    </>
  );
}

// A submit button that asks first, for actions that cannot be undone (deleting a lead).
export function ConfirmSubmit({ children, pending, className, message, formAction }: { children: React.ReactNode; pending: string; className?: string; message: string; formAction?: (form: FormData) => void | Promise<void> }) {
  const status = useFormStatus();
  return (
    <button
      type="submit"
      className={className}
      formAction={formAction}
      disabled={status.pending}
      aria-busy={status.pending}
      onClick={(event) => { if (!window.confirm(message)) event.preventDefault(); }}
    >
      {status.pending ? pending : children}
    </button>
  );
}

// "Reset password" on an account, or "Create retailer login" on an approved dealer enquiry.
// The new temporary password comes back in the action's answer and is shown here once; it is
// never put in a URL or stored anywhere readable.
export function IssueLogin({ id, mode, label, confirm }: { id: string; mode: "reset" | "retailer"; label: string; confirm: string }) {
  const [state, action, pending] = useActionState<IssuedLogin | null, FormData>(issueLogin, null);
  const [copied, setCopied] = useState(false);
  if (state?.ok) {
    return (
      <div className="issued" role="status">
        <p>Login <b>{state.login}</b></p>
        <p>Password <code>{state.password}</code>{" "}
          <button type="button" className="ulink" onClick={() => navigator.clipboard?.writeText(state.password).then(() => setCopied(true), () => undefined)}>{copied ? "Copied" : "Copy"}</button>
        </p>
        <small>{state.note} Send it on WhatsApp now: it is not shown again.</small>
      </div>
    );
  }
  return (
    <form action={action} onSubmit={(event) => { if (!window.confirm(confirm)) event.preventDefault(); }} className="issue-form">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="mode" value={mode} />
      <button type="submit" className="btn btn-g btn-sm" disabled={pending} aria-busy={pending}>
        {pending ? <span className="spinner" aria-hidden="true" /> : null}
        {pending ? "Working…" : label}
      </button>
      {state && !state.ok ? <small className="err" role="alert">{state.error}</small> : null}
    </form>
  );
}

// The owner adds a staff login; the temporary password is shown once, like IssueLogin.
export function StaffForm() {
  const [state, action, pending] = useActionState<IssuedLogin | null, FormData>(createStaff, null);
  const [copied, setCopied] = useState(false);
  if (state?.ok) {
    return (
      <div className="issued" role="status">
        <p>Login <b>{state.login}</b></p>
        <p>Password <code>{state.password}</code>{" "}
          <button type="button" className="ulink" onClick={() => navigator.clipboard?.writeText(state.password).then(() => setCopied(true), () => undefined)}>{copied ? "Copied" : "Copy"}</button>
        </p>
        <small>{state.note} It is not shown again.</small>
      </div>
    );
  }
  return (
    <form action={action} className="form staff-form">
      <div className="field-grid">
        <div className="fld"><label htmlFor="staff-name">Name</label><input id="staff-name" name="name" className="plain-in" required minLength={2} maxLength={60} autoComplete="off" /></div>
        <div className="fld"><label htmlFor="staff-email">Email</label><input id="staff-email" name="email" type="email" className="plain-in" required maxLength={120} autoComplete="off" /></div>
      </div>
      <button type="submit" className="btn btn-p" disabled={pending} aria-busy={pending}>
        {pending ? <span className="spinner" aria-hidden="true" /> : null}
        {pending ? "Adding…" : "Add staff login"}
      </button>
      {state && !state.ok ? <p className="desk-note bad" role="alert">{state.error}</p> : null}
    </form>
  );
}
