# Upload only an inspected private build to a fresh release directory.
# No remote files are removed and no server configuration is changed.
[CmdletBinding(SupportsShouldProcess)]
param(
  [Parameter(Mandatory)][ValidatePattern('^[A-Za-z0-9_][A-Za-z0-9._-]*@[A-Za-z0-9][A-Za-z0-9.-]*$')][string]$Server,
  [Parameter(Mandatory)][ValidatePattern('^/[a-zA-Z0-9_-]+(/[a-zA-Z0-9_-]+)*$')][string]$Parent
)
$ErrorActionPreference = 'Stop'
$dist = Join-Path (Split-Path -Parent $PSScriptRoot) 'dist'
$index = Get-Content -LiteralPath (Join-Path $dist 'index.html') -Raw -Encoding UTF8
if ($index -notmatch '<meta name="gift-file" content="memories-([a-f0-9]{16})\.bin">') {
  throw 'Only a successful private build may be uploaded.'
}
$id = $Matches[1]
$files = @('index.html','NOTICE.txt',"memories-$id.bin")
foreach ($match in [regex]::Matches($index,'(?:src|href)="\./(assets/index-[\w-]+\.(js|css))"')) {
  $files += $match.Groups[1].Value
}
if ($files.Count -ne 5) { throw 'Unexpected files in build.' }
foreach ($i in 1..9) { $files += @("photo-$id-$i.bin", "frame-$id-$i.bin") }
foreach ($name in $files) {
  $item = Get-Item -LiteralPath (Join-Path $dist $name)
  if ($item.LinkType -or $item.PSIsContainer) { throw 'Unexpected file type.' }
}
$release = "$Parent/release-$id"
if ($PSCmdlet.ShouldProcess("$Server $release", 'Create directory and upload private site via SSH/SCP')) {
  & ssh $Server "mkdir -p $Parent && mkdir $release && mkdir $release/assets"
  if ($LASTEXITCODE -ne 0) { throw 'Cannot create fresh release directory.' }
  foreach ($name in $files) {
    & scp (Join-Path $dist $name) "${Server}:$release/$name"
    if ($LASTEXITCODE -ne 0) { throw "Upload failed: $name" }
  }
  Write-Output "Uploaded. Caddy root: $release"
  Write-Output "Use the local private/link-$id.txt suffix for this build."
}
