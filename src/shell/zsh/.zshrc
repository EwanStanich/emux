HISTFILE="$EMUX_USER_ZDOTDIR/.zsh_history"
emux_zdotdir=$ZDOTDIR
ZDOTDIR=$EMUX_USER_ZDOTDIR
[[ -f "$ZDOTDIR/.zshrc" ]] && source "$ZDOTDIR/.zshrc"
ZDOTDIR=$emux_zdotdir

emux_report_cwd() {
  printf '\e]9;9;"%s"\a' "$PWD"
}
precmd_functions+=(emux_report_cwd)
