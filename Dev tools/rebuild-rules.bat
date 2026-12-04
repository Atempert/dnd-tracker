@echo off
rem Regenerates "App files\rules-data.js" from the cached wiki pages and the SRD data in this folder.
cd /d "%~dp0"
python -I build_rules.py "wiki-cache" "srd" "..\App files\rules-data.js"
pause
