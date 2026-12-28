# ABK Foundation · Private launch on Render

[Review the ABK deployment on Render](https://render.com/deploy?repo=https://github.com/aliyubalak/abk_foundation) · [Configuration](render.yaml) · [Staff instructions](START-HERE.txt)

Use this link **once**, for the first deployment. Opening the review page lets you check the resources and charges before you approve them. For later updates, open the existing service in the [Render Dashboard](https://dashboard.render.com/).

## 1. Review before paying

Choose the workspace controlled by ABK Foundation. Check that Render has loaded `aliyubalak/abk_foundation`, branch `main`, and compare the proposal with this table.

| Setting | Expected value |
| --- | --- |
| Web service | One Node.js 24 instance in Frankfurt, 0.5 CPU and 512 MB memory |
| Disk | One 5 GB persistent disk named `abk-data` mounted at `/var/data` |
| Private data | `ABK_DATA_DIR=/var/data/abk` |
| Website | `ABK_ORIGIN=https://abkfoundations.org` with no trailing slash |
| Review access | `ABK_PUBLIC=0` |
| Releases | Manual application deployments, health check at `/health` |

The [estimated monthly base cost](https://render.com/pricing) on a Hobby workspace is **US$8.25**. The web service costs US$7 and the disk costs US$1.25. Check the amount shown by Render, including any workspace charges, taxes and usage allowances, before approving the deployment.

The service has an internet address. During review, a visitor can see the initial setup or staff sign-in page. They need the private one-time code to create the owner account. Programme records and classroom photos require sign-in. The repository contains the crest and application code. Personal records, credentials and classroom photographs stay out of GitHub.

## 2. Connect the domain after the service is healthy

1. Wait for the build checks to pass and the service to show **Live**. Open the assigned Render address with `/health` at the end. Expect `{"status":"ready"}`. Copy the exact hostname ending in `.onrender.com` from the dashboard.
2. In the service's **Settings → Custom Domains**, check that `abkfoundations.org` and its `www` redirect appear. Add the root domain if necessary. Use the DNS targets Render displays.
3. When ready to change the domain, open **Domains → Domain portfolio → abkfoundations.org → DNS / Nameservers** in Hostinger. If another provider runs the nameservers, edit the records there instead. Save a copy of existing records first. Keep email settings, including MX, SPF, DKIM, DMARC and unrelated TXT records.

| Host | Type | Target |
| --- | --- | --- |
| `@` | ALIAS if supported | Exact Render hostname, without `https://` or a path |
| `@` | A, only if using this instead of ALIAS | `216.24.57.1` or the current address Render specifies |
| `www` | CNAME | Exact Render hostname, without `https://` or a path |

Use **one** root option. Replace conflicting parking or forwarding records and remove conflicting AAAA records for these two website hosts. Leave unrelated subdomains alone. If Render requests a verification TXT record, copy its exact name and value from the dashboard.

4. Return to Render, verify the domains and wait for HTTPS to work. Test [the health check](https://abkfoundations.org/health) and confirm [www](https://www.abkfoundations.org/) redirects to [the root domain](https://abkfoundations.org/). The app accepts sign-in and edits only from the configured HTTPS origin. Use the assigned Render address only to check service health.

[Hostinger DNS instructions](https://www.hostinger.com/support/1583249-how-to-manage-dns-records-at-hostinger/) · [Render DNS targets](https://render.com/docs/configure-other-dns) · [Domain verification](https://render.com/docs/custom-domains)

## 3. Create the owner account and invite coordinators

In the running service's private [Shell](https://render.com/docs/ssh), run this command yourself.

```sh
cat /var/data/abk/setup-code.txt
```

1. Enter the code at [Administrator setup](https://abkfoundations.org/setup). Choose your name, ABK username and a unique password of at least 15 characters. Keep the code and password private. The file disappears after setup.
2. In the [staff portal](https://abkfoundations.org/portal), choose **Coordinator accounts → Create account**. Give each person a username and assign their LGA. Share the temporary password separately and privately. It expires in 24 hours. Each coordinator sets their own password on first sign-in.
3. In **Website content**, add confirmed centres, counts, tutors and public coordinator profiles for the relevant LGAs. Staff logins and public profiles are separate. Each LGA supports multiple centres. Select **Homepage & foundation** to edit the main text and upload approved photos.
4. Test a coordinator login in a separate browser. Confirm that only their assigned LGA is editable. Sign out and check that the public page still asks for sign-in. Restart the service once and verify the records remain. If setup unexpectedly reappears, check the disk and data path before entering any more data.

A fresh deployment starts with all 14 LGAs and the five confirmed active LGAs. Add approved photographs through the portal. The private review copy and hosted copy do not synchronise. See [the hosting guide](HOSTING.md) for migration and account recovery.

## 4. Back up data and update the service

After setup, before every release and regularly during the programme, open the running service's Shell and run the following from the project directory.

```sh
node abk-backup.mjs
```

This is a **manual** backup. It creates a verified SQLite copy under `/var/data/abk/backups` containing accounts, password hashes, centre records and portal uploads. The copy excludes active sessions and sign-in attempts. Download it promptly to private encrypted storage using [Render's secure transfer instructions](https://render.com/docs/disks#scp). If you imported original media, also copy `/var/data/abk/media`. Keep the matching Git commit ID. Monitor free space on the 5 GB disk and remove obsolete server copies only after checking the external copies.

To test recovery, use an isolated, empty data directory with `ABK_PUBLIC=0`. Place the verified copy there as `foundation.sqlite` and include the matching `media` folder if applicable. Start the same release using that directory, sign in afresh and check centres, photos and permissions. Never overwrite a running database or combine the copy with old SQLite journal files. Keep the original directory for rollback.

The build checks the committed release in `dist` and runs both test suites with disposable data. After source edits, follow [the development guide](DEVELOPMENT.md) to rebuild and commit the updated release. Deploy the approved commit to the **existing service** with its original disk. A single disk-backed instance can briefly interrupt access during redeployment.

## 5. Open to students only after approval

Keep `ABK_PUBLIC=0` during review. Check names, contact information, centre addresses, student totals and permission for every photograph, including pictures of minors. Remove any unapproved material from the homepage and updates. After the foundation approves publication, change the value to `"1"` in the managed configuration, apply it to the existing service and verify the public pages while signed out. Staff editing must still require a login. Return the setting to `"0"` and redeploy to close public access again.
