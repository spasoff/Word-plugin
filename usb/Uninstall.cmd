@echo off
chcp 65001 >nul
setlocal
title Цифри с думи - премахване
reg delete "HKCU\Software\Microsoft\Office\16.0\WEF\Developer" /v "df38cf77-2704-4706-9838-fb9e42994ede" /f >nul 2>&1
if exist "%LOCALAPPDATA%\CifriSDumi" rd /s /q "%LOCALAPPDATA%\CifriSDumi"
if exist "%LOCALAPPDATA%\Microsoft\Office\16.0\Wef" rd /s /q "%LOCALAPPDATA%\Microsoft\Office\16.0\Wef" 2>nul
echo.
echo  „Цифри с думи“ е премахнат. Рестартирайте Word.
echo.
pause
