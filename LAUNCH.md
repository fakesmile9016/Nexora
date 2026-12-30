# Nexora CRM — Zoho Catalyst AppSail launch

Yeh guide current Nexora CRM project ko Zoho Catalyst AppSail par deploy karne ke liye hai.

## 1. Project files

Project folder mein yeh files rehni chahiye:

```text
server.mjs        auth.mjs          index.html
database.mjs      supabase.crt
package.json      package-lock.json
login.html        admin.html        app.css
home.html         brand.svg         apps.js
workspace.js      workspace.css     documents.js
portal.html       portal.js         demo.js
ledger.js         dashboard.js
pos.js            pos.css           resources.mjs
college.js        staff.js          access.mjs
security.mjs      admin-tools.mjs   toolkit.js       backup.mjs
trend-agent/guide.mjs                nexora-logo.png
security.mjs      admin-tools.mjs   toolkit.js
trend-agent/guide.mjs
chat.js           chat.css          chat-gateway.mjs
Nexora-Sample-Invoice.pdf
app.webmanifest   sw.js             icon-192.png
icon-512.png      Dockerfile
```

`khata.sqlite`, `.env` aur kisi bhi secret ko image mein copy mat karein.

### Local POS & Nexora AI

Node 24 par `npm ci` ke baad VS Code mein **Nexora AI Agent** aur **Nexora Local SQLite** tasks start karein.
Alternatively, alag terminals mein `node trend-agent/server.mjs` aur `node server.mjs --local-sqlite` run karein (CRM ke liye PORT=4177 set karein).
Demo: http://127.0.0.1:4177/demo#pos — 100002 + Enter do baar scan karein. Demo refresh par reset hota hai.
USB scanner ko keyboard mode aur Enter suffix par rakhein. Camera ke liye localhost ya HTTPS use karein.
Live workspace mein payment receive hone ke baad hi confirm karein. Card / UPI ka automatic payment capture nahi hota.
Print ke liye printer dialog mein 80 mm paper aur headers/footers off karein, ya preview mein A4 PDF select karein.

Nexora AI alag service hai. Agent ki [.env.example](trend-agent/.env.example) ko usi directory mein `.env` bana kar
`TREND_GEMINI_KEY` set karein aur agent restart karein. Key ke bina sirf Nexora help answers milenge.
General questions model API par bheje jaate hain aur usage charge ho sakta hai. Browser ya CRM mein model key na rakhein.
Public deployment mein agent ko alag HTTPS service par run karein, CRM mein `TREND_AGENT_URL` uska origin rakhein
aur dono processes mein same private `TREND_AGENT_TOKEN` set karein. Network listener ke liye agent ka `TREND_HOST` set karein.
Model access share karne se pehle budget aur traffic limits configure karein.
Custom agent contract: bearer token ke saath `GET /health` → `{"mode":"ai"}`, aur
`POST /v1/chat` JSON `{"message":"Hello","history":[]}` → `{"mode":"ai","reply":"Hello!"}`.
History mein 0–4 user/assistant pairs (role, content) hote hain. CRM records automatically share nahi hote.

## 2. Zoho Catalyst project

1. [Catalyst Console](https://console.catalyst.zoho.in/) kholein.
2. **Create Project** → project name `Nexora CRM`.
3. Project ke andar **AppSail** service banayein.
4. Region/data center apne customers ke paas choose karein.

CLI login aur project link:

```powershell
npm install -g zcatalyst-cli
catalyst login
catalyst project:use <PROJECT_ID>
```

## 3. Docker image build

Docker Desktop start karke project folder mein chalayein:

```powershell
docker build --platform linux/amd64 -t <DOCKER_USER>/nexora-crm:1.0.0 .
docker login
docker push <DOCKER_USER>/nexora-crm:1.0.0
```

AppSail custom runtime deploy command:

```powershell
catalyst deploy appsail `
  --name nexora-crm `
  --source <DOCKER_USER>/nexora-crm:1.0.0 `
  --command "node server.mjs" `
  --port 9000
```

Catalyst AppSail port environment variable automatically provide karega. Code `X_ZOHO_CATALYST_LISTEN_PORT` par `0.0.0.0` listen karta hai.

## 4. AppSail environment variables

AppSail → Configuration → Environment Variables mein yeh set karein:

```text
PUBLIC_ORIGIN=https://<YOUR_APPSAIL_DOMAIN>
DATABASE_URL=<private Supabase PostgreSQL URI>
ADMIN_EMAIL=your-admin-email@example.com
ADMIN_PASSWORD=<minimum-12-character-private-password>
```

`ADMIN_PASSWORD` ko kabhi Git, screenshot ya chat mein mat daalein.

## 5. Google login (optional)

Google Cloud Console mein OAuth Web Client banayein. Exact redirect URI set karein:

```text
https://<YOUR_APPSAIL_DOMAIN>/auth/google/callback
```

Phir AppSail variables set karein:

```text
GOOGLE_CLIENT_ID=<client-id>
GOOGLE_CLIENT_SECRET=<client-secret>
```

## Email OTP

Set SMTP_USER to the sending Gmail address and SMTP_PASS to its Google App Password
in private server settings. OTP_FROM_EMAIL defaults to SMTP_USER. Defaults:
smtp.gmail.com, port 587, STARTTLS. Restart after changing settings.
Codes and limits are per process: use one instance until moved to shared storage.

## 6. Mobile OTP (optional)

Twilio Verify service banakar yeh variables set karein:

```text
TWILIO_ACCOUNT_SID=<account-sid>
TWILIO_AUTH_TOKEN=<auth-token>
TWILIO_VERIFY_SERVICE_SID=<verify-service-sid>
```

India number ko `+919876543210` format mein test karein.

## 7. Launch smoke test

Public URL milne ke baad:

1. `/login` kholein.
2. Naya email/password account banayein.
3. Customer → multi-item quotation → bill → partial payment flow test karein.
4. Customer khata mein remaining due aur WhatsApp reminder check karein.
5. `/admin` par admin login karke account list dekhein.
6. Owner se Viewer staff banayein; Viewer ke liye save action reject hona chahiye.
7. Do alag business accounts bana kar check karein ki data cross-account visible nahi hai.
8. Google aur OTP ko tabhi advertise karein jab real credentials ke saath successful test ho.

## Important production note

Treat forwarded development ports as public. Use test records only; restrict the tunnel
to authorised testers and do not expose the agent port. Configure PUBLIC_ORIGIN to the
exact HTTPS site origin for production. Keep admin credentials in deployment secrets.
The login rate limits are process-local and use the connection address; a proxy can
share one address between users. Apply external throttling at the trusted ingress
before scaling out. The form honeypot and rate limits do not replace a managed bot filter.

Super Admin → Business accounts → Restore points lists the latest 30 snapshots
per company in the same database. A workspace write saves the previous records in
the same transaction. Use Backup to capture the current version before changes.
Restore replaces the business records, saves a safety copy, and signs out the
company's sessions. It does not roll back credentials, access grants or support
messages. Verify balances and staff permissions after restoring older data. Account and workspace
backups are distinct: keep independent database backups and test full recovery
in a separate environment. A snapshot cannot recover a lost database.

Existing unrestricted staff keep all apps until an owner selects narrower permissions
under Company admin → Staff. Reports include invoice details. Payroll includes staff
names. The access log is owner-only. Preview changes do not create accounts.

AppSail requires DATABASE_URL. Store it only in server secrets. The backend creates
accounts, sessions and identities in the nexora schema. Local SQLite data is not
imported automatically. For local SQLite development leave DATABASE_URL empty.
Keep supabase.crt (public Supabase CA) with the server for verified direct TLS.
Before launch, test backups and restore, and verify tenant isolation. Keep one
instance while OTPs, OAuth states and admin sessions are stored in memory.

## Local verification

### Encrypted database recovery (separate from workspace snapshots)

The default local SQLite task saves an encrypted archive at startup and every
24 hours while running, under %LOCALAPPDATA%/Nexora/backups. The first run
creates a random key under %LOCALAPPDATA%/Nexora/keys/backup.key. Store a copy
of that key separately in a password manager. Losing it makes recovery impossible.
For custom database paths and production, set BACKUP_DIR to a dedicated private
directory outside the app. Use a persistent volume when running in a container.

For remote copies configure BACKUP_URL (private HTTPS directory with PUT and GET
support), BACKUP_TOKEN (Bearer credential), and BACKUP_KEY (32 random bytes
encoded as base64). Use the original local key to preserve access to earlier
archives. Set storage-side retention and restrict access. Never commit these secrets.
Restart and check Super Admin → Backups. Verified means a test SQLite restore
passed and, when remote storage is enabled, the downloaded bytes matched the
verified archive. Only the latest 30 local archives are retained. Remote retention
is controlled separately by the storage provider. A local copy alone is not off-site.

Recovery drill: download an archive from the private store to an isolated machine.
Supply its BACKUP_KEY via the environment or a private environment file.
Run `node --env-file=.env backup.mjs archive.nx recovered.sqlite` with a NEW
output path. Existing files are never overwritten. This restores application
tables including account hashes, not active sessions. Verify the output in an
isolated local instance using KHATA_DB=recovered.sqlite and --local-sqlite.
For PostgreSQL this is a portable SQLite recovery copy, not a native database
dump. Keep provider-native disaster recovery enabled for PostgreSQL failover.

### Login recovery

Set SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS and OTP_FROM_EMAIL
for a verified sender. Use TLS on port 465 or STARTTLS on port 587. Restart.
Test Forgot password for both owner and staff addresses. Verify inbox delivery,
the five-minute OTP, previous-session revocation and new-password sign-in.
Codes are single-use, limited to five attempts, and separate from login codes.
The API supplies retryAfter on successful sends and Retry-After on rate limits.

```powershell
$env:PORT=4177
npm ci
node server.mjs --local-sqlite
```

Browser: `http://127.0.0.1:4177/home`

- `/demo`: temporary sample business, resets on reload.
- `/app`: overview with current balances, dated collections and customer follow-ups.
- `/app#apps`: searchable app launcher. `/app#reports`: summary and CSV exports
  for documents, outstanding amounts and overdue invoices.
- `/signup`: create a company head account. `/login` opens the company / staff sign-in.
- `/company`: owners manage business details and assign staff permissions under Staff ID.
- `/login?staff=1`: staff use credentials issued by their company owner.
- `/app#billing`: customers, quotations, invoices, payments and statements.
- Customer records are not logins. Leave ENABLE_LEGACY_PORTAL unset. Staff share
  View / PDF → Print / Save PDF privately. For complaints use Nexora AI → Track
  complaint with the original email and reference. No customer account is needed.
- `/admin`: separate platform administrator, not a company account.

The local flag uses SQLite even when `.env` contains a remote DATABASE_URL.
Local accounts and passwords are separate from Supabase. Use **Sign in** for
an existing local email or **Create account** with a new email for testing.
AppSail ignores the local flag.


