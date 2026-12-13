import { requirePageAccess } from "@/lib/auth/access";
import ParseForm from "./parse-form";

export default async function AdminParsePage() {
  await requirePageAccess("admin", "/admin/parse");
  return <ParseForm />;
}
