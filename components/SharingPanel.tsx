"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import MembersEditor, { type Member } from "@/components/MembersEditor";
import { Card, CardHeader } from "@/components/ui/Card";
import Select from "@/components/ui/Select";

export default function SharingPanel({ siteId, visibility, initialMembers }: { siteId: string; visibility: "private" | "shared"; initialMembers: Member[] }) {
  const [vis, setVis] = useState(visibility);
  const [members, setMembers] = useState<Member[] | null>(initialMembers);
  const [saving, setSaving] = useState(false);
  const router = useRouter();

  async function change(next: "private" | "shared") {
    setVis(next);
    setSaving(true);
    await fetch("/api/sites", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: siteId, visibility: next }) });
    setSaving(false);
    router.refresh();
  }

  return (
    <Card>
      <CardHeader title="Compartilhamento" description="Quem pode abrir este site. Para liberar vários de uma vez, compartilhe o workspace." />
      <div className="space-y-4 p-5">
        <Select value={vis} disabled={saving} onChange={(e) => change(e.target.value as "private" | "shared")} aria-label="Visibilidade" wrapperClassName="w-56">
          <option value="private">Privado (só eu)</option>
          <option value="shared">Compartilhado</option>
        </Select>
        {vis === "shared" && <MembersEditor endpoint={`/api/sites/${siteId}/access`} members={members} onChange={setMembers} />}
      </div>
    </Card>
  );
}
