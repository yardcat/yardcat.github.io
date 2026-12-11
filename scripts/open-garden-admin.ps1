param(
  [ValidatePattern('^/[a-zA-Z0-9./_-]+$')]
  [string]$RemoteSocket = '/run/garden-admin/admin.sock',
  [string]$ExpectedDataDir = '/opt/garden/data'
)

$ErrorActionPreference = 'Stop'

$sshTarget = 'root@8.156.79.45'
$tunnel = $null
$client = $null
$handler = $null
$exitCode = 0

try {
  $ssh = Get-Command ssh.exe -CommandType Application -ErrorAction SilentlyContinue
  if (!$ssh) { throw 'Windows OpenSSH Client (ssh.exe) is required.' }

  $portFinder = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, 0)
  try {
    $portFinder.Start()
    $localPort = $portFinder.LocalEndpoint.Port
  } finally {
    $portFinder.Stop()
  }
  $origin = "http://127.0.0.1:$localPort"
  $forward = "127.0.0.1:${localPort}:$RemoteSocket"
  $sshArgs = @(
    '-NTax', '-o', 'BatchMode=yes', '-o', 'StrictHostKeyChecking=yes',
    '-o', 'ExitOnForwardFailure=yes', '-o', 'ConnectTimeout=8',
    '-o', 'ServerAliveInterval=30', '-o', 'ServerAliveCountMax=2',
    '-L', $forward, $sshTarget
  )

  Write-Host "Connecting to $sshTarget ..."
  # Share the launcher console so closing the window also closes SSH.
  $processInfo = [System.Diagnostics.ProcessStartInfo]::new($ssh.Source, ($sshArgs -join ' '))
  $processInfo.UseShellExecute = $false
  $tunnel = [System.Diagnostics.Process]::Start($processInfo)

  Add-Type -AssemblyName System.Net.Http
  $handler = [System.Net.Http.HttpClientHandler]::new()
  $handler.UseProxy = $false
  $handler.AllowAutoRedirect = $false
  $client = [System.Net.Http.HttpClient]::new($handler)
  $client.Timeout = [TimeSpan]::FromSeconds(1)
  $timer = [System.Diagnostics.Stopwatch]::StartNew()
  $status = $null
  while (!$tunnel.HasExited -and $timer.Elapsed.TotalSeconds -lt 15) {
    try {
      $result = $client.GetStringAsync("$origin/admin/status").GetAwaiter().GetResult()
      $status = ConvertFrom-Json -InputObject $result
      break
    } catch {
      Start-Sleep -Milliseconds 250
    }
  }

  if ($tunnel.HasExited) { throw "SSH exited before connecting (code $($tunnel.ExitCode)). See the SSH output above." }
  if (!$status) { throw 'The production admin service did not respond. The private socket must be deployed on ECS first.' }
  if ($status.service -ne 'garden-admin' -or $status.dataDir -cne $ExpectedDataDir) {
    throw 'The tunnel did not identify the expected data directory. No browser page was opened.'
  }

  $adminUrl = "$origin/admin/"
  Write-Host "Garden admin for $($status.dataDir): $adminUrl"
  Write-Host 'Close this window or press Ctrl+C to disconnect.'
  Start-Process -FilePath $adminUrl
  $tunnel.WaitForExit()
  if ($tunnel.ExitCode -ne 0) { throw "SSH disconnected (code $($tunnel.ExitCode))." }
} catch {
  [Console]::Error.WriteLine($_.Exception.Message)
  $exitCode = 1
} finally {
  if ($client) { $client.Dispose() }
  elseif ($handler) { $handler.Dispose() }
  if ($tunnel) {
    if (!$tunnel.HasExited) { $tunnel.Kill() }
    $tunnel.Dispose()
  }
}

exit $exitCode
