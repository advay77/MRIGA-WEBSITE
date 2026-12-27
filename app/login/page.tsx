import type { Metadata } from "next";
import { SiteFrame } from "@/components/site-frame";
import { LoginPanel } from "@/components/login-panel";
import { getSession } from "@/lib/auth";
import { safeNext } from "@/lib/validators";

export const metadata: Metadata = { title: "MRIGA — Customer Lounge Sign In" };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; tab?: string }> }) {
  const params = await searchParams;
  const session = await getSession();
  const role = session?.user.role;
  return (
    <SiteFrame>
      <LoginPanel
        audience="user"
        user={role === "MEMBER" ? { name: session!.user.name, role } : null}
        nextPath={safeNext(typeof params.next === "string" ? params.next : "")}
        startTab={params.tab === "up" ? "up" : "in"}
      />
      <LoginPanel
        audience="retailer"
        user={role === "RETAILER" ? { name: session!.user.name, role } : null}
        nextPath="/account"
        startTab="in"
      />
    </SiteFrame>
  );
}
