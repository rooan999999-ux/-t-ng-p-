import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import Shell from "@/components/Shell";
import { FocusOverlay, TimerProvider } from "@/components/Timer";
import { getUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await getUser();
  if (!user) redirect("/login");
  return (
    <TimerProvider>
      <Shell user={{ id: user.id, name: user.name, email: user.email, role: user.role, avatar: user.avatar, xp: user.xp, grade: user.grade, theme: user.theme }}>{children}</Shell>
      <FocusOverlay />
    </TimerProvider>
  );
}
