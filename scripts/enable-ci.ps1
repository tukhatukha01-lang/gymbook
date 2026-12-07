# Активация CI (после получения scope workflow)
# Запуск: powershell -File scripts/enable-ci.ps1
$ErrorActionPreference = 'Stop'

$status = & gh auth status 2>&1 | Out-String
if ($status -notmatch 'workflow') {
  Write-Error 'У gh-токена нет scope workflow. Сначала выполни: gh auth refresh -h github.com -s workflow'
  exit 1
}

New-Item -ItemType Directory -Force .github/workflows | Out-Null
Copy-Item docs/ci.yml .github/workflows/ci.yml -Force

$git = 'C:\Program Files\Git\cmd\git.exe'
& $git add .github/workflows/ci.yml
& $git commit -m "CI: включить GitHub Actions (typecheck, unit+coverage, i18n, build+check, e2e)"
& $git push origin main
Write-Output 'CI добавлен. Прогон: gh run list --limit 3'
