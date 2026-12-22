# Run only in the reviewed local Git checkout. Uses the signed-in GitHub CLI identity.
[CmdletBinding(SupportsShouldProcess)]
param()
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
$owner = 'Hjb1996'
$repo = "$owner/christmas-eve"
$url = "https://github.com/$repo.git"
$cli = Get-Command gh -ErrorAction SilentlyContinue
if ($cli) { $gh = $cli.Source }
elseif (Test-Path -LiteralPath '.cache/github-tools/gh/bin/gh.exe') {
  $gh = (Resolve-Path -LiteralPath '.cache/github-tools/gh/bin/gh.exe').Path
} else { throw 'Install GitHub CLI (gh) first.' }
if ((git branch --show-current) -ne 'main') { throw 'Expected the main branch in a Git checkout.' }
if (git status --porcelain) { throw 'Review and commit local changes first.' }
$bad = git ls-files | Where-Object {
  $_ -match '^(private|\.cache|dist|node_modules)/|^photos/(?!\.gitkeep$)|\.(jpe?g|jgp|png|webp|pem|key|bin|zip)$'
}
if ($bad) { throw 'Unexpected private or generated files are tracked. Review git ls-files.' }
$origin = git remote | Where-Object { $_ -eq 'origin' }
if ($origin -and (git remote get-url --push origin) -ne $url) { throw 'Different origin detected. Stopping.' }
if (-not $PSCmdlet.ShouldProcess($repo, 'Create private GitHub repository if needed and push main')) { return }
$login = & $gh api user --jq .login
if ($LASTEXITCODE -ne 0 -or $login -ne $owner) { throw 'Sign in as Hjb1996 with gh auth login --web first.' }
if (-not $origin) {
  & $gh repo create $repo --private --description 'Christmas Eve | Nine memories and a New Year card'
  if ($LASTEXITCODE -ne 0) { throw 'Creation failed. An existing repository was not modified.' }
  git remote add origin $url
  if ($LASTEXITCODE -ne 0) { throw 'Could not add origin.' }
}
$identity = & $gh api "repos/$repo" --jq 'select(.private == true) | .full_name'
if ($LASTEXITCODE -ne 0 -or $identity -ne $repo) { throw 'Private repository identity check failed.' }
$env:PATH = (Split-Path $gh) + ';' + $env:PATH
$env:GIT_TERMINAL_PROMPT = '0'
git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push -u origin main
if ($LASTEXITCODE -ne 0) { throw 'Push failed. No force push attempted.' }
$remoteSha = & $gh api "repos/$repo/commits/main" --jq .sha
if ($LASTEXITCODE -ne 0 -or $remoteSha -ne (git rev-parse HEAD)) { throw 'Remote verification failed.' }
Write-Output "Verified private repository https://github.com/$repo at $remoteSha"
