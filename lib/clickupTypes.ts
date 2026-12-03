export interface ClickUpTask {
  id: string;
  name: string;
  url: string;
  status: string;
  statusColor: string | null;
  priority: string | null; // urgent | high | normal | low
  due: string | null; // YYYY-MM-DD
  list: string;
  workspace: string;
}
