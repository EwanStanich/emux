emux_zdotdir=$ZDOTDIR
ZDOTDIR=$EMUX_USER_ZDOTDIR
[[ -f "$ZDOTDIR/.zprofile" ]] && source "$ZDOTDIR/.zprofile"
ZDOTDIR=$emux_zdotdir
