import { notFound } from "next/navigation";
import Preview from "./preview";
export const dynamic = "force-dynamic";
export const metadata = { title: "Design preview" };
export default function DesignPreviewPage() {
  if (process.env.NODE_ENV === "production" || process.env.PACECLUB_UI_PREVIEW !== "true") notFound();
  return <Preview />;
}
