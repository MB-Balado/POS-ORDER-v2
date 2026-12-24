param(
    [int]$Port = 8787,
    [switch]$NoBrowser
)

$ErrorActionPreference = 'Stop'
$rootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$rootFull = [System.IO.Path]::GetFullPath($rootDir)
$dataDir = Join-Path $rootFull 'data'
$dbPath = Join-Path $dataDir 'pos-db.json'

if (-not (Test-Path $dataDir)) {
    New-Item -ItemType Directory -Path $dataDir -Force | Out-Null
}

$utf8NoBom = New-Object System.Text.UTF8Encoding($false)

$mimeTypes = @{
    '.html' = 'text/html; charset=utf-8'
    '.css'  = 'text/css; charset=utf-8'
    '.js'   = 'application/javascript; charset=utf-8'
    '.json' = 'application/json; charset=utf-8'
    '.svg'  = 'image/svg+xml'
    '.png'  = 'image/png'
    '.ico'  = 'image/x-icon'
}

function Send-Response {
    param(
        [System.Net.HttpListenerResponse]$Response,
        [int]$StatusCode,
        [byte[]]$Bytes,
        [string]$ContentType
    )
    $Response.StatusCode = $StatusCode
    $Response.ContentType = $ContentType
    $Response.Headers['Cache-Control'] = 'no-store'
    $Response.ContentLength64 = $Bytes.Length
    $Response.OutputStream.Write($Bytes, 0, $Bytes.Length)
    $Response.OutputStream.Close()
}

function Send-Json {
    param(
        [System.Net.HttpListenerResponse]$Response,
        [int]$StatusCode,
        [string]$JsonText
    )
    $bytes = $utf8NoBom.GetBytes($JsonText)
    Send-Response -Response $Response -StatusCode $StatusCode -Bytes $bytes -ContentType 'application/json; charset=utf-8'
}

$listener = New-Object System.Net.HttpListener
$prefix = "http://localhost:$Port/"
$listener.Prefixes.Add($prefix)

try {
    $listener.Start()
} catch {
    Write-Error "Gagal memulakan server pada $prefix : $($_.Exception.Message)"
    exit 1
}

Write-Host "POS Order Pro berjalan di $prefix" -ForegroundColor Green
Write-Host "Fail data disimpan di: $dbPath" -ForegroundColor Cyan
Write-Host "Tekan Ctrl+C untuk berhenti." -ForegroundColor DarkGray

if (-not $NoBrowser) {
    Start-Process $prefix | Out-Null
}

try {
    while ($listener.IsListening) {
        $context = $listener.GetContext()
        $request = $context.Request
        $response = $context.Response

        try {
            $rawPath = $request.Url.AbsolutePath
            $method = $request.HttpMethod.ToUpperInvariant()

            if ($rawPath -eq '/api/health' -and $method -eq 'GET') {
                $payload = @{
                    status = 'ok'
                    storage = 'file'
                    dbExists = (Test-Path $dbPath)
                    timestamp = (Get-Date).ToString('o')
                } | ConvertTo-Json -Compress
                Send-Json -Response $response -StatusCode 200 -JsonText $payload
                continue
            }

            if ($rawPath -eq '/api/state') {
                if ($method -eq 'GET') {
                    if (Test-Path $dbPath) {
                        $content = [System.IO.File]::ReadAllText($dbPath, $utf8NoBom)
                        if ([string]::IsNullOrWhiteSpace($content)) {
                            Send-Json -Response $response -StatusCode 200 -JsonText '{"initialized":false}'
                        } else {
                            Send-Json -Response $response -StatusCode 200 -JsonText $content
                        }
                    } else {
                        Send-Json -Response $response -StatusCode 200 -JsonText '{"initialized":false}'
                    }
                    continue
                }
                elseif ($method -eq 'PUT' -or $method -eq 'POST') {
                    $reader = New-Object System.IO.StreamReader($request.InputStream, [System.Text.Encoding]::UTF8)
                    $body = $reader.ReadToEnd()
                    $reader.Dispose()

                    if ([string]::IsNullOrWhiteSpace($body)) {
                        Send-Json -Response $response -StatusCode 400 -JsonText '{"error":"Empty body"}'
                        continue
                    }

                    # Validate JSON before writing
                    $null = $body | ConvertFrom-Json

                    $tmpPath = "$dbPath.tmp"
                    [System.IO.File]::WriteAllText($tmpPath, $body, $utf8NoBom)
                    Move-Item -Path $tmpPath -Destination $dbPath -Force

                    Send-Json -Response $response -StatusCode 200 -JsonText '{"ok":true}'
                    continue
                }
                else {
                    Send-Json -Response $response -StatusCode 405 -JsonText '{"error":"Method not allowed"}'
                    continue
                }
            }

            if ($method -ne 'GET' -and $method -ne 'HEAD') {
                Send-Json -Response $response -StatusCode 405 -JsonText '{"error":"Method not allowed"}'
                continue
            }

            $relPath = $rawPath.TrimStart('/')
            if ([string]::IsNullOrWhiteSpace($relPath)) {
                $relPath = 'index.html'
            }
            $relPath = [System.Uri]::UnescapeDataString($relPath).Replace('/', '\')

            $targetPath = [System.IO.Path]::GetFullPath((Join-Path $rootFull $relPath))
            if (-not $targetPath.StartsWith($rootFull, [System.StringComparison]::OrdinalIgnoreCase)) {
                Send-Json -Response $response -StatusCode 403 -JsonText '{"error":"Forbidden"}'
                continue
            }

            if (-not (Test-Path $targetPath -PathType Leaf)) {
                Send-Json -Response $response -StatusCode 404 -JsonText '{"error":"Not found"}'
                continue
            }

            $ext = [System.IO.Path]::GetExtension($targetPath).ToLowerInvariant()
            $contentType = if ($mimeTypes.ContainsKey($ext)) { $mimeTypes[$ext] } else { 'application/octet-stream' }
            $bytes = [System.IO.File]::ReadAllBytes($targetPath)
            Send-Response -Response $response -StatusCode 200 -Bytes $bytes -ContentType $contentType
        } catch {
            try {
                $errJson = @{ error = $_.Exception.Message } | ConvertTo-Json -Compress
                Send-Json -Response $response -StatusCode 500 -JsonText $errJson
            } catch {}
        }
    }
} finally {
    $listener.Stop()
    $listener.Close()
}
