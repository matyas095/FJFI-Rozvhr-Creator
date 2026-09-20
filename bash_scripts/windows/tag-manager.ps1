$ErrorActionPreference = "Stop"

# 1. Navigate up until package.json is found
while ((Get-Location).Path -ne [System.IO.Path]::GetPathRoot((Get-Location).Path) -and -not (Test-Path "package.json")) {
    Set-Location ..
}

if (-not (Test-Path "package.json")) {
    Write-Host "Error: package.json not found in any parent directory." -ForegroundColor Red
    exit 1
}

# 2. Display Interactive Menu
Clear-Host
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "       Git Release & Tag Manager        " -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host " [1] Create and push a new version tag (X.X.X)"
Write-Host " [2] Delete existing tags (local & remote)"
Write-Host " [3] Simulate Release (Act)"
Write-Host " [4] Exit"
Write-Host "----------------------------------------"

$choice = Read-Host "Select an action (1-4)"

switch ($choice) {
    "1" {
        $inputVersion = Read-Host "Enter version number (format X.X.X, e.g., 1.0.0)"

        if ($inputVersion -notmatch '^\d+\.\d+\.\d+$') {
            Write-Host "Error: Invalid format! Please use X.X.X (e.g., 1.0.0)." -ForegroundColor Red
            exit 1
        }

        <#
            $configPath = "src-tauri/tauri.conf.json"
            if (Test-Path $configPath) {
                # Načtení souboru jako čistého textu
                $content = Get-Content $configPath -Raw

                # Bezpečná náhrada řádku s targets pomocí regulárního výrazu (zachová zbytek formátování i uvozovky)
                if ($content -match '"targets":\s*(?:\[.*?\]|".*?")') {
                    # $content =$content -replace '"targets":\s*(?:\[.*?\]|".*?")', '"targets": ["deb", "rpm"]'
                }

                if ($content -match '"version":\s*"[^"]*?"') {
                    $content =$content -replace '"version":\s*"[^"]*?"', "`"version`": `"$inputVersion`""

                    [System.IO.File]::WriteAllText((Resolve-Path $configPath),$content, (New-Object System.Text.UTF8Encoding $false))
                }
            }
        #>

        $tagName = "v$inputVersion"
        $confirm = Read-Host "Create and push tag '$tagName' to remote? (y/N)"

        if ($confirm -eq 'y' -or $confirm -eq 'Y') {
            git tag -a "$tagName" -m "Release $tagName"
            git push origin "$tagName"
            Write-Host "Successfully created and pushed tag: $tagName" -ForegroundColor Green
        }

        Write-Host "> Reverting bundle targets to all..."
        <#
            if (Test-Path $configPath) {
                $content = Get-Content $configPath -Raw
                $content = $content -replace '"targets":\s*(?:\[.*?\]|".*?")', '"targets": "all"'
                Set-Content -Path $configPath -Value $content -NoNewline -Encoding utf8
            }
        #>
    }
    "2" {
        git fetch --tags 2>&1 | Out-Null
        $tags = @(git tag -l)

        if ($tags.Count -eq 0) {
            Write-Host "Notice: No local or remote tags found." -ForegroundColor Yellow
            exit 0
        }

        Write-Host "`nAvailable Tags:" -ForegroundColor Cyan
        for ($i = 0; $i -lt $tags.Count; $i++) {
            Write-Host " [$($i + 1)] $($tags[$i])"
        }

        $tagNumStr = Read-Host "`nEnter the number of the tag to delete"
        if ($tagNumStr -as [int] -and [int]$tagNumStr -ge 1 -and [int]$tagNumStr -le $tags.Count) {
            $targetTag = $tags[[int]$tagNumStr - 1]

            $confirm = Read-Host "Delete '$targetTag' locally and from remote? (y/N)"
            if ($confirm -eq 'y' -or $confirm -eq 'Y') {
                $previousPreference = $ErrorActionPreference
                $ErrorActionPreference = "Continue"

                git tag -d $targetTag
                git push origin --delete $targetTag

                $ErrorActionPreference = $previousPreference
                Write-Host "Successfully deleted tag: $targetTag" -ForegroundColor Green
            }
        } else {
            Write-Host "Invalid selection." -ForegroundColor Red
        }
    }
    "3" {
        Write-Host "Running local simulation..." -ForegroundColor Cyan
        act -j build-release --secret-file .secrets
    }
    "4" {
        exit 0
    }
    default {
        Write-Host "Invalid option selected." -ForegroundColor Red
        exit 1
    }
}