# ABK Foundation programme update

## Administrator guide

After deployment, sign in at [Staff portal](https://abkfoundations.org/portal) using your existing ABK administrator account. Choose **Programmes & impact**.

### Enter a sponsorship year

The archive starts with 2024, 2025 and 2026. It shows that ABK sponsored students in these years. Recipient details, scores, totals and scholarship conditions start blank. No application form opens by default.

1. In **Annual impact**, select a year and choose **Edit year & publication**. Confirm the UTME exam year and minimum score, award criteria and prize separately from scholarship eligibility, costs, duration, renewal and selection. Leave anything unconfirmed blank. **Add year** starts an unlisted draft.
2. In **Beneficiaries**, search by name or private reference. Use **Add beneficiary** once per student. Assign a stable private reference, such as ABK-001. The same student can receive several kinds of support. Do not enter registration numbers or contact details.
3. Under **UTME awards** or **Scholarships**, choose the year and add an entry. Use **Continuing scholarship** for a renewal. The support year, exam year and academic session are separate. Check records against your source documents before ticking the verification box.
4. A verified entry can count anonymously. For public recognition, enter only the approved public name or story and choose any other permitted fields. Confirm permission, including guardian approval for minors. To withdraw permission, untick the permission box and save. Remove any corresponding gallery photos and related posts separately.
5. Review the verified counts in **Annual impact**. Select **Edit year & publication**, list the year and approve each completed category. Publishing an empty category confirms zero. Unchecked categories show no totals or recipient details. Changes to the list of recipients hide the affected category until you review it. Editing public details on an already approved record can update the website immediately.
6. Check the year as a visitor. A person who received both an award and a scholarship counts once in that year’s individual total. Someone sponsored over three years counts once in the overall total. Overall figures appear only after both categories have been confirmed for every listed year.

### Mentoring, applications and photos

- Use **Mentoring** to publish the introduction, approved mentor information and session dates.
- For direct selection, leave the scholarship application link and dates empty. If ABK accepts applications, enter an approved HTTPS form link and both dates. The link appears during those dates in Nigerian time. The form provider handles applications. ABK’s website does not collect application documents.
- **Gallery** displays albums from updates. Choose **Add photo update**, select a programme and add approved images and descriptions. **Edit album** opens the original post. Changes apply to the post and gallery. Use **Website content** for the homepage slideshow, site text, tutorial centres and staff profiles.
- **Coordinator accounts** still grants sign-in access to one LGA. Coordinator logins and public profiles remain separate. Only the administrator can view the beneficiary register.

## Existing installation

The update introduces one SQLite table in the existing database on first start. It keeps the previous homepage photos, centre and account records. It replaces only exact matches for the original stock heading, introduction and about text with the new defaults. If you already customised those fields, review them under **Website content**. Protect backup copies as private student records.

Public routes include /tutorials, /mentoring, /awards, /scholarships, /impact and /gallery. Existing centre pages, /team, /updates and /portal are retained. Add a year query such as /impact?year=2025 to open a specific listed year.
