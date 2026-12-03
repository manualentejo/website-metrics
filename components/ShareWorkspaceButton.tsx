"use client";

import { useState } from "react";
import { RiShareLine } from "@remixicon/react";
import MembersEditor, { type Member } from "@/components/MembersEditor";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";

/** Compartilha o workspace inteiro: a pessoa alcança todos os sites dele, como Leitor ou Editor. */
export default function ShareWorkspaceButton({ folder }: { folder: { id: string; name: string } }) {
  const [open, setOpen] = useState(false);
  const [members, setMembers] = useState<Member[] | null>(null);
  const endpoint = `/api/folders/${folder.id}/access`;

  async function openDialog() {
    setOpen(true);
    if (members !== null) return;
    const data = await fetch(endpoint).then((r) => r.json()).catch(() => null);
    setMembers(data?.members ?? []);
  }

  return (
    <>
      <Button variant="outline" onClick={openDialog}>
        <RiShareLine className="h-4 w-4" />
        Compartilhar
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={`Compartilhar ${folder.name}`}
        description="Vale para todos os sites deste workspace, inclusive os que entrarem depois."
        footer={<Button variant="outline" onClick={() => setOpen(false)}>Fechar</Button>}
      >
        <MembersEditor endpoint={endpoint} members={members} onChange={setMembers} />
      </Modal>
    </>
  );
}
