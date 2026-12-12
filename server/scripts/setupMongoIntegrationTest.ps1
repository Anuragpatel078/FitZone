$ErrorActionPreference = "Stop"

$ContainerName = "fitzone-mongodb-test"
$VolumeName = "fitzone-mongodb-test-data"
$NetworkName = "fitzone-mongodb-test-network"
$DatabaseName = "fitzone_step1248_test"
$ImageName = "mongo:7"
$ResourceLabel = "com.fitzone.purpose=step1249-mongodb-test"

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
  throw "Docker CLI is unavailable. Install or enable Docker Desktop before setup."
}

$serverVersion = & docker info --format "{{.ServerVersion}}" 2>$null
if ($LASTEXITCODE -ne 0 -or -not $serverVersion) {
  throw "Docker Engine is unavailable. Start Docker Desktop before setup."
}

$existingContainers = @(
  & docker ps -a --filter "name=^/$ContainerName$" --format "{{.Names}}"
)
if ($LASTEXITCODE -ne 0) {
  throw "Could not safely inspect Docker containers."
}
$existingVolumes = @(
  & docker volume ls --filter "name=^$VolumeName`$" --format "{{.Name}}"
)
if ($LASTEXITCODE -ne 0) {
  throw "Could not safely inspect Docker volumes."
}
$existingNetworks = @(
  & docker network ls --filter "name=^$NetworkName`$" --format "{{.Name}}"
)
if ($LASTEXITCODE -ne 0) {
  throw "Could not safely inspect Docker networks."
}

if ($existingContainers -contains $ContainerName) {
  throw "Container name conflict. No existing container was changed."
}
if ($existingVolumes -contains $VolumeName) {
  throw "Volume name conflict. No existing volume was changed."
}
if ($existingNetworks -contains $NetworkName) {
  throw "Network name conflict. No existing network was changed."
}

$imageId = & docker image inspect $ImageName --format "{{.Id}}" 2>$null
if ($LASTEXITCODE -ne 0 -or -not $imageId) {
  throw "Required image mongo:7 is not available locally. Setup will not pull an image."
}

$portListeners = @(
  Get-NetTCPConnection -State Listen -LocalPort 27018 -ErrorAction SilentlyContinue
)
if ($portListeners.Count -gt 0) {
  throw "Host port 27018 is already in use. No Docker resources were changed."
}
$publishedPorts = @(
  & docker ps -a --format "{{.Ports}}" |
    Where-Object { $_ -match "27018->" }
)
if ($LASTEXITCODE -ne 0) {
  throw "Could not safely inspect existing Docker port mappings."
}
if ($publishedPorts.Count -gt 0) {
  throw "A Docker container already reserves host port 27018. No resources were changed."
}

Write-Output "Preflight passed. Creating only the dedicated FITZONE MongoDB test resources."

& docker volume create --label $ResourceLabel $VolumeName
if ($LASTEXITCODE -ne 0) {
  throw "Could not create the dedicated test volume."
}

& docker network create --driver bridge --label $ResourceLabel $NetworkName
if ($LASTEXITCODE -ne 0) {
  throw "Could not create the dedicated test network. The test volume may remain; inspect it before cleanup."
}

$healthCommand = "mongosh --quiet --host 127.0.0.1 --port 27017 --eval 'quit(db.adminCommand({ ping: 1 }).ok ? 0 : 1)'"
$dockerArguments = @(
  "run",
  "--detach",
  "--name", $ContainerName,
  "--label", $ResourceLabel,
  "--network", $NetworkName,
  "--publish", "127.0.0.1:27018:27017/tcp",
  "--mount", "type=volume,source=$VolumeName,target=/data/db",
  "--env", "MONGO_INITDB_DATABASE=$DatabaseName",
  "--health-cmd", $healthCommand,
  "--health-interval", "5s",
  "--health-timeout", "3s",
  "--health-retries", "12",
  $ImageName,
  "mongod",
  "--bind_ip_all"
)
$containerId = & docker @dockerArguments
if ($LASTEXITCODE -ne 0 -or -not $containerId) {
  throw "Could not start the dedicated MongoDB test container. Inspect only the named FITZONE test resources."
}

$healthy = $false
for ($attempt = 0; $attempt -lt 30; $attempt++) {
  $health = & docker inspect --format "{{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}" $ContainerName
  if ($LASTEXITCODE -ne 0) {
    throw "Could not inspect the dedicated test container health."
  }
  if ($health -eq "healthy") {
    $healthy = $true
    break
  }
  if ($health -eq "unhealthy") {
    throw "Dedicated MongoDB test container reported unhealthy."
  }
  Start-Sleep -Seconds 2
}

if (-not $healthy) {
  throw "Dedicated MongoDB test container did not become healthy within 60 seconds."
}

& node (Join-Path $PSScriptRoot "verifyMongoIntegrationTest.js")
if ($LASTEXITCODE -ne 0) {
  throw "The isolated test database target could not be verified."
}

Write-Output "Ready: container=$ContainerName; volume=$VolumeName; network=$NetworkName; bind=127.0.0.1:27018; database=$DatabaseName."
