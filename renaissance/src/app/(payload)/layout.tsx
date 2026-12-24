import config from "@payload-config";
import "@payloadcms/next/css";
import { handleServerFunctions, RootLayout } from "@payloadcms/next/layouts";
import { notFound } from "next/navigation";
import type { ServerFunctionClient } from "payload";
import { hasDatabase } from "@/cms/load";
import { importMap } from "./admin/importMap.js";

const serverFunction: ServerFunctionClient = async (args) => {
  "use server";
  return handleServerFunctions({ ...args, config, importMap });
};
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!hasDatabase()) notFound();
  return <RootLayout config={config} importMap={importMap} serverFunction={serverFunction}>{children}</RootLayout>;
}
