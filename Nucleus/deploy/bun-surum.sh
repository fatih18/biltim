#!/usr/bin/env bash
# Bun'i Nucleus/package.json'daki surume getirir (packageManager: "bun@X").
#
#   bash Nucleus/deploy/bun-surum.sh [bun yolu]     varsayilan /usr/local/bin/bun
#
# update.sh her guncellemede calistirir; surum zaten dogruysa hicbir sey yapmaz.
# Dosya npm kayit sunucusundan gelir (bun install'in kullandigi adres; github.com
# gerekmez) ve asagidaki saglama toplamiyla dogrulanir. Eski dosya <yol>.onceki
# adiyla kalir. Calisan servisler yeniden baslayana kadar eski Bun'la surer.
#
# Surum degisince: package.json'daki packageManager ile birlikte asagidaki iki
# toplami degistir (registry.npmjs.org/@oven/bun-linux-x64/<surum>, dist.integrity).
set -uo pipefail

SHA_X64='D42dKQKqEJGGJ7ECSHkF8BV2M/nTP6ZJPr1p1ph3LHo79R4WPicLRDewd9O7yLRnExExNmr033YebWE8INHAPg=='
SHA_BASELINE='IqKaO8sYyULHJnqfkC7fd8UxtUD92W08UjbQXDmode8b1vu3KOL0FKo3NitCi74Nua1+RESMdBBIyc1fPATCvA=='
SUMS_FOR=1.5.0

BUN=${1:-/usr/local/bin/bun}
HERE=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)

fail() {
  echo "      Bun: $*"
  exit 1
}

want=$(sed -n 's/.*"packageManager": *"bun@\([0-9.]*\)".*/\1/p' "$HERE/../package.json")
[ -n "$want" ] || fail "package.json'da packageManager yok."
have=$("$BUN" --version 2>/dev/null || echo yok)
if [ "$have" = "$want" ]; then
  echo "      Bun $have (dogru surum)"
  exit 0
fi
[ "$want" = "$SUMS_FOR" ] || fail "bun-surum.sh'deki saglama toplamlari $SUMS_FOR icin, istenen $want."
[ "$(uname -m)" = x86_64 ] || fail "$(uname -m) islemci icin paket tanimli degil."

# AVX2 yoksa normal derleme "Illegal instruction" ile duser; baseline onun icin.
pkg=bun-linux-x64 sum=$SHA_X64
grep -qw avx2 /proc/cpuinfo || { pkg=bun-linux-x64-baseline sum=$SHA_BASELINE; }

# Yeni dosya hedefin yaninda hazirlanir: ayni dosya sisteminde mv tek adimdir.
tmp=$(mktemp -d "$(dirname "$BUN")/.bun-yeni.XXXXXX") || fail "$(dirname "$BUN") klasorune yazilamiyor."
trap 'rm -rf "${tmp:?}"' EXIT
echo "      Bun $have -> $want indiriliyor ($pkg)"
curl -fsS --retry 2 --connect-timeout 10 --max-time 300 -o "$tmp/bun.tgz" \
  "https://registry.npmjs.org/@oven/$pkg/-/$pkg-$want.tgz" ||
  fail "indirilemedi. npm'e cikis kapali olabilir: nc -zv -w 6 registry.npmjs.org 443"
[ "$(openssl dgst -sha512 -binary "$tmp/bun.tgz" | openssl base64 -A)" = "$sum" ] ||
  fail "indirilen dosyanin saglama toplami tutmuyor; kullanilmadi."
tar -xzf "$tmp/bun.tgz" -C "$tmp" package/bin/bun || fail "paket acilamadi."
chmod 755 "$tmp/package/bin/bun"
[ "$("$tmp/package/bin/bun" --version 2>/dev/null)" = "$want" ] || fail "yeni Bun bu makinede calismiyor; eskisi yerinde."

# -L: hedef bir bagsa eski dosyanin kendisi saklansin.
if [ -e "$BUN" ]; then cp -L "$BUN" "$BUN.onceki" || fail "eski Bun saklanamadi; degistirilmedi."; fi
mv -f "$tmp/package/bin/bun" "$BUN" || fail "yeni Bun yerine konamadi; eskisi yerinde."
echo "      Bun $want kuruldu (eskisi: $BUN.onceki)"
