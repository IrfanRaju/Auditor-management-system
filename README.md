# Auditor Management System

A full-stack starter system for managing workers, daily auditor assignments, admin-entered scanning reports, and WhatsApp notifications.

## Stack
- Frontend: React, Vite, Tailwind CSS, Lucide React, Recharts
- Backend: Node.js, Express, MongoDB/Mongoose, JWT, bcrypt
- Notifications: Meta WhatsApp Cloud API (individual recipient notifications)

## Requirements
- Node.js 20+
- Python 3.10+ (for the NLP service)
- MongoDB local instance or MongoDB Atlas connection string
- Meta WhatsApp Cloud API credentials to send real messages

## Setup (Windows PowerShell)
1. Extract this ZIP and open the project folder in VS Code.
2. Install root helper:
   ```powershell
   npm install
   ```
3. Install app dependencies:
   ```powershell
   npm run install:all
   ```
4. Copy `server/.env.example` to `server/.env` and fill in `MONGODB_URI` and `JWT_SECRET`.
5. Set up the NLP service once:
   ```powershell
   python -m venv nlp-service\.venv
   .\nlp-service\.venv\Scripts\python.exe -m pip install -r nlp-service\requirements.txt
   ```
6. Start the server, client, and NLP service:
   ```powershell
   npm run dev
   ```
7. Open `http://localhost:5173` and select **AI Assistant** from the admin navigation.

The server runs on `http://localhost:5000`. The NLP service runs on `http://127.0.0.1:8001`; its launcher automatically uses `nlp-service/.venv` without requiring environment activation. Set `NLP_SERVICE_URL` in `server/.env` if it runs elsewhere.

Vercel uses built-in NLP rules for assignment extraction and chat, so it does not need a separate Python service. Outside Vercel, the API can use the Python service when it is available and falls back to the same built-in rules if it is unavailable.

## Theme preferences
Choose **Light**, **Dark**, or **Auto** from the theme selector. The choice is saved in this browser; Auto follows the operating system's appearance preference.

## Admin login
A default admin is created automatically the first time the server connects to the database (only if no admin exists):

- Username: `admin`
- Password: `admin@123`

(You can override these with `ADMIN_USERNAME` / `ADMIN_PASSWORD` in `server/.env` before first start.)

**Change it after first login:** Admin → **Settings** → enter a new username and/or password (the current password is required). The default is never re-created once an admin exists, so your new login stays. New workers/auditors (with their own username + password) are created by the Admin in **Manage Workers**, where the admin can also reset an auditor's password.

## Auditor access (view only)
Auditors log in to a read-only portal showing their own details, assignments, and scanning progress (daily/weekly/monthly chart, history, assignment completion). The server blocks every create/update/delete route for the Auditor role, and auditors can only read their own records.

## WhatsApp setup
In `server/.env`, configure:
- `WHATSAPP_TOKEN`
- `WHATSAPP_PHONE_NUMBER_ID` (Meta sender phone-number ID, not your personal phone number)
- `WHATSAPP_API_VERSION` (use the current version shown in your Meta developer dashboard)
- `WHATSAPP_RECIPIENT` (default: `923491059255`)

The supplied contact `03491059255` is normalized to `923491059255`. The system sends individual WhatsApp template messages when a template name is configured. For production, create and get approval for a WhatsApp template such as `auditor_assignment_update` with variables matching the message body, then set `WHATSAPP_TEMPLATE_NAME`. If template name is not configured, the service attempts a text message; Meta may reject free-form messages outside the customer-service window. The WhatsApp Groups API has eligibility and limitations; this starter does not pretend it can post to an ordinary existing WhatsApp group. Group delivery requires separate supported Meta Groups API access or an approved alternative.

Assignment **create / update / cancel** automatically sends an individual WhatsApp message to the auditor's contact number (and to `WHATSAPP_RECIPIENT` if set). The result (sent / not sent + reason) is shown in the Assignments table. A failed WhatsApp send never blocks saving the assignment.

Admins can also generate assignment or scanning-report messages, edit them, or write a custom message in **WhatsApp Settings**. **Open in WhatsApp** opens a draft for the user to review and send.

## Deploy to Vercel
The repository includes Vercel configuration for the client and Express API. In Vercel, import the project using the folder containing the root `package.json` and `vercel.json`. Configure these server environment variables in the Vercel project:
- `MONGODB_URI`: a production MongoDB connection string (for example, MongoDB Atlas)
- `JWT_SECRET`: a strong, unique secret
- `CLIENT_URL`: the deployed application origin
- WhatsApp variables from the setup section, if real notifications are required

Configure MongoDB network access for the deployment, then deploy from the Vercel dashboard or CLI. Do not use the local MongoDB URI or commit `server/.env`.

## Security / production checklist
- Set a long random `JWT_SECRET`.
- Use HTTPS and secure deployment secrets.
- Restrict admin account creation after initial setup.
- Add password reset, audit logging, backups, rate limiting, and stronger validation before production.
- Obtain employee consent and protect personal contact details.

## Main features
- Admin and Auditor roles with protected API routes
- Worker CRUD and activation/deactivation
- Daily assignments with date, time, location, brand, and status
- Admin AI Assistant for natural-language assignment previews and MongoDB-backed assignment questions
- WhatsApp notification attempt on create/update/cancel
- Admin-entered daily scanning reports
- Separate scanning reports by date and brand, with date and brand filters
- Auditor portal restricted to own assignments and reports
- Daily/weekly/monthly scanning totals
