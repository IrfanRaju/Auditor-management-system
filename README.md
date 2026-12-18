# Auditor Management System

A full-stack starter system for managing workers, daily auditor assignments, admin-entered scanning reports, and WhatsApp notifications.

## Stack
- Frontend: React, Vite, Tailwind CSS, Lucide React, Recharts
- Backend: Node.js, Express, MongoDB/Mongoose, JWT, bcrypt
- Notifications: Meta WhatsApp Cloud API (individual recipient notifications)

## Requirements
- Node.js 20+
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
5. Start both apps:
   ```powershell
   npm run dev
   ```
6. Open `http://localhost:5173`.

The server runs on `http://localhost:5000`.

## Theme preferences
Choose **Light**, **Dark**, or **Auto** from the theme selector. The choice is saved in this browser; Auto follows the operating system's appearance preference.

## First admin account
Register an account from the login screen using the **Create first admin** option. This endpoint only creates an admin if no user exists yet. After the first account exists, new accounts must be created by the Admin from Manage Workers.

## WhatsApp setup
In `server/.env`, configure:
- `WHATSAPP_TOKEN`
- `WHATSAPP_PHONE_NUMBER_ID` (Meta sender phone-number ID, not your personal phone number)
- `WHATSAPP_API_VERSION` (use the current version shown in your Meta developer dashboard)
- `WHATSAPP_RECIPIENT` (default: `923491059255`)

The supplied contact `03491059255` is normalized to `923491059255`. The system sends individual WhatsApp template messages when a template name is configured. For production, create and get approval for a WhatsApp template such as `auditor_assignment_update` with variables matching the message body, then set `WHATSAPP_TEMPLATE_NAME`. If template name is not configured, the service attempts a text message; Meta may reject free-form messages outside the customer-service window. The WhatsApp Groups API has eligibility and limitations; this starter does not pretend it can post to an ordinary existing WhatsApp group. Group delivery requires separate supported Meta Groups API access or an approved alternative.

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
- WhatsApp notification attempt on create/update/cancel
- Admin-entered daily scanning reports
- Auditor portal restricted to own assignments and reports
- Daily/weekly/monthly scanning totals
