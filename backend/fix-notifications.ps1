$content = Get-Content "scripts\functional\NotificationService.functional.test.js" -Raw
$content = $content -replace 'const notification = Array\.isArray\(response\.body\) \? response\.body\[0\] : response\.body;', 'const notification = response.body.notification || (Array.isArray(response.body) ? response.body[0] : response.body);'
Set-Content "scripts\functional\NotificationService.functional.test.js" -Value $content
Write-Host "Fixed notification extraction patterns"
