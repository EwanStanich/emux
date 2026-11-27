emux_zdotdir=$ZDOTDIR
ZDOTDIR=$EMUX_USER_ZDOTDIR
[[ -f "$ZDOTDIR/.zshenv" ]] && source "$ZDOTDIR/.zshenv"
ZDOTDIR=$emux_zdotdir
