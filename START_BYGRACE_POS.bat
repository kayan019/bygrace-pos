@echo off
title Bygrace Electronics Shop - POS Launcher
color 0B
echo ======================================================================
echo             BYGRACE ELECTRONICS SHOP - SALES POS SYSTEM               
echo ======================================================================
echo.
echo Launching Bygrace POS Web Application in your default browser...
echo.
echo Default Logins:
echo   [1] Manager (Full Access):          Username: admin  | PIN: 1234
echo   [2] Supervisor (Stock & Reports):   Username: david  | PIN: 2345
echo   [3] Salesperson 1 (Sales POS only): Username: john   | PIN: 3456
echo   [4] Salesperson 2 (Sales POS only): Username: mary   | PIN: 4567
echo.
echo Keyboard Shortcuts:
echo   - F2 : Focus Barcode Scanner / Item Search
echo   - F4 : Quick Checkout & Payment
echo   - ESC: Close any open modal
echo.
echo ======================================================================

start "" "%~dp0public\index.html"

echo Browser opened successfully. You can minimize this window.
pause
