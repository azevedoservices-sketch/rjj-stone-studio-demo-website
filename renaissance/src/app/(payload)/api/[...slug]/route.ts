import config from "@payload-config";
import { REST_DELETE, REST_GET, REST_OPTIONS, REST_PATCH, REST_POST, REST_PUT } from "@payloadcms/next/routes";
import { hasDatabase } from "@/cms/load";

type Handler = ReturnType<typeof REST_GET>;
/** Without a database there is no API at all. */
const guard = (handler: Handler): Handler => async (request, args) => (hasDatabase() ? handler(request, args) : new Response("Not found", { status: 404 }));

export const GET = guard(REST_GET(config));
export const POST = guard(REST_POST(config));
export const DELETE = guard(REST_DELETE(config));
export const PATCH = guard(REST_PATCH(config));
export const PUT = guard(REST_PUT(config));
export const OPTIONS = guard(REST_OPTIONS(config));
