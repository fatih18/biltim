#!/usr/bin/env bash
# Kisayol. Sunucuda:  cd /root/apps/biltim && git pull --ff-only && bash paket-yukle.sh
# Asil betik ve aciklamasi: Nucleus/deploy/load-packages.sh
exec bash "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")/Nucleus/deploy/load-packages.sh" "$@"
