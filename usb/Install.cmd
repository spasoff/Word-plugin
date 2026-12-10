@echo off
chcp 65001 >nul
setlocal
title Цифри с думи - инсталиране

rem Copies manifest.xml to this user's profile and registers it with Word
rem (the same per-user registry key Word uses for its own add-in testing).
set "DEST=%LOCALAPPDATA%\CifriSDumi"
set "KEY=HKCU\Software\Microsoft\Office\16.0\WEF\Developer"

if not exist "%~dp0manifest.xml" (
  echo Не намирам manifest.xml до този файл.
  goto :fail
)

tasklist /fi "imagename eq WINWORD.EXE" 2>nul | find /i "WINWORD.EXE" >nul
if not errorlevel 1 (
  echo Word е отворен. Запазете документите си и затворете Word, после натиснете клавиш.
  pause >nul
)

if not exist "%DEST%" mkdir "%DEST%" || goto :fail
copy /Y "%~dp0manifest.xml" "%DEST%\manifest.xml" >nul || goto :fail
reg add "%KEY%" /v "df38cf77-2704-4706-9838-fb9e42994ede" /t REG_SZ /d "%DEST%\manifest.xml" /f >nul || goto :fail

rem Clear Word's add-in cache so a new version is picked up.
if exist "%LOCALAPPDATA%\Microsoft\Office\16.0\Wef" rd /s /q "%LOCALAPPDATA%\Microsoft\Office\16.0\Wef" 2>nul

echo.
echo  Готово! „Цифри с думи“ е инсталиран.
echo  Отворете Word: ще видите нов раздел „Цифри с думи“ в лентата горе.
echo  Флашката вече може да се извади.
echo.
pause
exit /b 0

:fail
echo.
echo  Инсталирането не успя. Снимайте този прозорец и го изпратете.
pause
exit /b 1
