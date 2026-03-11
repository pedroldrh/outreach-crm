# Outreach CRM

Small local web app for tracking finance outreach.

## Features

- Add and edit contacts by firm and person
- Track outreach dates, follow-up dates, resume status, and call requests
- Filter by status, text search, and follow-up state
- Export and import CSV
- Store data locally in the browser with no backend

## Run

1. Run `node server.js`
2. Open `http://localhost:3000`

Contacts are stored on disk in `data/contacts.json`.

## Quick Start

Double-click `start-outreach-crm.bat` to launch the server and open the app.

## Hosted Deploy

The deployed version is intended for Vercel and uses a private GitHub data repo via `api/contacts.js`.
That hosted path keeps the same contacts API and writes timestamped backups on every save.
If the server-side repo config is missing, the frontend falls back to browser-local storage so the hosted UI still works.
