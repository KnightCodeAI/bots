#!/bin/bash
set -uo pipefail
script="$1"
export DEBIAN_FRONTEND=noninteractive
cd /home/shared
exec timeout 900 bash "$script"
