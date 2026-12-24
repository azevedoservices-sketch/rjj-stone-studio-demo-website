import config from "@payload-config";
import { generatePageMetadata, RootPage } from "@payloadcms/next/views";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasDatabase } from "@/cms/load";
import { importMap } from "../importMap.js";

type Args = { params: Promise<{ segments: string[] }>; searchParams: Promise<{ [key: string]: string | string[] }> };
export const dynamic = "force-dynamic";
export const generateMetadata = async ({ params, searchParams }: Args): Promise<Metadata> => (hasDatabase() ? generatePageMetadata({ config, params, searchParams }) : {});
export default function Page({ params, searchParams }: Args) {
  if (!hasDatabase()) notFound();
  return RootPage({ config, params, searchParams, importMap });
}
