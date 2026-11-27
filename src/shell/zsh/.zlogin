emux_zdotdir=$ZDOTDIR
ZDOTDIR=$EMUX_USER_ZDOTDIR
[[ -f "$ZDOTDIR/.zlogin" ]] && source "$ZDOTDIR/.zlogin"
ZDOTDIR=$emux_zdotdir
ZDOTDIR=$EMUX_USER_ZDOTDIR
