$ErrorActionPreference = "Stop"

$testCwd = Join-Path $env:TEMP (
  "fitzone-unit-tests-" + [Guid]::NewGuid().ToString("N")
)
New-Item -ItemType Directory -Path $testCwd -ErrorAction Stop | Out-Null
if (Test-Path -LiteralPath (Join-Path $testCwd ".env")) {
  throw "Unexpected environment file in the temporary test directory."
}

$testExitCode = 1
try {
  $env:PORT = "52149"
  $env:CLIENT_URL = "http://localhost:5173"
  $env:NODE_ENV = "test"
  $env:MONGODB_URI = "mongodb://127.0.0.1:27018/fitzone_step1248_test"
  $env:JWT_ACCESS_SECRET =
    [Guid]::NewGuid().ToString("N") + [Guid]::NewGuid().ToString("N")
  $env:JWT_ACCESS_EXPIRES_IN = "15m"
  $env:COOKIE_NAME = "fitzone_test_access"
  $env:CSRF_COOKIE_NAME = "fitzone_test_csrf"
  $env:JWT_ISSUER = "fitzone-test"
  $env:JWT_AUDIENCE = "fitzone-test-client"
  $env:EMAIL_PROVIDER = "none"
  $env:NODE_OPTIONS = ""
  $env:DOTENV_CONFIG_PATH = ""

  Remove-Item Env:RESEND_API_KEY -ErrorAction SilentlyContinue
  Remove-Item Env:EMAIL_FROM -ErrorAction SilentlyContinue
  Remove-Item Env:EMAIL_REPLY_TO -ErrorAction SilentlyContinue
  Remove-Item Env:RAZORPAY_KEY_ID -ErrorAction SilentlyContinue
  Remove-Item Env:RAZORPAY_KEY_SECRET -ErrorAction SilentlyContinue
  Remove-Item Env:RAZORPAY_WEBHOOK_SECRET -ErrorAction SilentlyContinue
  Remove-Item Env:RATE_LIMIT_STORE -ErrorAction SilentlyContinue
  Remove-Item Env:REDIS_URL -ErrorAction SilentlyContinue
  Remove-Item Env:REDIS_USERNAME -ErrorAction SilentlyContinue
  Remove-Item Env:REDIS_PASSWORD -ErrorAction SilentlyContinue
  Remove-Item Env:REDIS_CONNECT_TIMEOUT_MS -ErrorAction SilentlyContinue
  Remove-Item Env:MEDIA_STORAGE -ErrorAction SilentlyContinue
  Remove-Item Env:CLOUDINARY_CLOUD_NAME -ErrorAction SilentlyContinue
  Remove-Item Env:CLOUDINARY_API_KEY -ErrorAction SilentlyContinue
  Remove-Item Env:CLOUDINARY_API_SECRET -ErrorAction SilentlyContinue

  $testDirectory = Join-Path $PSScriptRoot "..\tests"
  $testFiles = @(
    Get-ChildItem -LiteralPath $testDirectory -File -Filter "*.test.js" |
      ForEach-Object { $_.FullName }
  )
  if ($testFiles.Count -eq 0) {
    throw "No backend unit test files were found."
  }

  Push-Location $testCwd
  try {
    node --test $testFiles
    $testExitCode = $LASTEXITCODE
  } finally {
    Pop-Location
  }
} finally {
  Remove-Item -LiteralPath $testCwd -Recurse -Force -ErrorAction Stop
}

exit $testExitCode
