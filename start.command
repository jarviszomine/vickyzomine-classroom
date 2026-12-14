#!/bin/bash
# Double-click to start Vickyzomine AI Classroom on a Mac.
cd "$(dirname "$0")" && bash ./start.sh "$@"
echo
read -n 1 -s -r -p "Press any key to close this window…"
