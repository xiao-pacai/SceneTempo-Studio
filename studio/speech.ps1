param([string]$Folder)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Media.SpeechSynthesis.SpeechSynthesizer,Windows.Media.SpeechSynthesis,ContentType=WindowsRuntime]
$null = [Windows.Media.SpeechSynthesis.SpeechSynthesisStream,Windows.Media.SpeechSynthesis,ContentType=WindowsRuntime]
$method = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' } | Select-Object -First 1
$voices=[Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices
$lines=Get-Content -LiteralPath "$Folder/lines.json" -Raw -Encoding UTF8 | ConvertFrom-Json
foreach ($item in $lines) {
 $synth=New-Object Windows.Media.SpeechSynthesis.SpeechSynthesizer
 $voice=$voices | Where-Object { $_.DisplayName -eq "Microsoft $($item.voice)" } | Select-Object -First 1
 if(-not $voice){$voice=$voices | Where-Object {$_.Language -eq 'zh-CN'} | Select-Object -First 1}
 if(-not $voice){throw 'No Chinese speech installed'}
 $synth.Voice=$voice
 $op=$synth.SynthesizeTextToStreamAsync($item.line)
 $task=$method.MakeGenericMethod([Windows.Media.SpeechSynthesis.SpeechSynthesisStream]).Invoke($null,@($op))
 $stream=[System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($task.GetAwaiter().GetResult())
 $file=[IO.File]::Create("$Folder/$($item.id).wav")
 try{$stream.CopyTo($file)}finally{$file.Dispose();$stream.Dispose();$synth.Dispose()}
}
