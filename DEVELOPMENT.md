# ABK Foundation

The website covers the JAMB UTME tutorial programme across Zamfara State’s 14 LGAs. It includes a centre directory with enrolment totals, tutor and coordinator profiles, subject filters, photo galleries and a staff portal.

## Start a private review

Use Node.js 24 LTS or newer. From the repository root, run the prebuilt application.

```sh
node dist/server.cjs
```

Open [the staff portal](http://127.0.0.1:3210/portal). The first start writes a one-time code to `data/setup-code.txt`. Use it to create the administrator. Windows users can open `START-WINDOWS.cmd`. See [the administrator guide](START-HERE.txt) for account creation and centre management.

A clean checkout starts with the ABK logo. The private media, centre records, login accounts and database stay on the host. [Hosting instructions](HOSTING.md) cover adding the original review material, deployment over HTTPS, backups and recovery. Public reading stays disabled by default.

## Development

- `app/` contains the React pages, public directory, shared model, forms and styles.
- `server/` handles access control, photo validation, edits and SQLite storage.
- `static/` contains the ABK crest and locally served fonts.
- `dist/` contains the prebuilt release to support the Windows launcher and container. Rebuild it after changing the source.

```sh
npm ci
npm run check
npm run build
npm test
```

The integration test uses only a temporary database, sample profiles, the logo and a test image. It checks the private and public views, first login, coordinator permissions, account recovery, centre totals, image uploads and a clean checkout.
