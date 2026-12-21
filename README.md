# Suryan Solar ERP & CRM

A solar operations workspace for managing leads, customers, site surveys, quotations, projects, inventory, installation, accounts, and service.

## Try the demo

The frontend demo runs without Firebase, MySQL, email credentials, or an API server.

```powershell
cd client
npm install
npm run dev
```

Open the Vite address shown in the terminal and choose **Explore demo workspace** on the sign-in page. Demo records are sample data stored in that browser; they are not saved to the SQL database and are not real customer records. Real accounts and live modules require the backend setup below.

## Run the backend locally

Requirements: Node.js 20 or newer and MySQL 8 / MariaDB.

1. Copy `server/server/.env.example` to `server/server/.env` and set a database URL for a database named `solar_erp_crm`.
2. In a terminal, run:

   ```powershell
   cd server/server
   npm install
   npx prisma generate
   npx prisma migrate deploy
   npm run dev
   ```

3. In another terminal, run the frontend commands above. Optional Firebase, email, and other provider credentials belong in ignored local environment files. Never commit `.env` or `.env.local` files.

The demo button works without these services. Creating a company account, persistent SQL records, Firebase sign-in, email receipts, and connected integrations need their respective local configuration.

## Create a Super Admin

After applying migrations and starting the backend, promote an existing, active account from an interactive terminal in `server/server`:

```powershell
npm run superadmin:promote -- --email admin@example.com --tenant workspace-slug
```

The command displays the matching account and workspace and requires you to type the exact confirmation phrase before changing the role. Sign out and sign back in afterward to open the platform console. Super Admin access cannot be granted from the web UI; keep provider credentials in server environment variables or a secret manager, not in the console.

## Role-specific access

The **company owner** controls project visibility from **Settings → Permissions**. Owners and **Project Managers** can view and update projects, including project budgets and costs. The owner can grant an employee the **Projects → View** permission; this is read-only access, hides financial fields, and does not allow project creation, stage changes, project-linked expenses, or project document uploads/deletion. Project-linked document downloads are available only to employees with project view access. Project access is enforced by the API, not only by the navigation menu. Employees may need to sign out and back in for the Projects menu to refresh after an access change.

Assign **Project Manager** for project delivery, procurement, inventory, installation and document workflows. Assign **Surveyor** for a field-only workspace: customer-site selection and survey capture, with product pricing, financial records and documents blocked by the API as well as hidden from navigation. These restrictions cannot be lifted with a tenant permission override. **Super Admin** manages platform-level administration and cannot grant tenant project access.

## GitHub Pages demo

The repository includes an Actions workflow that builds and deploys the frontend demo when `main` is pushed. In the repository, open **Settings → Pages** and set the source to **GitHub Actions**. The static demo does not contain backend or provider secrets; do not add production credentials to GitHub Pages.

## Project layout

- `client/` — React, Vite, and TypeScript interface
- `server/` — Express API, Prisma schema, and SQL migrations
- `HANDOVER.md` — deployment and ownership handover notes
- `INTEGRATIONS.md` — optional provider setup
- `PRIVACY_REVIEW.md` — privacy and launch review notes

## Important for production

Use a private server and SQL database, HTTPS, restricted credentials, private document storage, access-controlled backups, and reviewed company policies. The public demo is for exploration only and does not provide production authentication or backend persistence.
