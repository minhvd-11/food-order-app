import { requirePageAccess } from "@/lib/auth/access";
import ManageStats from "./manage-stats";

// Each person's monthly meals and spend: admins only
export default async function AdminManagePage() {
  await requirePageAccess("admin", "/manage");
  return <ManageStats />;
}
