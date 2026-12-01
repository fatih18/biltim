#!/usr/bin/env bash
# Kisayol. Sunucuda:  cd /root/apps/biltim && bash yedek.sh
# Asil betik ve aciklamasi: Nucleus/deploy/backup.sh
exec bash "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")/Nucleus/deploy/backup.sh" "$@"
