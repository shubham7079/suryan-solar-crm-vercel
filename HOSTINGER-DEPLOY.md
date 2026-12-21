# Deploy Suryan Solar CRM with GitHub

## 1. Put the clean folder on GitHub

Create an empty private repository on GitHub called `suryan-solar-crm`. Do not add a README during creation.

Open PowerShell in the prepared `Hostinger-GitHub` folder. Run these commands one at a time. Replace the example GitHub URL with the URL shown by GitHub.

```powershell
git init -b main
git add .
git commit -m "Prepare Solar CRM for Hostinger"
git remote add origin https://github.com/YOUR-NAME/suryan-solar-crm.git
git push -u origin main
```

The folder contains source code and migrations. Your local database, environment files and uploaded documents are excluded.

## 2. Create the Hostinger web app

1. Open Hostinger hPanel and go to Websites.
2. Select Create site, then Web App.
3. Choose your domain.
4. Select Import your Git repository and connect GitHub.
5. Select `suryan-solar-crm` and the `main` branch.
6. Use the build settings below.

| Setting | Value |
| --- | --- |
| Framework preset | Other |
| Runtime | Node.js |
| Node version | 22 |
| Root directory | . |
| Package manager | npm |
| Build command | `npm run build` |
| Entry file | `server.js` |

Leave the output directory blank for the Node server. If a start command is offered, use `npm start`.

## 3. Add MySQL

Create or assign a Hostinger MySQL database from the web app's Databases page. Hostinger can add `DATABASE_URL` automatically. Add `NODE_ENV=production` and `CLIENT_URL=https://YOUR-DOMAIN` in the app's environment variables, replacing the domain with yours.

For Firebase features, supply the existing public `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID` and `VITE_FIREBASE_APP_ID` values before building. Set the matching `FIREBASE_API_KEY` server value if using Firebase sign-in. The `VITE_` values are built into the browser app. Leave `VITE_API_URL` unset for the combined deployment.

Add the actual business and privacy contact values from `client/.env.example` as well. Optional integrations have their own settings in `server/server/.env.example`.

## 4. Choose your database path

For a fresh empty database, run `npm run migrate` from the deployed repository root in the app environment. If no terminal is available, ask Hostinger support to run it. It creates the tables.

For your existing local database, first export and import the SQL dump into the empty Hostinger database. Include the Prisma migration history. Confirm the imported schema matches this version before running any pending migrations. Keep a backup of existing data.

## 5. Check the app

Open your domain, then visit `https://YOUR-DOMAIN/api/health/database`. A successful response confirms the database connection. Create a test lead in the real workspace and check it remains after refreshing.

Uploaded documents live separately from MySQL. Confirm persistent storage or a document transfer plan before using real uploads. Managed app redeployments can replace application files.

Hostinger's current instructions are at [Node.js deployment](https://www.hostinger.com/support/how-to-deploy-a-nodejs-website-in-hostinger/) and [MySQL connection](https://www.hostinger.com/support/connecting-a-hostinger-mysql-database-to-a-node-js-application/).
