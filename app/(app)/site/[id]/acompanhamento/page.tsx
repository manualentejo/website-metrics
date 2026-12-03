import SiteWorkspace, { requireSite } from "@/components/site/SiteWorkspace";
import TrackBoard from "@/components/track/TrackBoard";
import { getDevice } from "@/lib/device";
import { loadInventory } from "@/lib/inventory";
import { canEditSite } from "@/lib/roles";
import { getBoard } from "@/lib/tracking";

export const dynamic = "force-dynamic";

export default async function SiteTrackingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { viewer } = await requireSite(id);
  const [cards, canEdit, inventory, device] = await Promise.all([getBoard(id), canEditSite(viewer, id), loadInventory(viewer), getDevice()]);
  const row = inventory.rows.find((r) => r.id === id);
  const health = row?.url ? { performance: row.m[device].p.v, seo: row.m[device].s.v, geo: row.geo } : null;

  return (
    <SiteWorkspace siteId={id} tab="tracking">
      <TrackBoard siteId={id} initial={cards} canEdit={canEdit} me={viewer.email} isOwner={viewer.owner} health={health} />
    </SiteWorkspace>
  );
}
