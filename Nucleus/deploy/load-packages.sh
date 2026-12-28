#!/usr/bin/env bash
# Biltim 5S — npm'e cikisi olmayan sunucuya paketleri git ile vermek.
#
# Sunucuda:  cd /root/apps/biltim && git pull --ff-only && bash paket-yukle.sh
#
# Nucleus/deploy/paketler/ su anki bun.lock'un Linux x64 icin gereken BUTUN
# paketlerini tasir: bun onbellek klasorleri, tar.gz, GitHub'in dosya siniri
# yuzunden 45 MB'lik parcalar. Hepsi npm'de herkese acik paketlerdir; proje
# kodu ya da gizli bilgi icermez. (Yalniz farki gondermek yetmedi: sunucunun bun
# onbellegi bos, eski paketler yalniz node_modules'ta duruyordu.)
#
# Betik:
# 1. parcalari birlestirir ve sha256 ile dogrular;
# 2. bun onbellegine acar;
# 3. `bun install --frozen-lockfile --prefer-offline --ignore-scripts` ile npm'e
#    cikmadan kurar. Kurulum betikleri kapali: argon2'nin betigi node-gyp'yi
#    internetten indirmek istiyordu; argon2 Linux x64 icin hazir derlenmis gelir
#    ve yalniz kullanilmayan eski arka uc (apps/be) onu ister;
# 4. kurulum kaydini (installed-for) yazar ki update.sh kurulumu tekrar
#    denemesin, sonra `update.sh nopull` ile derleyip yeniden baslatir.
# Bir adim basarisizsa durur ve nedenini yazar; servislere dokunmaz.
#
# Ag yerine bu yol 01.12.2026'da, bilgi islem npm cikisini acana kadar secildi.
# Paket surumleri bir daha degisirse ayni sey yeniden hazirlanmalidir.

set -u

main() {
  local repo dir bun cache state archive expected actual
  repo="$(cd "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")/../.." && pwd)"
  dir="$repo/Nucleus/deploy/paketler"
  bun=/usr/local/bin/bun
  state=/root/biltim-deploy
  archive=/tmp/biltim-paketler.tar.gz

  [ "$(id -u)" = 0 ] || fail "root olarak calistir (sudo su -)."
  [ -x "$bun" ] || fail "$bun yok."
  ls "$dir"/paketler.tar.gz.part-* >/dev/null 2>&1 || fail "$dir icinde paket parcasi yok; once: git pull --ff-only"

  # Paketler eski bir bun.lock icin hazirlanmis olabilir: yarim kurulum yerine burada dur.
  local want
  want=$(sed -n 's/.*"nucleus-core-ts": *"\([0-9.]*\)".*/\1/p' "$repo/Nucleus/apps/be-nucleus/package.json")
  grep -qF "nucleus-core-ts@$want" "$dir/icerik.txt" ||
    fail "paketler bu surum icin hazirlanmamis (nucleus-core-ts $want yok). npm cikisi acikken: bash update.sh"

  echo "[1/4] parcalar birlestiriliyor ve dogrulaniyor"
  cat "$dir"/paketler.tar.gz.part-* >"$archive" || fail "parcalar birlestirilemedi."
  expected=$(cut -d' ' -f1 "$dir/paketler.sha256")
  actual=$(sha256sum "$archive" | cut -d' ' -f1)
  [ "$expected" = "$actual" ] || fail "sha256 tutmuyor (beklenen $expected, bulunan $actual); git pull tamamlanmamis olabilir."

  echo "[2/4] bun onbellegine aciliyor"
  cache=$("$bun" pm cache 2>/dev/null | tail -n 1)
  [ -n "$cache" ] && [ -d "$cache" ] || cache=/root/.bun/install/cache
  mkdir -p "$cache" || fail "$cache olusturulamadi."
  tar -xzf "$archive" -C "$cache" || fail "arsiv $cache icine acilamadi."
  rm -f "$archive"
  echo "      onbellek: $cache"

  echo "[3/4] paketler npm'e cikmadan kuruluyor"
  echo yarim >"$state/installed-for"
  if ! (cd "$repo/Nucleus" && timeout 900 "$bun" install --frozen-lockfile --prefer-offline --ignore-scripts); then
    fail "bun install basarisiz (yukarida hangi paket eksik yaziyor). Servisler yeniden baslatilmadi."
  fi
  git -C "$repo" rev-parse HEAD >"$state/installed-for"

  echo "[4/4] derleme ve yeniden baslatma: update.sh nopull"
  exec bash "$repo/update.sh" nopull
}

fail() {
  echo "PAKET YUKLEME DURDU: $1" >&2
  exit 1
}

main "$@"
