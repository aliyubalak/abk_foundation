# ABK Foundation | Private hosting guide

This package runs a standalone website with one administrator and individual coordinator logins. A new installation starts in private mode. It has no default password. You can host it privately for coordinators before opening the programme pages to students.

## What to request from a host

- One always-on Node.js 24 LTS service with built-in SQLite support, or a Linux container running the supplied Dockerfile. Use a single instance with a persistent local disk, a private server console and backups. Allow space for uploaded images and monitor disk use.
- HTTPS on a domain controlled by ABK Foundation. Use the bare domain or a single subdomain and redirect any aliases to it. The app runs at the root of the chosen host.
- A reverse proxy that accepts uploads of at least 15 MB, forwards the browser's Origin header unchanged and keeps the app port private. Disable shared response caching for pages, photos and APIs. Avoid logging request bodies, credentials and cookies.

A static website plan or an ephemeral filesystem cannot run this package reliably. Keep the package, source, setup file, database and backups outside any public file server. This repository excludes the private classroom photographs and all live records.

## Optional private records and photographs

A new installation works with the ABK crest. Use the administrator portal to upload approved photos, or transfer the original files before the first start.

1. Choose the protected data directory below. For a local run, it is the data folder inside the project. For a container, use the mounted volume.
2. From the private review package, copy the media folder to the data directory as media. Preserve the filenames and small versions. Copy server/snapshot.json to the same data directory as snapshot.json. Keep these files out of the public repository and Docker image.
3. Start the server. An empty database imports the records and complete photo pairs once. A populated database keeps existing edits. To migrate a populated installation from the original package, transfer its stopped data directory and place the original media folder inside that directory. For updates on an existing site, use the staff portal.

## Deploy using Node.js

1. Copy the extracted directory to a private application directory. Keep dist and static together. The server and browser code are prebuilt.
2. Create a separate persistent data directory accessible only to the service account. Set these environment variables in the host's service settings. Substitute the registered domain and the real data mount. Use a lowercase origin with no trailing slash or path.

```text
ABK_ORIGIN=https://your-domain.example
ABK_DATA_DIR=/var/lib/abk
ABK_PUBLIC=0
PORT=3210
```

3. Run the following as an unprivileged service account with automatic restart on failure. Keep the host-assigned PORT if your provider requires one.

```sh
node dist/server.cjs
```

4. Terminate TLS at the reverse proxy and forward the site to the HTTP service on 127.0.0.1 at the selected port. On a managed private network that requires the service to listen on all interfaces, set ABK_BIND_ALL=1 and restrict inbound connections to the HTTPS proxy. Use ABK_PROXY=1 only if that proxy overwrites X-Real-IP with the verified client address. Otherwise leave it off and sign-in attempts behind the proxy will share an IP limit. The health endpoint is /health.
5. Read setup-code.txt inside the private data directory from the hosting console. Open /setup over HTTPS, use that code and create the administrator login. The service removes the file when setup succeeds. Complete this step yourself. Anyone with server file access can recover the administrator account.

## Container option

The included Dockerfile uses the prebuilt files. Run the following on a host with Docker and a local HTTPS reverse proxy. Substitute the real domain. Configure the proxy as above. Reuse the same named volume for every upgrade.

```sh
docker build -t abk-foundation:1 .
docker run -d --name abk --restart unless-stopped \
  -p 127.0.0.1:3210:3210 -v abk-data:/app/data \
  -e ABK_ORIGIN=https://your-domain.example \
  -e ABK_PUBLIC=0 abk-foundation:1
```

Use the private console to read /app/data/setup-code.txt inside the container. A managed mount must be writable by the image's node user. Never expose the container image or its registry publicly.

## Verify the private installation

- Open the domain in a signed-out browser. After initial setup, visitors should see Staff sign-in. Open /portal as the owner, view the homepage, and check all 14 LGAs.
- In Coordinator accounts, create a trial user, then open /portal in a private window and change the temporary password. Check that the trial user can manage only the assigned LGA. Suspend that account and confirm access ends.
- Restart the service. Verify that the administrator, centre records and any saved changes remain. If setup unexpectedly returns, stop and check the persistent disk before creating another account.
- Use START-HERE.txt for the account workflow. Distribute real credentials only when the hosted portal is ready. Protect the administrator account and hosting console. Keep staff accounts individual.

## Backups and recovery

The database in ABK_DATA_DIR holds the website edits, new photos, account records and sessions. Any original review photos are in ABK_DATA_DIR/media. For a consistent offline backup, stop the service, back up the entire data directory and retain a copy of the matching release. Encrypt backups and test restoring to a separate private service. For automated live backups use a SQLite-aware backup service. Keep backups outside the site and limit access to them.

To move a local review to a fresh host, sign out, stop both copies and securely transfer the data directory with its permissions. Avoid overwriting an existing installation. A separate blank directory starts from the original programme snapshot. The installations do not synchronise.

To recover the administrator login, run the following with the same service account and ABK_DATA_DIR as the existing site.

```sh
node dist/server.cjs recover
```

For a container named abk, use `docker exec abk node dist/server.cjs recover`. Retrieve the new one-time setup code in the private console and immediately visit /setup to set new administrator details. Delete an unused recovery file to cancel recovery. The previous administrator sessions end when the new details are saved. For coordinator recovery use Reset password inside the portal.

## Optional public launch

Keep ABK_PUBLIC=0 throughout review. Before launch, confirm the centre details, public profiles, student totals and permission for every photo, including the original gallery. Remove unapproved photos from both display photos and updates. Check guardian permissions for students under 18. Obtain the foundation owner's approval.

Only after approval, set ABK_PUBLIC=1 and restart or redeploy with the same disk. This permits public reading of the programme pages and referenced photographs. Staff tools still require sign-in. Verify the directory, gallery, LGA pages and /portal while signed out. To restore private access, set ABK_PUBLIC=0 and restart. Previously downloaded copies cannot be withdrawn.

## Source and tests

Run `node --test test/access.mjs` from the extracted folder with Node 24. The test uses temporary data and a loopback port. It creates no permanent accounts. The source folders are app and server. To rebuild after changing source, use `npm ci`, `npm run check`, `npm run build` and `npm test`. Review and update dependencies before deployment and keep the host patched. Third-party notices are in dist and static/fonts.
