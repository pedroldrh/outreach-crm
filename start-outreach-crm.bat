@echo off
cd /d C:\Users\pedro\outreach-crm
start "" powershell -NoExit -Command "cd C:\Users\pedro\outreach-crm; node server.js"
timeout /t 2 /nobreak >nul
start "" http://localhost:3000
