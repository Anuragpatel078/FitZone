$ErrorActionPreference = "Stop"

$ContainerName = "fitzone-mongodb-test"
$VolumeName = "fitzone-mongodb-test-data"
$NetworkName = "fitzone-mongodb-test-network"
$ResourceLabel = "com.fitzone.purpose=step1249-mongodb-test"

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
  throw "Docker CLI is unavailable."
}

$serverVersion = & docker info --format "{{.ServerVersion}}" 2>$null
if ($LASTEXITCODE -ne 0 -or -not $serverVersion) {
  throw "Docker Engine is unavailable; no resources were changed."
}

$containers = @(
  & docker ps -a --filter "name=^/$ContainerName$" --format "{{.Names}}"
)
if ($LASTEXITCODE -ne 0) {
  throw "Could not inspect the exact test container."
}
$volumes = @(
  & docker volume ls --filter "name=^$VolumeName`$" --format "{{.Name}}"
)
if ($LASTEXITCODE -ne 0) {
  throw "Could not inspect the exact test volume."
}
$networks = @(
  & docker network ls --filter "name=^$NetworkName`$" --format "{{.Name}}"
)
if ($LASTEXITCODE -ne 0) {
  throw "Could not inspect the exact test network."
}

if ($containers -contains $ContainerName) {
  $containerLabelsJson = & docker inspect --format "{{json .Config.Labels}}" $ContainerName
  if ($LASTEXITCODE -ne 0) {
    throw "Could not inspect the exact test container labels."
  }
  $containerLabels = $containerLabelsJson | ConvertFrom-Json
  $containerLabel = $containerLabels.PSObject.Properties["com.fitzone.purpose"].Value
  if ($containerLabel -ne "step1249-mongodb-test") {
    throw "Container label mismatch. Refusing to remove it."
  }
}
if ($volumes -contains $VolumeName) {
  $volumeLabelsJson = & docker volume inspect --format "{{json .Labels}}" $VolumeName
  if ($LASTEXITCODE -ne 0) {
    throw "Could not inspect the exact test volume labels."
  }
  $volumeLabels = $volumeLabelsJson | ConvertFrom-Json
  $volumeLabel = $volumeLabels.PSObject.Properties["com.fitzone.purpose"].Value
  if ($volumeLabel -ne "step1249-mongodb-test") {
    throw "Volume label mismatch. Refusing to remove it."
  }
}
if ($networks -contains $NetworkName) {
  $networkLabelsJson = & docker network inspect --format "{{json .Labels}}" $NetworkName
  if ($LASTEXITCODE -ne 0) {
    throw "Could not inspect the exact test network labels."
  }
  $networkLabels = $networkLabelsJson | ConvertFrom-Json
  $networkLabel = $networkLabels.PSObject.Properties["com.fitzone.purpose"].Value
  if ($networkLabel -ne "step1249-mongodb-test") {
    throw "Network label mismatch. Refusing to remove it."
  }

  $networkContainersJson = & docker network inspect --format "{{json .Containers}}" $NetworkName
  if ($LASTEXITCODE -ne 0) {
    throw "Could not inspect test network attachments."
  }
  $networkContainers = @()
  if ($networkContainersJson -and $networkContainersJson -ne "null") {
    $networkContainers = @(
      ($networkContainersJson | ConvertFrom-Json).PSObject.Properties |
        ForEach-Object { $_.Value.Name }
    )
  }
  $unexpectedNetworkContainers = @(
    $networkContainers | Where-Object { $_ -ne $ContainerName }
  )
  if ($unexpectedNetworkContainers.Count -gt 0) {
    throw "Another container is attached to the dedicated test network. Nothing was removed."
  }
}

$anonymousConfigVolumes = @()
if ($containers -contains $ContainerName) {
  $mountsJson = & docker inspect --format "{{json .Mounts}}" $ContainerName
  if ($LASTEXITCODE -ne 0) {
    throw "Could not inspect the test container mounts."
  }
  $mounts = @($mountsJson | ConvertFrom-Json)
  $unexpectedVolumeMounts = @(
    $mounts | Where-Object {
      $_.Type -eq "volume" -and $_.Destination -notin @("/data/db", "/data/configdb")
    }
  )
  if ($unexpectedVolumeMounts.Count -gt 0) {
    throw "Unexpected Docker volume mount. Nothing was removed."
  }
  $dataMounts = @(
    $mounts | Where-Object {
      $_.Type -eq "volume" -and $_.Destination -eq "/data/db"
    }
  )
  if ($dataMounts.Count -ne 1 -or $dataMounts[0].Name -ne $VolumeName) {
    throw "The test container data mount does not match the dedicated volume."
  }

  $configMounts = @(
    $mounts | Where-Object {
      $_.Type -eq "volume" -and $_.Destination -eq "/data/configdb"
    }
  )
  if (
    $configMounts.Count -ne 1 -or
    $configMounts[0].Name -notmatch "^[a-f0-9]{64}$"
  ) {
    throw "Unexpected MongoDB config volume. Nothing was removed."
  }
  $anonymousConfigVolumes = @($configMounts[0].Name)
}

$volumeUsers = @(
  & docker ps -a --filter "volume=$VolumeName" --format "{{.Names}}"
)
if ($LASTEXITCODE -ne 0) {
  throw "Could not inspect test volume usage."
}
$unexpectedVolumeUsers = @(
  $volumeUsers | Where-Object { $_ -ne $ContainerName }
)
if ($unexpectedVolumeUsers.Count -gt 0) {
  throw "Another container uses the dedicated test volume. Nothing was removed."
}
foreach ($anonymousVolumeName in $anonymousConfigVolumes) {
  $anonymousVolumeUsers = @(
    & docker ps -a --filter "volume=$anonymousVolumeName" --format "{{.Names}}"
  )
  if ($LASTEXITCODE -ne 0) {
    throw "Could not inspect the MongoDB config volume usage."
  }
  $unexpectedAnonymousVolumeUsers = @(
    $anonymousVolumeUsers | Where-Object { $_ -ne $ContainerName }
  )
  if ($unexpectedAnonymousVolumeUsers.Count -gt 0) {
    throw "Another container uses the MongoDB config volume. Nothing was removed."
  }
}

$confirmation = Read-Host "Type REMOVE $ContainerName AND $VolumeName AND $NetworkName to remove only these labeled test resources"
if ($confirmation -cne "REMOVE $ContainerName AND $VolumeName AND $NetworkName") {
  Write-Output "Confirmation did not match. No resources were changed."
  exit 0
}

if ($containers -contains $ContainerName) {
  & docker rm --force --volumes $ContainerName
  if ($LASTEXITCODE -ne 0) {
    throw "Could not remove the dedicated test container."
  }
}
if ($volumes -contains $VolumeName) {
  & docker volume rm $VolumeName
  if ($LASTEXITCODE -ne 0) {
    throw "Could not remove the dedicated test volume."
  }
}
if ($networks -contains $NetworkName) {
  & docker network rm $NetworkName
  if ($LASTEXITCODE -ne 0) {
    throw "Could not remove the dedicated test network."
  }
}

Write-Output "Removed only the specifically named, labeled FITZONE test resources and its verified container-owned anonymous config volume."
