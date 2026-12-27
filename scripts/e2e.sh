#!/bin/sh
# Un serveur, deux suites navigateur en parallèle ; échoue si l'une échoue.
node node_modules/vite/bin/vite.js preview --port 4179 --strictPort >/dev/null & S=$!
trap 'kill $S' EXIT
node tests/e2e.mjs & A=$!
node tests/layout.mjs & B=$!
wait $A; X=$?; wait $B; Y=$?
exit $((X + Y))
