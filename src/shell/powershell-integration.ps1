$global:EmuxOriginalPrompt = $function:prompt

function global:prompt {
    $currentLocation = $executionContext.SessionState.Path.CurrentLocation
    $escape = [char]27
    $cwdSequence = ''
    if ($currentLocation.Provider.Name -eq 'FileSystem') {
        $cwdSequence = "$escape]9;9;`"$($currentLocation.ProviderPath)`"$escape\"
    }
    $cwdSequence + (& $global:EmuxOriginalPrompt)
}
