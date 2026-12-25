# Putting RJJ v15 on Cloudflare

Not deployed yet. The full customer and owner flow passed on Cloudflare's local engine (`wrangler dev`).
Run everything from this folder with Node 24, Python 3 and `npx wrangler@4.177.0`.

## 1. Once per account

```sh
npx wrangler@4.177.0 login
npx wrangler@4.177.0 d1 create rjj                # copy database_id into wrangler.jsonc
npx wrangler@4.177.0 r2 bucket create rjj-slabs   # R2 must first be enabled in the dashboard
npx wrangler@4.177.0 d1 migrations apply rjj --remote
```

To start without slab photos, remove `r2_buckets` from `wrangler.jsonc`. The desk then says photo storage is unavailable.

## 2. Publish, then set the secrets

```sh
npm run build && npm test
npx wrangler@4.177.0 deploy
npx wrangler@4.177.0 secret put STONE_RATE_SALT   # openssl rand -hex 32
npx wrangler@4.177.0 secret put RJJ_OWNER_KEY     # openssl rand -base64 24
```

Until both are set, owner sign-in is closed. Keep the owner key in a password manager. Never put either value in a file
here: this repository is public. To revoke access, set a new `RJJ_OWNER_KEY`; every device is signed out.
Changing `STONE_RATE_SALT` also signs everyone out.

The `workers.dev` address is public to anyone who has it. "Private preview" and noindex do not restrict access.
To limit it to chosen people while testing, turn on Cloudflare Access for that address.

## 3. Check the live address

- [ ] Home, Stone Studio Pro and `/operations.html` load on a real iPhone and Android phone.
- [ ] A fictional request appears on the desk, and its tracking link shows the saved progress.
- [ ] A slab photo uploads and appears in the showroom. Marking the slab Sold removes it.
- [ ] A wrong key is refused, and Sign out returns to the sign-in form.
- [ ] `curl -H 'oai-authenticated-user-id: x' -H 'oai-authenticated-user-email: x' ADDRESS/api/rjj/owner` returns 403.
- [ ] "See it in your room" opens on an iPhone.

## 4. Before RJJ goes public

- [ ] Move any real requests and slabs from the current site. They are not in this copy.
- [ ] Replace the `chatgpt.site` addresses in `web/index.html` with RJJ's domain and add a canonical link.
- [ ] Remove "Private preview" and noindex from the pages and from `worker/routes.js`.
- [ ] Decide who watches the desk. There are no email or text alerts for new requests, only alerts in an open desk tab.
- [ ] AI room images stay off (`STONE_AI_MODE`). Turning them on needs an AI token and has a usage cost.
- [ ] Have RJJ approve the content.

## Undo

`npx wrangler@4.177.0 rollback` restores the previous published version. It does not undo database changes.
