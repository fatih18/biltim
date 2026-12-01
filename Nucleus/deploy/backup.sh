#!/usr/bin/env bash
# Biltim 5S — veritabani yedegi (pg_dump, ozel bicim).
#
# Sunucuda:  cd /root/apps/biltim && bash yedek.sh
# update.sh her guncellemeden once bunu cagirir; elle de calistirilabilir.
#
# - Baglanti arka ucun git disi .env dosyasindaki DATABASE_URL'den okunur;
#   sifre ekrana ya da kayda yazilmaz.
# - Yedek: /root/biltim-deploy/yedek/biltim-<tarih>.dump (pg_restore ile acilir).
#   En yeni 5 yedek tutulur, eskiler silinir.
# - Basarisizsa 1 ile cikar ve nedenini yazar; yarim dosya birakmaz.
#
# Geri yukleme (yalniz bilerek, site durdurulmusken):
#   pg_restore --clean --if-exists --no-owner -d "<DATABASE_URL>" <dosya>

set -u

main() {
  local repo env_file url dir stamp file tmp size
  repo="$(cd "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")/../.." && pwd)"
  env_file="$repo/Nucleus/apps/be-nucleus/.env"
  dir=/root/biltim-deploy/yedek

  command -v pg_dump >/dev/null 2>&1 || fail "pg_dump yok. Kurulum: apt install postgresql-client-16"
  [ -r "$env_file" ] || fail "$env_file okunamadi."

  url=$(grep -E '^DATABASE_URL=' "$env_file" | tail -n 1 | cut -d= -f2-)
  url=${url%$'\r'}
  url=${url#\"}; url=${url%\"}
  url=${url#\'}; url=${url%\'}
  [ -n "$url" ] || fail "$env_file icinde DATABASE_URL yok."

  mkdir -p "$dir" || fail "$dir olusturulamadi."
  stamp=$(date '+%Y%m%d-%H%M%S')
  file="$dir/biltim-$stamp.dump"
  tmp="$file.part"

  echo "veritabani yedegi aliniyor: $file"
  if ! timeout 900 pg_dump --format=custom --no-owner --file="$tmp" --dbname="$url" 2>"$dir/son-hata.txt"; then
    rm -f "$tmp"
    fail "pg_dump basarisiz ya da 15 dakikada bitmedi; ayrinti: $dir/son-hata.txt"
  fi
  mv "$tmp" "$file" || fail "yedek dosyasi yerine konamadi."
  rm -f "$dir/son-hata.txt"
  size=$(du -h "$file" | cut -f1)
  echo "yedek tamam: $file ($size)"

  # En yeni 5 yedek kalsin.
  ls -1t "$dir"/biltim-*.dump 2>/dev/null | tail -n +6 | while read -r old; do rm -f "$old"; done
  return 0
}

fail() {
  echo "YEDEK ALINAMADI: $1" >&2
  exit 1
}

main "$@"
