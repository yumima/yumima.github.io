#!/bin/sh
# Moved: this runs the install script at its new address.
set -eu
script=$(mktemp); trap 'rm -f "$script"' EXIT
curl -fsSL https://hanlexon.github.io/finterm/install.sh -o "$script"
sh "$script" "$@"
