# Biltim 5S — proje notu (önce bunu oku)

Bu dosya, bu repoyu açan her yeni oturumun projeyi baştan öğrenmek zorunda
kalmaması için. Son güncelleme: 28.12.2026. Canlıdaki sürüm `e927dc3`
(28.12.2026 18:20 UTC: genel denetimin düzeltmeleri; aynı gün `2ff30e9`: SSO'da TC kimlik düzeltmesi, `855215a`: nucleus 0.10.363, Bun 1.5, 15.12 notları; öncesi `83a2dd4`, 03.12.2026, kurumsal SSO paneli; 01.12'de Merkez Ekip anahtar kullanıcı, `6090eca`). Kodla çelişen bir şey görürsen kod doğrudur; bu dosyayı düzelt.

## Ne bu proje

5S saha denetimi uygulaması. Müşteri: Çolakoğlu Metalurji (Kalite birimi),
aracı firma Biltim. Akış: Merkez Ekip denetim planlar, denetçi ekibi sahada
(çoğunlukla iPad) soru formunu doldurur, orta/kötü cevaplar "bulgu" olur,
saha sorumlusu bulguyu "sonrası" fotoğrafıyla kapatır, Merkez Ekip denetimi
onaylar, raporlar ve Excel'ler çıkar.

Müşteri istekleri Outlook'tan, satır satır bir Excel ("Notlar ...xlsx") ve
ekli formlar olarak gelir. Satırlara Excel satır numarasıyla atıf yap.

## Harita

```
biltim/
  update.sh                 sunucuda tek komut (Nucleus/deploy/update.sh'i çalıştırır)
  azure-pipelines.yml       ESKİ, kullanılmıyor (olmayan yollara bakıyor)
  docs/e2e-test-matrisi.md  ekran ekran elle test senaryoları
  Nucleus/                  bun + turbo monoreposu
    apps/be-nucleus/        CANLI arka uç (nucleus-core-ts 0.10.363, Bun 1.5, drizzle 0.45.4)
    apps/fe/                CANLI ön yüz (Next.js 16.4, React 19.3)
    apps/be/                ESKİ arka uç, kullanılmıyor (dev script'i kapalı)
    deploy/                 update.sh, biltim-be/fe.service, README.md (teslimat kılavuzu)
```

- `nucleus-core-ts` 0.10.363 (28.12.2026'da 0.10.322'den yükseltildi, aynı gün
  canlıya kuruldu). 0.10.363 = nucleus-core reposunda `db3dcf24`, 0.10.322 = `fd2d54b8`; kaynağı
  okumak için: `git -C <nucleus-core> show db3dcf24:<yol>`. Geri dönüş sürümü: `83a2dd4`.
  Yükseltme yerel bir Postgres'te geliştirme verisinin kopyasıyla denendi: tek şema farkı
  `users.default_roles_pending` kolonu ve onun `user_roles` tetikleyicisi, hiçbir satır, indeks ya da
  kısıt kaybolmadı; Merkez Ekip'e yeni nucleus yetkileri boot'ta eklenir.
- Bun sürümü `Nucleus/package.json` `packageManager`'dadır (1.5.0); sunucuda `update.sh` onu
  `deploy/bun-surum.sh` ile kurar. Sürüm değişirse o betikteki iki sağlama toplamını da değiştir.
- Eski sunucu günlükleri (0.10.363 öncesi) canlı oturum kimliği taşır; kurulumdan sonraki 30 gün
  boyunca eski `journalctl` çıktısı paylaşılmaz (`Nucleus/deploy/README.md`).
- `rateLimit.trustedProxies` AYARLAMA. Next, istemcinin yazdığı `X-Forwarded-For`'u olduğu gibi arka
  uca iletir; 127.0.0.1'e güvenilirse her giriş denemesi başka bir sahte adresle gelip hız sınırını
  sıfırlar. Önce Next'in önüne bu başlığı ezen bir vekil konmalı.
- Sunucuda `npm` çıkışı yoksa `paket-yukle.sh` bu sürümü KURAMAZ: `deploy/paketler` 0.10.322 içindir
  (betik bunu görüp hiçbir şeye dokunmadan durur). npm açılmalı ya da paketler yeniden hazırlanmalı.
  Kökteki `package.json`'da `resolutions` YOK: drizzle sürümü her çalışma alanında
  aynı (0.45.4) yazılır, yoksa iki drizzle kopyası kurulur ve şema nesneleri uyuşmaz.
- Arka uç dosyaları: `src/index.ts` (sunucu), `src/guards/businessRules.ts`
  (5S iş kuralları), `src/guards/findingScope.ts` + `requestGuard.ts` (saha sorumlusu
  lokasyon sınırı, businessRules'tan önce), `src/guards/photoRequired.ts` (R72),
  `src/mail/` (plan postaları), `src/bootFindingFixes.ts` (açılış onarımları),
  `src/guards/caller.ts` (çağıranı ve rolleri bulma),
  `src/routes/biltim.ts` (`/biltim/*`: kullanıcı/rol yönetimi, scope),
  `src/routes/reports.ts` + `locationForm.ts` + `excel.ts` + `photos.ts`
  (`/reports/*`), `src/boot.ts` (açılışta çalışan veri düzeltmeleri),
  `src/db.ts` (ayrı pg havuzu), `config.json` (şemanın ve ayarların kaynağı).
- Ön yüz: `app/(pages)/denetim/page.tsx` (denetim formu + çevrimdışı kuyruk,
  ~5000 satır), `app/_hooks/UseNucleusApi/` (yanıt çeviri katmanı),
  `lib/api/endpoints.nucleus.ts` + `factory.nucleus.ts` (API),
  `app/_utils/routeAccess/` (rol listeleri), `public/offline-sw.js`.

## Komutlar

```bash
# yerel geliştirme (Postgres 16 + Redis 7 gerekir, aşağıdaki kurulum bölümüne bak)
cd Nucleus && bun install && bun run dev        # be-nucleus (1001) + fe (3000)

# arka uç
cd Nucleus/apps/be-nucleus
bun test src                 # ~1290 test, DB gerekmez
bunx tsc --noEmit -p .
bun run gen                  # config.json değişince: src/drizzle/* yeniden üretilir, COMMIT'le

# ön yüz
cd Nucleus/apps/fe
bunx tsc --noEmit -p . --incremental false      # TypeScript 7 (tsgo), saniyeler sürer
bun test app lib                                 # ~1370 test
NEXT_DIST_DIR=.next-verify bun run build         # canlı .next'e dokunmadan derleme denemesi
# sonra: rm -rf .next-verify && git checkout -- tsconfig.json
```

### Yeni bilgisayarda yerel veritabanı (sıfırdan, ~5 dakika)

Canlı veritabanına dışarıdan erişim yok, bağlantısı da paylaşılmaz. Her
geliştirme makinesi kendi yerel veritabanını kurar:

1. Postgres 16 ve Redis 7'yi çalıştır. `Nucleus/docker-compose.db.yml` tam
   Docker kurulumu içindir ve portları dışarı açmaz; yerelde onu kullanma.
   - macOS: `brew install postgresql@16 redis`, sonra
     `brew services start postgresql@16` ve `brew services start redis`.
   - Docker:
     `docker run -d --name biltim-pg -e POSTGRES_PASSWORD=<şifre> -p 5432:5432 postgres:16`
     ve `docker run -d --name biltim-redis -p 6379:6379 redis:7-alpine`.
2. `createdb biltim_v2` (Docker'da: `docker exec biltim-pg createdb -U postgres biltim_v2`).
3. `be-nucleus/.env`'i oluştur. `.env.docker` şablondur. Değişkenler:
   `DATABASE_URL=postgresql://<kullanıcı>:<şifre>@localhost:5432/biltim_v2`,
   `REDIS_HOST=127.0.0.1`, `REDIS_PORT=6379`, `PORT=1001`; üç token secret'ı
   (`ACCESS_/REFRESH_/SESSION_TOKEN_SECRET`) için yeni rastgele değerler;
   `GODMIN_EMAIL` ve `GODMIN_PASSWORD` yerel godmin hesabı için. Şifre yalnız
   ilk açılışta yazılır.
4. `cd Nucleus && bun install`, sonra arka ucu BİR KEZ başlat ve
   `curl localhost:1001/health` 200 dönünce kapat:
   `cd apps/be-nucleus && bun run src/index.ts`. Nucleus bu açılışta tabloları,
   claim'leri ve godmin hesabını kurar.
5. Rolleri, 5S adımlarını ve soruları yükle, sonra rol yetkilerini ver:
   `psql -d biltim_v2 -f seed-local-dev.sql` ve
   `psql -d biltim_v2 -f roles-nucleus-claims.sql` (be-nucleus içinden).
6. Arka ucu yeniden başlat. Log'da `[boot] N rol yetkisi eklendi` görünür.
   godmin ile gir, test kullanıcılarını Kullanıcılar ekranından oluştur.

Seed'deki sorular yer tutucudur; puan kurallarını (5.1, 5.5) denemeye
yeter. Bu yol 10.11.2026'da boş bir veritabanında baştan sona denendi.
- `fe/.env` git'te ve `localhost:1001`'i gösterir. Bir makinede
  `fe/.env.local` varsa onu ezer. Founder'ın Mac'indeki `.env.local` 4001'i
  gösteriyor, `be-nucleus/.env` ise `PORT=1001` diyor. Arka uç 1001'deyken ön
  yüz 4001'e giderse "fetch failed" görürsün; ya `.env.local`'ı kaldır ya da
  ön yüzü `AUTH_API_URL=http://localhost:1001` ile başlat.
- `biome check` kalite kapısı değil: dosyalarda yüzlerce eski uyarı var.
  Tip hatası ise kapıdır: `next build` tip kontrolü yapar, tek hata canlı
  kurulumu durdurur.

## Canlıya teslimat (tek yol)

1. Kodu `main`'e push'la (GitHub `fatih18/biltim`). Push sunucuya hiçbir şey
   kurmaz. Repoda `.github` yok; `azure-pipelines.yml`'de `trigger: main`
   duruyor ama eskimiş, bağlı bir Azure hattı olup olmadığı repodan
   anlaşılmıyor.
2. Founder sunucuda çalıştırır: `cd /root/apps/biltim && bash update.sh`.
   Bu komutu sen çalıştırmazsın; ne zaman çalışacağına founder karar verir.

**Sunucu GitHub'a çıkamıyorsa (03.12.2026'da böyleydi; 28.12.2026'da github.com ve registry.npmjs.org 443 açık ölçüldü):** müşteri ağı dışarı giden
HTTPS'i ada göre (SNI) kesiyor: `github.com`, `registry.npmjs.org`, `www.microsoft.com`
443'te "Connection reset by peer", 80 ve IP ile TLS açık. Bunu aşmaya çalışma (müşterinin
güvenlik denetimi); kalıcı çözüm bilgi işlemin github.com 443'ü açması. O zamana kadar kod
git bundle olarak jump server panosundan verilir:
1. Yerelde `git bundle create x.bundle main ^<sunucudaki HEAD>`, `base64 -w 76`, 800 satırlık
   parçalar; her parça `cat >> /tmp/biltim.b64 <<'EOF'` … `EOF` içine sarılır (~60 KB).
2. Parça dosyası (çalışma klasöründe, git dışı) PSM sayfasına geçici bir dosya girişiyle
   yüklenir, sayfa içinde okunup Clipboard Control kutusuna konur, PuTTY'de sağ tık
   (yapıştırma ~40 sn); her parçadan sonra `wc -l` ve `sha256sum` yereldekiyle karşılaştırılır.
3. `openssl base64 -d -in /tmp/biltim.b64 -out /tmp/biltim.bundle && git bundle verify …`,
   sonra `git fetch /tmp/biltim.bundle main:refs/remotes/origin/main && git merge --ff-only
   origin/main`, sonra `bash update.sh nopull`. Paket değişikliği bu yolla taşınamaz (45 MB'lık
   parçalar panoya sığmaz).

`update.sh` sırasıyla şunları yapar:
- Sunucuda elle değiştirilmiş takipli dosya varsa durur.
- Veritabanı yedeği alır (`Nucleus/deploy/backup.sh`, kısayol `bash yedek.sh`; `pg_dump` özel
  biçim, `/root/biltim-deploy/yedek/`, en yeni 5). Yedek alınamazsa hiçbir şeye dokunmadan
  durur; bilerek yedeksiz güncellemek için `bash update.sh yedeksiz`. (01.12.2026'dan beri;
  `update.sh` kendini pull'dan önce okuduğu için bu adım sunucudaki ilk çalıştırmada yoktu.)
- `git pull --ff-only` yapar (120 sn zaman aşımı).
- Paketler değiştiyse `bun install --frozen-lockfile` çalıştırır.
- Ön yüzü `.next-build`'e derler.
- Arka ucu yeniden başlatır ve `:1001/health`'i bekler.
- `.next`'i takas edip ön yüzü yeniden başlatır ve `:3000/login`'i bekler.
- Kurulum ya da derleme başarısız olursa kodu eski commit'e geri alır; site
  eski sürümle devam eder. Ön yüz yeni sürümle kalkmazsa yalnız ön yüzün
  derlemesi geri alınır, arka uç yeni kodda kalır (çıktı bunu yazar).
  `bun install` yarıda kalırsa `node_modules` karışık kalabilir.

Sonunda `TAMAM. Calisan surum: <sha> <mesaj>` yazar. Diğer kipler:
`bash update.sh status`, `nopull`, `geri`, `yedeksiz`. Kayıt dosyası:
`/root/biltim-deploy/update.log`.

Sunucu: `172.26.16.27`, düz HTTP. systemd servisleri `biltim-be` (1001) ve
`biltim-fe` (3000). Repo `/root/apps/biltim`. Bun her zaman
`/usr/local/bin/bun` olarak çağrılır; `/snap/bin/bun` ölü bir bağlantıdır.

### Teslimat tuzakları
- **Deploy SQL çalıştırmaz.** Repodaki `.sql` dosyaları yalnız elle
  çalıştırıldıkları makinede etkili oldu. Her kurulumda olması gereken veri
  düzeltmesi, rol yetkisi ya da indeks `src/boot.ts`'e (`applyBootFixes`,
  `GRANTS`) idempotent kod olarak girer. Boot adımı başarısız olursa yalnız
  `[boot]` önekiyle log'a düşer, API yine açılır.
- **`roles-nucleus-claims.sql`'i yeniden çalıştırmak** beş rolün yetkilerini
  silip kendi setini yazar. Bu sette boot'un eklediği yetkilerin çoğu yok:
  denetim/cevap düzeltme, `get.roles`, `get.user_roles` ve denetçinin
  `planned_date` / `date_change_count` yetkisi. Arka uç yeniden başlayana kadar
  ilgili ekranlar 403 verir ya da tarih sessizce kaydedilmez.
- **`update.sh`'in kendisi değiştiyse (28.12.2026'da Bun 1.5'e geçişte böyle kuruldu):** `git pull --ff-only`, sonra
  `bash update.sh nopull`. Doğrudan `bash update.sh` sunucudaki ESKİ betiği çalıştırır (pull'dan önce
  belleğe okunur) ve Bun adımını atlar. npm çıkışı gerekir (yeni nucleus + Bun dosyası).
- **`config.json` değiştiyse** yerelde `bun run gen` çalıştırıp
  `src/drizzle/*`'ı aynı commit'e koy. Sunucu şema üretmez. Ön yüz de
  `config.json`'u derleme anında okur.
- **Paket değişikliği** `bun.lock` ile birlikte commit'lenmeli (frozen
  lockfile). Sunucunun dışarı (npm, github 443) çıkışı çoğu zaman kapalı:
  paket değişen bir teslimat ağ açılana kadar bekleyebilir. Yazı tipleri bu
  yüzden yerel (`next/font/local`); Google Fonts ekleme.
- **Sunucuda elle derleme ya da dosya düzenleme yapılmaz.** `next build`
  hedef klasörü baştan siler; 29.09'da canlı `.next`'e derlemek siteyi
  düşürdü. Kirli dosya ağacı da `update.sh`'i durdurur.
- `AUTH_API_URL` ön yüze **derleme anında** gömülür (`/cdn`, `/files`,
  `/reports` rewrite'ları). Adres değişirse yeniden derlemek gerekir.
- Arka uçta `PORT` yoksa sunucu 1002'ye düşer ve ön yüzle bağlantı kopar.
  `PORT` yalnız sunucudaki git dışı `.env`'de tanımlı.
- systemd servis dosyaları git'ten otomatik kurulmaz. Değiştirirsen elle
  `/etc/systemd/system`'e kopyalanıp `daemon-reload` yapılmalı. Ayrıca
  `StartLimitIntervalSec` yanlış bölümde (`[Service]`) duruyor; systemd onu
  yok sayıyor.
- Yüklenen fotoğraflar `apps/be-nucleus/storage/` altında, git dışında.
  Silme ya da `git clean` etme.
- `Nucleus/package.json`'daki `db:*` komutları ESKİ arka uca (`apps/be`)
  aittir. `bun run db:reset` onay sormadan (`--yes` gömülü)
  `DROP SCHEMA main CASCADE` çalıştırır ve DATABASE_URL yoksa `apps/be/.env`'e
  düşer (DB adı `biltim`, canlıyla aynı). Bunları çalıştırma; şema
  `be-nucleus`'ta `bun run gen` ile üretilir, nucleus açılışta uygular.

## Sunucuya erişim (founder'ın tarayıcısından)

**En kısa yol (28.12.2026'da denendi):** Alero hesap listesinde `root` / `172.26.16.27` satırı → Connect →
sebep yaz (müşterinin kaydına founder'ın adıyla geçer, metni ona onaylat) → HTML5. Şifreyi kasa kendisi
verir, doğrudan `root@bltm-5s` açılır; jump host ve PuTTY gerekmez. Oturum kasaya founder'ın telefonuyla
(QR) açılır. Bu terminalde uzun satır harf kaybeder: komutu ~30 karakterlik parçalarla yaz, Enter'dan önce
ekrana bak, iş bitince `exit`. Claude şifre yazmaz. Bazen PuTTY "host key is not cached" diye sorar: sunucunun
ed25519 parmak izi (MD5) `3e:97:11:08:90:6c:be:8a:a6:42:1d:ce:8e:20:e2:7b` (28.12.2026'da jump host'tan da
aynı okundu). Aynıysa "No" (kaydetmeden bir kez bağlan); farklıysa Cancel ve founder'a söyle.

Eski yol CyberArk Alero → PSM-RDP jump host (`172.16.19.43`). İçinde PuTTY
(root@bltm-5s) ve sitenin açık olduğu bir Chrome var. Claude bunu founder'ın
Chrome'undaki PSM sekmesinden görebilir; kurallar:

- PSM sekmesini **yenileme**, giriş düşer. Sitenin uzak Chrome'u yenilenebilir, ama
  yalnız uzak Chrome'un kendi yenile düğmesine TIKLAYARAK: eklentiyle gönderilen `F5`
  tuşu uzak masaüstüne gitmez, PSM sekmesinin kendisini yeniler (03.12.2026'da oturumu
  düşürdü).
- Komut yazmanın güvenli yolu Alero'nun "Clipboard Control" kutusudur (sayfadaki
  `textarea`): kutuya metni koy, PuTTY'de sağ tıkla, yapıştırılır; Shift'li karakterler ve
  Türkçe klavye sorunu olmaz. Ctrl tuşları (Ctrl+C, Ctrl+V) uzak tarafa güvenilir gitmez.
  Shift'siz kısa komutlar (`git log`, `wc -l /tmp/x`) doğrudan yazılabilir; arka arkaya
  yazılan komutlar birbirine karışır.
- Uzak masaüstünde odak kayar. Önce imleci getir, sonra tıkla; tıklama
  bazen PuTTY penceresine gider.
- Terminale yazmak riskli: Türkçe klavye Shift'li karakterleri bozar
  (`| " & { } : $`) ve uzun satırlar bozulur. Sunucuda yapılacak her iş,
  repoya commit'lenmiş bir betik olarak gider ve founder kısa bir komutla
  çalıştırır. Canlı terminale komut yazmak izin katmanında reddedilebilir.
- Canlıda yalnız bak: kayıt, gönderim ya da indirme yapma. Müşteri ortak
  godmin hesabı kullanıyor; o hesapla başka yerden giriş yapmak müşteriyi
  oturumdan atabilir.
- Oturum gün içinde düşer. Bu uygulamayı etkilemez; yalnız ölçme imkânın
  kesilir.

## Roller ve yetki modeli

| DB adı | Türkçe | Yetki |
|---|---|---|
| `godmin` | godmin | her şey. Uygulamanın kendi kontrolleri `users.is_god` VEYA `godmin` rolünü kabul eder; nucleus'un jenerik CRUD'u yalnız `godmin` ROLÜNE bakar |
| `Super Admin` | Super Admin | yönetici |
| `Content Manager Core Team` | Merkez Ekip | yönetici: planlar, onaylar, düzeltir, kullanıcı yönetir |
| `Manager` | Müdür | planlar, her şeyi görür; **onaylayamaz**, tamamlanmış denetimi düzeltemez |
| `Field Manager` | Saha Sorumlusu | sonrası fotoğrafıyla bulgu kapatır; yalnız KENDİ lokasyonunun bulgularını okur/yazar (sunucuda: `guards/findingScope.ts`, liste okumasına zorunlu lokasyon süzgeci eklenir; çift rollü Denetçi+Saha Sorumlusu yalnız lokasyon ya da `client_finding_id` süzgeçli liste okuyabilir) |
| `Auditor` | Denetçi | denetim yapar, bulgu ekler; bulgu değiştiremez |

**Merkez Ekip = anahtar kullanıcı (01.12.2026, 30.11 notları satır 34):** Merkez Ekip rolü
uygulamada godmin'e eşittir. Uygulamanın kontrolleri (`callerById` → `isGod`, ön yüz `isGodminUser`)
onu godmin sayar; nucleus tarafında her aktif Merkez Ekip kullanıcısına `godmin` ROLÜ türetilmiş
olarak verilir (`src/keyUsers.ts`: boot'ta ve her rol değişiminde aynı işlemde, ayrıca
`keyUserWorker.ts` dakikada bir; türetilmiş satır `created_by = DERIVED_MARK`), rol alınınca
geri alınır ve kişinin oturumu kapanır. Boot, elle godmin verilmiş hesabı Merkez Ekip'e çevirir.
Sistem hesabı yalnız `users.is_god` bayrağıdır (`isSystem`): silinemez, kilitlenemez, rolü
değişmez; kimse kendine dokunamaz, en az bir anahtar hesap kalır; sistem rol adları ayrılmıştır
(`guards/accountSafety.ts`, `roleNameRule.ts`, `routes/accountRails.ts`,
`routes/userRoleChange.ts`). nucleus'un `/auth/admin/*`, jenerik `/users`, `/userRoles` uçları ve
sistem rolleri yalnız sistem hesabına açıktır (`onRequest` guard'ı; nucleus yükseltmesinde yeniden
bak). Boot, Merkez Ekip'e bütün claim'leri ekler. Gerçek Postgres'te transaction + ROLLBACK ile
denendi (verme, geri alma, elle verilmiş satır, is_god, ikinci geçiş, yeniden etkinleştirme).

Türkçe adlar `roles.alias`'ta tutulur. Kodda iki ana liste var:
`CENTRAL_ROLES` (Merkez Ekip, Super Admin, Müdür; planlama yetkisi) ve
`ADMIN_ROLES` (Müdür hariç; onay, düzeltme, kullanıcı yönetimi). Bu listeler
`guards/caller.ts` ve `fe/app/_utils/routeAccess`'te tanımlı. Ayrıca
`/reports/*`'ı açan `REPORT_ROLES` (`src/routes/reports.ts`) ve Header
menüsünde elle kopyalanmış rol kontrolleri (`Header/ClientSide`) var. Bir rol
kuralını değiştirirken bunların hepsine bak. godmin'i her kontrolde ayrıca say:
`hasPrivilege(roles, list, isGod)` ve `isGodminUser`.

- godmin'in iki yolu: `users.is_god` bayrağı (uygulamanın kendi kontrolleri) ve
  `godmin` rolü (nucleus'un jenerik CRUD'u: `POST /fiveSAudits`, `POST /fiveSFindings`
  dahil). Boot'taki `grantGodminRole` (`src/godminRole.ts`) bayraklı her hesaba rolü
  de verir. Ön yüzde menü ve ekran kontrolleri `isGod`'u `hasPrivilege` /
  `routeAccess/menuAccess` üzerinden sayar; rol adına tek başına bakma.
- Denetim ekranında hangi planın açılacağı `denetim/_utils/planChoice.ts`'de
  karar verilir: ana sayfadan tıklanan plan (`?planId=`) her zaman kazanır, açılamıyorsa
  sebep ekranda yazılır ve başka plan sessizce açılmaz. Merkez Ekip, Super Admin ve
  godmin her planı görür ve kendi lokasyonununkini de başlatır (sunucudaki #27
  `isAdmin` istisnası); Müdür her planı görür ama kendi lokasyonunu başlatamaz;
  denetçi yalnız kendi ekibinin planlarını görür.

Plan durumu: `planned` → denetçi gönderince `pending_approval` → Merkez Ekip
onaylayınca `completed` (bir de `cancelled` var). Planlı tarihi ekip lideri
ve Müdür en fazla 2 kez değiştirebilir. Merkez Ekip, Super Admin ve godmin
sınırsız değiştirir ve hak harcamaz (22.10 notları satır 34, `16ba539`).
Tamamlanmış ya da onay bekleyen denetimin tarihini yalnız yöneticiler
(`ADMIN_ROLES`) değiştirir.

**Reddet** (22.10 notları satır 30; müşteri başka bir tarif yazmadı, "düzeltmeye
geri gönder" olarak tasarlandı): bir yönetici (`isAdmin`) `pending_approval`
bir planı gerekçeyle (5–500 karakter) `POST /biltim/plans/:plan_id/reject` ile
`rejected` ("Düzeltme Bekliyor") yapar. Denetim ve cevapları silinmez; planın
ekibi (lider ya da aktif üye) ya da bir yönetici düzeltme akışında (`editAudit`)
düzeltip aynı `audit_id` ile yeniden gönderir (`rejected` → `pending_approval`).
`rejected` hâlâ açık plandır (lokasyon/ekip silmeyi engeller), tarihini yalnız
yönetici değiştirir. Jenerik CRUD ile `status: 'rejected'` yazılamaz;
`rejection_reason`, `rejected_at`, `rejected_by` yalnız Reddet rotasına aittir.
Her ekip üyesine `audit_rejected` türünde bildirim gider. Bir yönetici
reddedilmiş planı ekip yeniden göndermeden doğrudan da onaylayabilir (bilinçli).
Kodda: `guards/rejectedPlan.ts`, `routes/planReview.ts`, ön yüzde
`app/_utils/planReview`. Ana sayfada reddedilmiş plan TEK satırdır: Durum hücresinde
"Düzeltme Bekliyor" rozeti, yetkili kişiye "Düzelt" düğmesi ve açılır "Düzeltme sebebi"
(`(home)/_components/RejectedStatusCell.tsx`; 30.11 notları Sayfa 11).

- Reddet'in düzeltme akışı denetim ve cevap satırlarını yazar, bu yüzden
  `Auditor` rolüne `put/patch.five_s_audits` ve `…five_s_audit_answers` TABLO
  düzeyinde verildi (`src/boot.ts`). Tablo yetkisi nucleus'un kolon süzmesini
  kapatır (aşağıdaki kolon yetkisi tuzağı); sınır yalnız `businessRules.ts`'teki
  kuraldır: reddedilmiş planın ekibi ve yöneticiler dışında 403. Bu kuralı gevşetme.
  Yönetici olmayanlar için denetim yazımında yalnız puanlar, `auditor_name` ve
  `audit_date` açıktır; `is_active`, `plan_id`, `source`, `client_submission_id`,
  `department_name`, `location_id`, `auditor_id`, `period_id` yazılamaz
  (`guards/rejectedAuditWrites.ts`, bir YASAK listesidir: `five_s_audits`'e kimlik
  ya da bağ kolonu eklersen listeye de ekle). Müdür planlama yetkisi gereği
  reddedilmiş planın takımını/lokasyonunu hâlâ değiştirebilir; yapamayacağı şey
  planı ekibin düzeltmesi olmadan durumdan çıkarmaktır.
- Tekil bulgu formundaki "Ekip" alanı kişinin gerçek denetim ekibini gösterir
  (lider ya da aktif üye); ekibi yoksa alan görünmez. Eski kayıtlardaki
  "Ekip: <rol adı>" satırı ekranda (`userTeams.ts`) ve Excel'de
  (`routes/teamLine.ts`) ayıklanır, veritabanına dokunulmaz. Denetimde girilen tekil
  bulgu taşıyıcı satırın `form_title`'ında denetimin adını taşır (R74); bu değişiklik
  öncesi kayıtlar "Tekil Bulgu" kalır.
- Raporlar: lokasyon adı eşleşmesi `routes/locationMatch.ts` (`locationKey`: Türkçe
  katlama, boşluk, görünmez karakter); saha sorumlusu yalnız kendi lokasyonlarının
  ve yalnız TAMAMLANMIŞ denetimlerin raporunu görür (`auditReport.ts`,
  `locationFormAccess.ts`, `locationFormAudits.ts`). Bulgu Excel'lerinde öncesi ve
  sonrası fotoğrafı gömülür; rapor başına en çok 300 fotoğraf / 80 MB
  (`photoReport.ts` `REPORT_PHOTO_LIMITS`), aşılan sayfa notunda sayılır. Fotoğraflar
  olduğu gibi saklanır, Excel'e girerken küçültülür (`photoShrink.ts`, `Bun.Image`: 1600 px, dik
  çevrilir; küçültülemezse özgünü girer ve log'a `[report-photo] fotoğraf küçültülemedi` düşer); `/reports` vekilinin zaman aşımı 3 dakika
  (`next.config.ts`). Gerçek fotoğraflarla boyut ve süre ÖLÇÜLMEDİ.
- Müdür onay bekleyen ya da tamamlanmış denetimin bulgusunu silemez, pasife alamaz
  ve başka denetime taşıyamaz (`guards/findingDelete.ts`); yönetici yapabilir.
  Düzeltme ekranında yönetici her bulgunun tipini, açıklamasını, faaliyetini ve terminini
  "Düzenle" ile değiştirir (`denetim/_components/FindingEditModal`, `_utils/findingEdit.ts`;
  yer ve fotoğraflar oradan değişmez). Tip değişince açıklamadaki "Bulgu Tipi:" satırı da değişir.
- Açık bulgusu olan soruda (önceki denetimden de olsa) Orta/Kötü seçilince ne bulgu detayı
  ne açıklama istenir; "İyi" ise hiç seçilemez (`singleFinding.ts` `questionHasFinding`,
  `goodWithOpenFinding`; 30.11 notları Sayfa 4 ve 8). Sunucu da aynı lokasyonda o soruya bağlı
  açık bulgu varken `rating='good'` cevabı 422 ile reddeder (`guards/goodWithOpenFinding.ts`;
  saklı cevabı zaten İyi olan düzeltme yeniden denetlenmez).
- Öncesi fotoğrafı (15.12 notları satır 30): yalnız Merkez Ekip, Super Admin ve godmin değiştirir,
  ekler, kaldırır; Bulgular ekranındaki "Değiştir" ve denetim düzeltmesindeki "Düzenle"den.
  Sunucu kuralı `guards/beforePhotoWrites.ts`: başkası 403, fotoğraf zorunlu sorunun son fotoğrafı
  silinirse 422. Bulgular ekranının üstünde durumların anlamı yazar (`StatusMeaning.tsx`, satır 46).
- "Rolleri Yönet" penceresi kapalı olmanın gerçek sebebini yazar (`routes/roleEditReason.ts`, satır 34).
  Merkez Ekip rolü 28.12'de gerçek istekle bir Super Admin'e verildi (200); verilemeyen durumlar: kişinin
  kendi hesabı, sistem hesabı, veren kişinin Merkez Ekip olmaması.
- Rol adları ekranda Türkçe görünür: `app/_utils/roleLabel` (önce `roles.alias`, sonra sabit
  tablo). DB adları tanımlayıcıdır, değiştirme. `/biltim/users/roles` `alias` döner.
- Raporlar yalnız "canlı" denetimleri sayar: planı yoksa ya da planı duruyor, aktif ve
  `cancelled` değilse (`routes/reportQueries.ts` `LIVE_AUDIT`). Ana sayfadan plan silmek
  denetim satırını ve bulgularını SİLMEZ (yetim denetim kalır); yeni bir denetim sayan
  sorgu da `LIVE_AUDIT` kullanmalı. Pano ve rapor Excel'lerinde bulgular da yalnız canlı
  denetimin bulgusuysa sayılır (`LIVE_FINDING`, `fWhere`; lokasyon formu Excel'i dahil).
  Bulgular sayfası ve onun Excel'i bu süzgeci kullanmaz (bulgular orada iş listesidir).
  Excel fotoğrafları hücreye iki köşeden bağlıdır (`editAs: 'twoCell'`, `photoPlacement.ts`,
  `photoAnchors.ts`); raporlarda "Bulgu Tipine Göre" grafiği ve Excel'i var.

### 28.12.2026 denetiminde eklenen kurallar
- **Plan silme** (`guards/planRemoval.ts`, ön yüz `app/_utils/planRemoval`): denetimi kaydedilmiş, onaydaki,
  reddedilmiş ya da tamamlanmış planı yalnız Merkez Ekip, Super Admin ve godmin siler, pasife alır, iptal eder.
  Müdür boş planı siler. Dönem planı silinirken önce bütün alt planlara bakılır, biri yasaksa hiçbiri silinmez.
- **Plan başına tek denetim** (`guards/oneAuditPerPlan.ts`): aynı plana ikinci denetim 409. Yarıda kesilen gönderim
  kaldığı yerden sürer: form `client_submission_id`'yi göndermeden önce cihazda saklar
  (`denetim/_utils/resumeSend.ts`), aynı kişi aynı cihazda yeniden kaydedince yalnız eksik yanıt ve bulgular gider;
  yanıtlar değişmişse gönderilmez ve sebebi yazılır. Bilinen sınır: aynı anda gelen iki denetim ikisi de geçebilir.
- **Giriş kapısı** (`guards/loginGate.ts`): hesap adı taşımayan giriş isteği nucleus'un hız sayacına ulaşmadan 422
  alır; yoksa tek boş istek herkesin girişini bir dakika kapatıyordu. `/sessions/approve|reject` 404: giriş onayı
  özelliği açılırsa bu satır kalkmalı. `NODE_ENV=production` iken `/docs` kapalı.
- **Sistem Durumu** (`/sistem-durumu`): Merkez Ekip, godmin ve Super Admin (`config.json` `monitoring.*.allowRoles`).
  Canlı görüntüdür, 30 sn'de bir kendini yeniler; alarm ya da e-posta göndermez. **Denetim Kayıtları** (`/logs`) yalnız
  Merkez Ekip ve godmin: nucleus `audit_logs` için claim tanımaz.
- Entegrasyon ayarı değişiklikleri `secretsAudit.ts` tetikleyicisiyle Denetim Kayıtları'na düşer (değer yazılmaz).
- **Pasif soru** formda sorulmaz ve sayılmaz; düzeltmede, o denetimin zaten cevapladığı pasif soru görünür
  (`denetim/_utils/askedQuestions.ts`). Yeni sorunun kodu kullanılan en büyük kodun bir fazlasıdır
  (`ana-veri-yonetimi/_utils/nextQuestionNumber.ts`); satır sayarak kod verme, silinen soruda çakışır.
- **Rapor grafikleri**: renkler `globals.css`'teki `--chart-*` değişkenlerinden gelir, lokasyon/ekip grafikleri tek
  bileşendir (`ReportsDashboard/_components/CategoryBarChart.tsx`), dar ekranda yana kayar.
- Açılış günlüğündeki "Mode: development" yalnız etikettir; `NODE_ENV=production` servis dosyasındadır, `/docs` 401 verir.
- Doğrulanan (28.12.2026): be 1331, fe 1422 test; altı rolle Kadraj taraması (konsol hatası ve düşen istek 0); fotoğraf
  küçültme sunucunun kendisinde (Linux) denendi. Denenmeyen: iPad'de çevrimdışı kuyruk, e-posta gönderimi, gerçek IdP
  girişi, canlıda hesapla ekran kontrolü, yetki sınırlarını zorlayan ayrı bir test. Arka uç 1001 portu iç ağdaki
  bütün arayüzleri dinler; dışarı açılacak olan yalnız ön yüzdür (3000).

## İstek nasıl akıyor (en çok buradan hata çıkar)

```
tarayıcı → Next server action (factory.nucleus.ts, AUTH_API_URL)
        → be-nucleus: onRequest = requestGuard (findingScope → businessRules) → nucleus inbound guard → auth
        → nucleus jenerik CRUD (/fiveSFindings ...)   veya   host route (/biltim, /reports)
```

- **`businessRules.ts` auth'tan ÖNCE çalışır.** Burada `x-user-id` gibi
  başlıklar hâlâ istemcinin gönderdiğidir; onlara güvenme. Çağıranı
  `resolveCaller` ile oturum çerezinden (`nucleus_session_token` →
  `main.user_sessions`) bul. Çağıran bilinmiyorsa 401 dön, 400 değil
  (aşağıdaki çevrimdışı kuyruk maddesine bak).
- Ön yüz istemcisi gövde anahtarlarını **camelCase** gönderir
  (`plannedDate`). İstemci iç içe nesneleri de çevirir, dizilerin içine
  girmez. Guard kendi kopyasında yalnız üst düzey anahtarları `toSnakeKeys`
  ile snake_case'e katlar; nucleus gövdeyi gönderildiği gibi alır. GET
  parametreleri olduğu gibi gider.
- Guard yol ve gövde kimliklerini küçük harfli kanonik UUID'ye çevirir.
  Büyük harfli kimlikle kuralların atlandığı bir açık vardı; yeni kuralda
  da aynı yardımcıyı kullan.
- **Host route'lar** (`/biltim/*`, `/reports/*`) auth'tan SONRA çalışır ve
  `x-user-id` orada güvenilirdir. Ama nucleus bu rotalarda claim kontrolü
  yapmaz; rol kontrolünü kodda sen yazarsın (`adminOnly`, `callerById`,
  `REPORT_ROLES`). Bir rotanın kullandığı her query parametresi `query`
  şemasında tanımlı olmalı; tanımsız olanları router sessizce atar.
- Jenerik CRUD yetkisi her istekte DB'deki `role_claims`'ten okunur. Boot'ta
  eklenen bir yetki hemen geçerli olur. Claim adları snake_case'dir
  (`put.five_s_audit_plans.planned_date`), API yolları camelCase'dir
  (`/fiveSAuditPlans`).
- **Kolon yetkisi tuzağı:** nucleus, yetkisi olmayan kolonları gövdeden
  sessizce siler ve 200 döner. Ekran "kaydedildi" der, hiçbir şey yazılmaz.
  Örnek: denetçinin planlı tarih değişikliği. Kolon bazında yetki
  verilecekse role tablo yetkisi (`put.five_s_findings`) verme: tablo yetkisi
  kolon süzmeyi tamamen kapatır.
- `user_roles` jenerik yazımı ve nucleus'un `/auth/admin/*` kullanıcı uçları
  yalnız godmin'e açık. Merkez Ekip bu işleri `/biltim/users*` host
  route'larıyla yapar. Bu rotalar rütbe kuralını uygular: godmin hesabına ve
  kendinden üstteki hesaba dokunulmaz. Kişi kendi hesabını silemez,
  kilitleyemez, kendi rolünü değiştiremez (şifre belirleme ve kilit açma
  uçlarında bu kontrol yok).
- Jenerik `PATCH users {is_locked:false}` 200 döner ama hiçbir şey yapmaz;
  kilidi `/biltim/users/unlock` açar. Bildirimler `/notifications/*/seen`
  uçlarıyla okundu yapılır; jenerik PATCH denetçiye 403 verir.
- **PUT eksik gövdeyi reddeder, PATCH kabul eder.** nucleus `PUT` tablonun zorunlu kolonlarının
  hepsini ister, eksikse 400 "Validation failed" döner. Soru formu bu yüzden "Fotoğraf zorunlu"
  anahtarını kaydedemiyordu (15.12 notları satır 72). Kısmi kayıt yapan ekran `PATCH_*` kullanır.
- **Bildirim `type`'ı okurken kaybolur:** nucleus doğrulama dışındaki her türü `system` diye döner;
  zilin yönlendirmesi olayı `source` önekinden okur (`app/_utils/notificationTarget`, satır 63/70).
- **Liste tavanı:** nucleus `limit` ne olursa olsun en fazla 200 satır verir
  (limit verilmezse 20). Uzun listeleri sayfa sayfa oku (`readAllPages`,
  `useServerList`); büyük limitle çekip tarayıcıda süzme.
- Ön yüz `UseNucleusApi` her yanıtı çevirir: zarfı açar, `{items, meta}`'yı
  `{data, pagination}`'a çevirir, camelCase anahtarlara snake_case
  ikizlerini EKLER. Ekranlar snake_case okur. Ekranların eski filtre ve
  sıralama dili (`{col: v}`, `_gte/_lte`, `orderBy`) burada çevrilir.
  `GET /users` profil ve rol getirmez. Profilleri hook `GET_USERS` için
  kendisi ekler; roller için `app/_utils/userRoles`'taki `attachRoles` ve
  `usersWithRole` yardımcılarını kullan.
- Callback API'de `onErrorHandle(errors, code)`. HTTP kodunu kaybeden bir
  sarmalayıcı, bilinçli bir reddi sonsuza kadar yeniden denenen bir kuyruk
  kaydına çevirir. Üretilmiş bir action nesnesini React bağımlılık
  listesine koyma: her istekte yeni nesne olur, sonsuz istek döngüsüne girer
  (saniyede 20 istek ölçüldü).
- `/cdn/<id>` dosyanın baytlarını verir, `/files/<id>` DB satırını (JSON)
  verir. Resimler için `resolvePhotoUrl` ve `buildFileUrl` kullan.
- `app/api` route handler YOK, ekleme. Proxy gerekiyorsa Next rewrite ya da
  server action kullan. Eski `@/lib/api` istemcisini kullanma; canlı olan
  `factory.nucleus` / `endpoints.nucleus`. Yeni bir host route yazınca onu
  `endpoints.nucleus.ts`'in `custom` bloğuna elle ekle.

## Microsoft ile giriş (Entra ID SSO)

- Akışı nucleus yürütür: `config.json` `authentication.oauth.providers.microsoft`,
  rotalar `/auth/oauth/microsoft` ve `/callback`. Ön yüz bunları `next.config.ts`
  rewrite'ıyla aynı host'tan geçirir (çerezler ve 302'ler olduğu gibi gelir).
- Entegrasyonlar ekranının başındaki "Uygulama kaydı" kutusu (`entegrasyonlar/_components/SsoHandoff`)
  kullanıcıların açtığı adresten Redirect URI'yi kendisi kurar, tek tuşla kaydeder ve müşterinin
  kimlik ekibine gidecek hazır mesajı (Entra ayarları + geri istenen üç değer) kopyalatır ya da
  e-posta taslağı olarak açar. Adres düz http bir IP ise (bugünkü jump server kurulumu) mesaj
  önce iç alan adı + sertifika ister ve Redirect URI `https://<alan-adi>/…` yer tutucusuyla
  gider, kaydedilmez. Kopyalama düz http'de de çalışır (`app/_utils/copyText`).
- Dört değer (Tenant ID, Client ID, Client Secret, Redirect URI) godmin'in
  **Entegrasyonlar** ekranından (`/entegrasyonlar`, eski adı Giriş Ayarları) girilir; nucleus'un `secrets`
  deposunda (`main.nucleus_secrets`) AES-256-GCM şifreli durur, yeniden başlatma
  gerekmez (en geç 30 sn). Yedek katman: sunucu `.env`'inde `AZURE_AD_*`.
  `/secrets/*` yalnız godmin'e açık (nucleus'un kendi kapısı).
- Ana anahtar: `.env`'de `NUCLEUS_SECRETS_KEY` varsa o, yoksa `SESSION_TOKEN_SECRET`'tan
  HMAC ile türetilir (`src/sso/secretsKey.ts`). `SESSION_TOKEN_SECRET` değişirse kayıtlı
  değerler okunamaz ve yenisi de kaydedilemez (409): eski anahtar geri konur ya da
  `main.nucleus_secrets` satırları silinip değerler ekrandan yeniden girilir.
- Dördü tamam değilse giriş sayfasında düğme görünmez (`GET /biltim/sso`, oturumsuz,
  `authorization.publicPaths`) ve `src/sso/gate.ts` `/auth/oauth/microsoft*`'ı
  `/login?error=sso_not_configured`'a çevirir. Sebep: tenant yokken nucleus çok kiracılı
  "common" adrese düşer.
- `autoCreateUser: false`: yalnız Kullanıcılar ekranında açılmış hesaplar girer; eşleşme
  e-postayla (tek kiracıda Microsoft e-postayı doğrulanmış sayar). Rol yine o ekrandan.
- **Canlıda çalışması için müşteri işi:** Entra, localhost dışında yalnız https Redirect URI
  kabul eder; site düz http (`172.26.16.27`) olduğu sürece SSO çalışmaz (iPad çevrimdışı
  konusuyla aynı HTTPS işi). Sunucunun `login.microsoftonline.com` ve `graph.microsoft.com`
  adreslerine 443 çıkışı açık olmalı.
- SSO girişinde `deviceHint` gitmez: aynı kişi iki bilgisayarda aynı tarayıcıyla girerse
  ilki kapanır (kişi başına hesap olduğu için ortak hesap sorunu yok).

## Kurumsal SSO (müşterinin kendi kimlik sunucusu, OIDC / SAML 2.0)

- Müşterinin SSO'su Entra değil, kendi merkezi IdP'si (Keycloak tabanlı; ekip Magarsus,
  doküman "SSO Entegrasyon Dokümanı", 03.12.2026). Her karar panelden verilir, toplantı
  gerekmez: godmin **Entegrasyonlar** > Kurumsal SSO. Canlıda `e859fab` ile (03.12.2026).
- Kod `be-nucleus/src/kurumsal/**` (OIDC `oidc/`, SAML `saml/`, kendi XML okuyucusu ve
  exc-c14n; yeni paket yok). Protokolü host yürütür, oturumu nucleus açar: nucleus'un
  `custom` OAuth sağlayıcısı loopback broker uçlarına (`/auth/kurumsal/broker/token`,
  `/broker/userinfo`, redirect `http://127.0.0.1:1001/auth/kurumsal/broker/return`) bağlıdır.
- Rotalar: `/auth/kurumsal/start`, OIDC dönüşü `/auth/kurumsal/callback`, SAML ACS
  `/auth/kurumsal/saml/acs` (POST, 303 ile `/saml/finish`). Panel uçları `/biltim/kurumsal/*`:
  `settings`, `test`, `saml/sp-metadata` (indirilebilir), `saml/idp-metadata`, `logout`.
- Ayarlar `main.nucleus_secrets`'ta: kapsam `biltim.kurumsalSso` (etkin profil) ve
  `biltim.kurumsalSso.test|preprod|prod` (her profil kendi adresi ve anahtarlarıyla).
  Panelde yöntem (OIDC / SAML), profil, kullanıcı tipi, eşleşme claim'i (varsayılan e-posta)
  seçilir; Redirect URL / SP metadata her profil için gösterilir.
- Kullanıcı tipi: Internal = yalnız Kullanıcılar ekranında açılmış hesaplar; External = ilk
  girişte hesap açılır, rolsüz ya da yalnız Denetçi / Saha Sorumlusu; ayrıcalıklı mevcut hesap
  External yoluyla girilemez. Broker `sub`'ı profil/yöntem/IdP'ye göre ad alanlıdır.
- OIDC: PKCE, state/nonce, JWKS ile RS256 (WebCrypto); `safeFetch` yönlendirme izlemez,
  256 KB ve 10 sn sınırlı; discovery `issuer`'ı ayardakiyle aynı olmalı. SAML: imza
  `node:crypto` X509Certificate ile; assertion ID ve InResponseTo tek kullanımlık (süreç içi
  bellek: yeniden başlatmada sıfırlanır). Bilinen sınırlar: AuthnRequest imzasız, şifreli
  assertion ve SAML single logout yok.
- **TC kimlik no hiçbir yere yazılmaz ve log'a düşmez.** Token TCKN taşıyorsa id_token çerezi
  yazılmaz; konu ya da eşleşme değeri TCKN'ye benziyorsa giriş reddedilir
  (`kurumsal_identifier_tckn`). Claim'in adı ne olursa olsun 11 haneli değer de TCKN sayılır: ad alanına
  yazılmaz, id_token çerezi bırakılmaz (`2ff30e9`, 28.12.2026'da canlıya kuruldu).
- Canlıda çalışması için: sunucu IdP'ye (discovery, token, JWKS) 443'ten ulaşabilmeli. 03.12'de
  dışarı giden HTTPS ada göre kesiliyordu (teslimat bölümü); müşterinin iç IdP adresi bundan
  etkilenebilir. Ölçüm (03.12 ve 28.12.2026, sunucudan): `authssotest.coldomain.com` → `10.0.52.119`
  çözülüyor ama 443'e bağlantı zaman aşımı; 172.26.16.27 → 10.0.52.119:443 müşteri tarafında
  açılmalı. Panelin OIDC bağlantı testi (discovery + JWKS okur) bunu söyler; SAML'da
test yalnız kayıtlı metadata'yı okur, gerçek deneme bir giriştir. Gerçek IdP ile uçtan uca DENENMEDİ; sahte
  OIDC ve SAML IdP'leriyle geliştirme DB'sinde 46/46 e2e geçti.

## Ekran testi için demo girişi (yalnız geliştirme)

- nucleus `authentication.demoSignIn`: `/demo-sign-in?token=…` imzalı, tek kullanımlık,
  kısa ömürlü bağlantıyla yalnız `@demo.test` hesaplarını açar. Arka ucun ortamında
  `DEMO_SIGN_IN_SECRET` varsa açılır (`src/auth/demoSignIn.ts`), `config.json` `enabled:false`
  der. Canlı sunucunun `.env`'ine bu değişken ASLA yazılmaz; yoksa uç 404.
- Kadraj bağlama: `nucleus_bind { origin: "http://localhost:3000", envFile: be-nucleus/.env }`,
  sonra `accounts: ["godmin@demo.test", "merkez@demo.test", "mudur@demo.test"]`. Bu hesaplar geliştirme
  DB'sinde açık (müdür 28.12.2026'da eklendi).
- Tuzak: demo girişinin adres bütçesi 15 dakika ve bütün istekler Next sunucusundan (::1)
  geldiği için ortak; aynı anda çok hesap/deneme 429 verir, sayfa bunu yazar.

## Çevrimdışı (iPad)

- Site düz HTTP; tarayıcı burada güvenli bağlam (secure context) saymaz.
  Bu yüzden:
  - service worker (`offline-sw.js`) hiç kaydolmaz;
  - `crypto.randomUUID` yoktur, kimlik için `getRandomValues` kullan.
- **Bağlantı yokken sayfayı sıfırdan açmak HTTPS olmadan mümkün değil.**
  Gereken: müşterinin bir iç alan adı ve iPad'lerin güvendiği bir sertifika
  kurması. Bu müşterinin işi. Şu an çalışan: sayfa internet varken açılır,
  sekme kapanmazsa denetim internetsiz doldurulup kaydedilir.
- Kuyruk Dexie'de: veritabanı `fiveS_offline_db_v1`, `denetim/page.tsx`
  içinde. `app/offline/fiveS/*` ölü koddur.
- Kuyruğun tekrar sırası: denetim → cevaplar → her bulgu için önce
  fotoğraflar, sonra bulgu → plan damgası. İlerleme kuyruk kaydında tutulur
  (`syncedAuditId`, `syncedAnswerQuestionIds`, `syncedPhotoUploads`,
  `syncedFindingIds`), böylece yarıda kalan gönderim kaldığı yerden devam
  eder. `client_submission_id` / `client_finding_id` sunucunun aynı kaydı
  tanıması için: bu iki kolonda kısmi benzersiz indeks var (boot kurar),
  tekrar gönderim 409 alır ve uygulama mevcut kaydı bulup devam eder.
- **Sunucu durum kodları kuyruğu yönetir:**
  - 400/403/404/409/415/422 = red. Kayıt kenara alınır ve "reddedildi"
    olarak görünür.
  - 401, 408, 429, 5xx ya da hiç cevap gelmemesi = geçici. Kayıt kuyrukta
    kalır, sonra yeniden denenir.
  - Çağıran bilinmiyorsa 401 dön. Çift kayıt için 409 dön.
- Çevrimdışıyken çıkış yapılmaz. Amaç, ortak tablette bir sonraki kişinin
  öncekinin hesabıyla içeride kalmasını önlemek.
- Girişte tarayıcıya özel bir `deviceHint` (`biltim_device_id`) gönderilir.
  O olmadan bütün Windows PC'ler tek cihaz sayılıyor ve birbirini oturumdan
  atıyordu.

## Veri ve tarih tuzakları

- **Domain tabloları saat dilimsiz `timestamp`** (`add_base_columns:false`).
  Her iki pg havuzu `-c timezone=UTC` ile açılır. Istanbul saat dilimli bir
  oturum her damgayı 3 saat kaydırır. Yeni bir havuz ya da elle SQL de UTC
  kullanmalı. `add_base_columns`'u true yapma.
- node-pg `date` kolonunu YEREL gece yarısına çevirir; UTC+3'te bu bir önceki
  güne kayar. Günlerle `toDateKey` / `excelDay` ile çalış. "Bugün" =
  `todayAtPlant()` (Europe/Istanbul); DB'nin `CURRENT_DATE`'i 00:00–03:00
  arası dünü döner. Ön yüz günleri `atUtcMidnight` ile UTC gece yarısı
  olarak yazar. Plan tarihi düz `YYYY-AA-GG` olmalı.
- Türkçe büyük/küçük harf: JS `toLowerCase()` `İ`'yi bozar. Arama için
  `containsTr` / `foldTr`, SQL'de `lower(trim(...))` kullan. Rol adı gibi
  tanımlayıcılarda Türkçe katlama kullanma.
- Domain tablolarında yabancı anahtar yok; jenerik DELETE kalıcı siler.
  Bulgular lokasyona METİNLE bağlı (`location_name`), denetimler de
  `department_name` ile. Lokasyon adı değişince
  veritabanı tetikleyicisi (`locationRename.ts`, boot kurar) denetim ve bulgu metinlerini yeni ada taşır;
  boot, `location_id`'si olan eski kayıtları da onarır. Addan sonra çevrimdışı gelen eski adlı bulgu taşınmaz. Excel raporları adı
  büyük/küçük harf, boşluk ve i/ı farkından bağımsız eşler (`routes/locationMatch.ts`);
  form Excel'i denetimleri ayrıca `location_id` ile de bağlar, yeniden adlandırılan
  lokasyonun denetimleri ve bulguları formda kalır.
- Tekil bulgu, puanı 0 olan sahte bir denetim satırının altında durur
  (`source='single_finding'`). Bunları her denetim sayımından ve
  ortalamadan çıkar.
- `five_s_findings.finding_no` dizisi bir kez sıfırlandı; eski veride çift
  numaralar vardı. Boot (`bootFindingFixes.ts` → `findingNumbers.ts`) diziyi ileri
  alır, çift numaraları onarır (en eski kayıt numarasını tutar, diğerleri sıradaki
  numarayı alır, eski numara `previous_finding_no`'da kalır; Bulgular ekranında
  "eski no" olarak görünür) ve `five_s_findings_finding_no_uq` benzersiz indeksini
  kurar. İlk canlı açılışta şema itmesi (boot'tan ÖNCE) çift satırlar yüzünden bu
  indeksi kuramaz: log'da bir kez `[Schema] ... could not be applied` ERROR satırları
  çıkar, zararsızdır; boot sonra numaraları onarıp indeksi kurar. Kapanma tarihi
  tetikleyicisi (`five_s_findings_closed_at`) de her açılışta kurulur
  (`findingClosedAt.ts`).
- Mail ve zil olayları (R63/R70/R76, 30.11 satır 76): altı olay için hem mail (`src/mail`) hem
  zil (`src/notices`) yazılır; ortak mantık `src/planEvents`. (1) plan açıldı → ekip + saha
  sorumlusu + Merkez Ekip; (2) plan tarihi değişti → aynısı; (3) onaylandı → ekip + saha
  sorumlusu + Merkez Ekip + lokasyonun müdürü (`five_s_locations.manager_user_id`); (4) onaya
  gönderildi → Merkez Ekip; (5) onaydaki denetim düzenlendi → ekip; (6) planlı denetim dışında
  tekil bulgu (taşıyıcı `source='single_finding'`, `plan_id` boş) → Merkez Ekip + saha sorumlusu.
  "Ekip" = lider + etkin üyeler; "Merkez Ekip" = `Content Manager Core Team` rolündeki etkin
  kullanıcılar. Olayı yapan kişi dışarıda bırakılmaz. Tarih ve durum izi `src/planStamps.ts`
  tetikleyicisidir (`status_changed_at`, `date_changed_at`, `previous_planned_date`; her açılışta
  kurulur; damgasız eski plan 2/4/5 üretmez). Zil `type`: `plan_created`, `plan_date_changed`,
  `audit_submitted`, `plan_completed`, `audit_edited`, `single_finding_created` (+ `audit_rejected`);
  `source` = `<önek>:<plan ya da bulgu id>` hem tekrar anahtarıdır hem zilin tıklayınca
  gideceği yeri söyler (`app/_utils/notificationTarget`); `entity_id` yazılmaz. Mail 1 ve 3 plandaki
  `*_mailed_at` işaretleriyle, 2/4/5/6 `main.five_s_event_mails` kaydıyla (`event_key` = zil
  `source`'u; alıcısı yoksa geri verilir, 10 dk dinlenir). Düzenleme olayı son yazımdan 90 sn
  sonra, onay gönderiminden 30 sn tolerans ile tek olay olur. Aynı dakikada iki tarih değişikliği
  tek olay (sonuncusu) olarak duyurulur. Hepsi son 48 saat penceresiyle sınırlı; deploy'da son
  48 saatin plansız tekil bulguları bir kez duyurulur.
- Mail çalışanı (R63/R70): `src/mail/*` arka plan çalışanı, framework'ün `nucleus.sendEmail`'i
  üstünde. Gönderim açılana kadar hiçbir şey gönderilmez ve hiçbir şey bozulmaz. Yalnız son
  48 saatteki planlar (eski planlara toplu mail gitmesin). Çalışan, `nucleus` servisini `/biltim/me/scope` isteğinden tutar
  (0.10.322'de de servis yalnız handler bağlamında verilir): yeniden başlatmadan sonra ilk
  sayfa yüklenene kadar mail beklemede kalır. Durum: `GET /biltim/mail/status`
  (`activeProvider`, `packageName` dahil); Ana Veri Yönetimi'nin üstündeki durum satırı
  (yöneticiler) ve Entegrasyonlar'ın e-posta bölümü bunu gösterir.
  AÇMAK İÇİN (0.10.322'den beri): godmin **Entegrasyonlar** ekranında (`/entegrasyonlar`)
  sağlayıcıyı seçer (Microsoft 365 / Exchange SMTP ya da Azure Communication Services),
  bilgileri girer, "Gönderimi … ile aç" der ve "Test e-postası gönder" ile dener. Değerler
  `main.nucleus_secrets`'ta şifreli; nucleus `email.provider` ve `email.<sağlayıcı>.enabled`'ı
  her gönderimde canlı okur, yeniden başlatma gerekmez. Yedek katman: sunucu `.env`'inde
  `AZURE_EMAIL_CONNECTION_STRING` + `AZURE_EMAIL_SENDER_ADDRESS` (ikisi doluysa Azure'un
  varsayılan anahtarı açık; ekrandan kapatılabilir). Gönderen adı varsayılanı "Biltim 5S".
  Paketler: Azure `@azure/communication-email` (nucleus-core-ts'in isteğe bağlı bağımlılığı,
  `bun.lock`'ta hazır); SMTP `nodemailer` ister, be-nucleus `package.json`'ında (10.6.1,
  01.12.2026; nucleus-core-ts'te yalnız isteğe bağlı eş, bu yüzden uygulama kendisi listeler;
  silinirse durum satırı "SMTP seçili ama 'nodemailer' paketi kurulu değil" der). SMTP bilgi
  girilip açılınca "açık" görünür ama hesap ancak ilk gönderimde denenir: test e-postası şart. Gmail
  `googleapis` ister ve ekranda bilerek sunulmuyor. Paket değişikliği `update.sh`'te npm erişimi ister.
  Azure kaynağı müşterinin tenant'ında bir "Communication Services + Email" kaynağı olmalı;
  gönderen adres onun doğrulanmış MailFrom adresi. Microsoft 365 SMTP'de Exchange Online
  SMTP AUTH posta kutusu için açılmalı (varsayılan kapalı).
  Tuzak: `config.json`'a `email.provider` YAZMA. nucleus literal adı verilen sağlayıcıyı anahtarı
  kapalıyken de kullanır: ekrandaki "Gönderimi kapat" çalışmaz ve değer yokken her soruda
  istemci kurulup uyarı basılır. `serverOptions.ts` (`withMailDefaults`) bu yüzden onu siler.
- Zil bildirimleri (R70/R63): `src/notices/*` mailden BAĞIMSIZ çalışır, e-posta sağlayıcısı
  olmasa da her dakika bakar; kitleler yukarıdaki olay maddesindedir. Plan tamamlanma zili
  denetim tarihi son 14 gün içindeyse yazılır. Tekrarı SQL'deki `not exists (user_id, source)`
  ve `pg_advisory_xact_lock` önler. Gövde mailin sözlerinden türetilir; zilde bildirime
  tıklayınca tam metin açılır, okundu sayılır ve ilgili ekrana giden düğme çıkar. Kimseye yazılamayan plan 10
  dakika dinlenir. Kısıt: plan sonradan ekibe/saha sorumlusuna biri eklenirse, plan bir kez
  bildirildiyse yeni kişiye yazılmaz; denetim tarihinden 14 günden geç onaylanan denetim
  için zil yazılmaz (mail yazar).
- `/auth/register` herkese açık (rol `basic`). Bu yüzden `/reports/*`'ın
  önünde 5S rolü isteyen bir kapı var. Yeni bir veri ucu yazarken de rol
  kontrolü ekle.
- Bütün kullanıcılar arka uca 127.0.0.1'den gelir: ön yüz sunucu tarafından
  çağırıyor. IP bazlı hız limitleri bu yüzden tüm şirket için ortaktır.
  `config.json`'daki login limitlerine dokunurken dikkat et.
- `jwtClaimsMode: resolve` kalmalı (Redis ister). `embed` modunda erişim
  çerezi 4096 baytı aşıyor ve tarayıcı onu sessizce atıyordu: giriş başarılı
  görünüp sonraki her istek 401 dönüyordu. Çerez adları:
  `nucleus_access_token`, `nucleus_refresh_token`, `nucleus_session_token`.
  `authentication.cookieDomain` ayarlama: çerezler `Secure` olur ve düz
  HTTP'de atılır.
- godmin şifresi yalnız hesap ilk oluşturulurken yazılır; `.env`'deki
  `GODMIN_PASSWORD`'ü değiştirmek bir şey yapmaz. 5 yanlış şifre hesabı 30
  dakika kilitler. Kurtarma kullanıcı ekranındaki şifre/kilit düğmeleriyle
  yapılır.
- E-posta gönderimi açılmadıysa mail bildirimleri çalışmaz; "şifremi unuttum" ve
  magic link de config'de kapalı, mail açılınca kendiliğinden açılmaz (bkz. Mail maddesi
  ve `.env.docker`).
- Excel'e yalnız PNG/JPEG/GIF fotoğraf gömülebilir; HEIC/WEBP için hücreye
  not düşülür.

## Açık konular (founder kararı ya da müşteri işi bekliyor)

- iPad'de internetsiz açılış için HTTPS (müşterinin bilgi işlemi).
- Puan kuralları (`denetim/_utils/scoring.ts`): 5.5 orta/kötü ise toplamdan
  %10 düşer; listeye eklenen her soru kendi %10'unu ekler. 2.3 kuralı 22.10
  notlarıyla (satır 38) kaldırıldı; müşteri soruları yeniliyor. 5.1 orta/kötü
  ise 5. adım 0 olur.
  "Bölge sorumlusu veya görevlendirdiği kişi denetime katıldı" işaretlenmezse
  sorular pasif olur, denetim cevapsız ve 0 puanla kaydedilir
  (`denetim/_utils/attendance.ts`).
- Canlıda lokasyonlara müdürlük ve kroki konumu girilmedi; ilgili raporlar
  bu yüzden boş.
- 22.10 notlarının hepsi yapıldı; bekleyen tek konu rollerin yeniden tasarımı
  (satır 22, 23, 27, 34'ün müşteri yorumları: müşteri "tüm rolleri tekrar konuşalım"
  diyor). Bu bir toplantı konusu; kod bugünkü rol modelini (yukarıdaki tablo) uygular.
  Alınan kararlar (müşteri sormadı, savunulabilir ve eklemeli olanı seçildi):
  satır 61 bulgu numaraları genel bir boot onarımıyla çözüldü (sabit #12/#13 değil: o
  numaralar canlıda doluydu); satır 43: 30.11 notlarıyla müşteri "bir kere görünsün" dedi,
  planlanandan farklı günde yapılan denetim artık TEK satırdır (tarih yapıldığı gün, altında
  "Plan: <gün>"; `(home)/_utils/listByDay.ts`), tekrar satırı yoktur; satır 48 bulgu
  Excel'inde Açık ve devam eden / Kapalı / Tümü seçimi, ekrandaki süzgeçlerle kesişir; satır 63/70 mail çalışanı
  (godmin Entegrasyonlar ekranından açar); satır 72 soru başına `require_photo` (varsayılan KAPALI: yönetici
  Ana Veri Yönetimi > Sorular'dan açar); Sayfa1 "özge ekipte görünmemeli": "Denetimi
  Yapan" isimleri taslağa metin olarak kopyalanıp olduğu gibi geri yükleniyordu, artık
  yalnız ekibin güncel üyeleri + oturum açan kişi + elle eklenenler (`planAuditors.ts`).
- Doğrulama durumu (2026-12-01): plan damga tetikleyicisi, altı olay sorgusu (zil ve posta
  tekrar önleme, düzenleme olayında bulgu yazımı: kapanış saymaz, yeni/açık bulgu sayar),
  `LIVE_AUDIT`/`LIVE_FINDING`, fotoğraf kuralı SQL'leri ve "İyi + açık bulgu" SQL'i geliştirme
  Postgres'inde transaction + ROLLBACK ile denendi (75/75 ve 4/4 geçti). Geliştirme DB'sinin bu
  makineden erişilen adresi 192.168.1.112 (`.env`'deki .100 erişilemez). Kadraj (üretim derlemesi,
  godmin + merkez, 6 genişlik, açık + koyu): puan 98, erişilebilirlik 100, konsol hatası 0.
  Zil: bildirime tıklayınca `/?tab=…&planId=…` ile ilgili sekme açılır ve plan satırı vurgulanır
  (`(home)/_utils/homeFocus.ts`). Olay 5 (onaydaki denetim düzenlendi) açık bir bulguya saha
  sorumlusunun yaptığı kapanış dışı yazımı da sayar; bilinen sınır.
- Doğrulama durumu (2026-11-10): gerçek Postgres'te: boot numara onarımı + indeks +
  tetikleyici, mail taraması (sahte servisle: davet, tamamlanma, 48 saat süpürmesi, tekrar
  göndermeme), saha sorumlusu liste/yazma/okuma sınırı (HTTP), bulgu sayımı = Excel satırı,
  fotoğraf kuralı SQL'i, rapor uçları, Reddet korumaları. Chrome'da: satır 16, 30, 34, 39,
  43 (ana sayfa 320–1024 px, açık+koyu), 48 (320/480/768 px), 72 anahtarı (açık+koyu).
  DOĞRULANMAYAN: iPad'de çevrimdışı tekrar (çevrimdışı foto reddi dahil); gerçek Azure Communication Services ile
  gönderim; denetim formunda fotoğraf engeli ve "Denetimi Yapan" akışının ekranda uçtan
  uca denemesi; canlıdaki ilk boot (yukarıdaki şema itmesi notu); gerçek fotoğraflı Excel'in
  boyutu ve süresi; godmin rolünün boot'ta SQL ile verilmesinin JWT'ye yansıma zamanı;
  çift rollü hesabın HTTP üzerinden denemesi.
- Canlı (bltm-5s) 2026-11-10, sürüm `68d9693`: `update.sh` yedekten sonra (pg_dump
  `/root/biltim-deploy/pre.dump`) koştu; paket dosyası değişmediği için `bun install`
  atlandı. Boot günlüğü: `[boot] bulgu #1 → #18`, `#2 → #19` (Bölge 3 tekil bulguları,
  eski numaraları Bulgular ekranında "eski no" olarak görünür), tetikleyici kuruldu,
  benzersiz indeks kuruldu. Ekranlardan doğrulandı: Ana Veri Yönetimi mail durum satırı
  ("kapalı: Azure bilgisi girilmedi"), Sorular ("Fotoğraf opsiyonel"), Bulgular
  (19 kayıt, Excel seçimi), ana sayfa Tamamlanan sekmesinde R43 tekrar satırları (01.12 sonrası tek satır)
  (Su Tesisi 23→22.10, Metalografi 08→07.10), Denetim seçim listesi. Her açılışta şema
  itmesi 6 ifadeyi uygulayamıyor ve ERROR basıyor: bunlar ESKİ ve zararsız
  (`audit_logs.created_at SET NOT NULL`, üç doğrulama tablosunun kısıtı,
  `five_s_audits_client_submission_uq` ve `five_s_findings_client_finding_uq` DROP'u);
  bizim kolonlarımızdan hiçbiri değil. Excel indirmesi canlıda ~5 sn'den kısa üretildi;
  Chrome http olduğu için "güvenli olmayan indirme engellendi" uyarısı verir (HTTPS konusu).
  Mail durumundaki "süresi geçen" yalnız mailin ilk çalıştığı andan sonraki planları sayar.
- Canlı (bltm-5s) 2026-12-01, sürüm `bfa8345`: sunucunun npm çıkışı kapalı (registry.npmjs.org
  443, `ConnectionClosed`; GitHub çıkışı açık, ~9 MiB/s). Paketler git ile verildi:
  `Nucleus/deploy/paketler/` (bun.lock'un bütün Linux x64 paketleri, bun önbellek klasörleri,
  45 MB'lık 9 parça, sha256'lı). Sırayla: `git pull --ff-only`, `bash paket-yukle.sh` (birleştirir,
  doğrular, `/root/.bun/install/cache`'e açar, `--frozen-lockfile --prefer-offline --ignore-scripts`
  ile ağsız kurar, `installed-for`'u yazar, `update.sh nopull` çalıştırır). Sonuç: yedek alındı,
  Next 16.4.6 ile derleme geçti, arka uç /health 6 sn, ön yüz /login 3 sn, `TAMAM`. Boot'ta bilinen
  zararsız 3 şema hatası (audit_logs NOT NULL, iki eski DROP INDEX). Ana sayfada R43 tek satır ve
  Reddet'in Düzelt düğmesi canlıda görüldü. Dersler: (1) sunucunun bun önbelleği BOŞTU, eski
  paketler yalnız node_modules'taydı: yalnız fark göndermek yetmez, bütün seti gönder; (2) argon2'nin
  kurulum betiği node-gyp'yi internetten ister, `--ignore-scripts` şart (argon2 hazır derlenmiş gelir,
  yalnız kullanılmayan apps/be ister); (3) kodu elle çekip `nopull` kullanınca eski `update.sh` paket
  değişikliğini görmüyor ve geri dönüş hedefi yanlış oluyordu (`815047b`, `06edacb` düzeltti).
  Paket sürümü yeniden değişirse: geçici klasörde `bun install --frozen-lockfile --os linux --cpu x64
  --ignore-scripts --cache-dir <klasör>`, ağ kapalıyken (ölü proxy ile) önbellekten kurulduğunu doğrula,
  `tar -czf` + `split -b 45m`, sha256, `Nucleus/deploy/paketler/`'i değiştir. Kalıcı çözüm müşterinin
  npm çıkışını açması.
- Ana sayfadaki Raporlar özeti grafik kartlarının 320 px taşması düzeltildi
  (`ReportsDashboard` kartına `min-w-0`; Chrome'da 320 px'te scrollWidth = clientWidth).
- Dosyalar hâlâ 200 satırın üstünde (`denetim/page.tsx` ~5000, `businessRules.ts`
  ~1700, `HomeAuditListPanel.tsx` ~500); 22.10 işlerinin yeni mantığı küçük ayrı
  dosyalara yazıldı, eski monolitler bölünmedi.
- Bilinen açıklar ve sınırlar:
  - Saha sorumlusu sınırı bulguya `location_name` METNİYLE bakar: lokasyon yeniden
    adlandırılırsa eski adla duran bulgu o saha sorumlusuna kapanır (ekran zaten
    gizliyordu; Merkez Ekip görür). Foto dosyaları (`/cdn/<id>`, `/files/<id>`) dosya
    kimliğiyle sunulur ve bulguya bağlı olmadığı için lokasyonla sınırlanamaz.
  - Fotoğraf zorunluluğu (R72): fotoğraf zorunlu soruda Orta/Kötü cevap, soruda zaten açık
    bulgu olsa da fotoğraf ister (30.11 satır 72'nin kök nedeni buydu: açık bulgulu soruda
    yeni bulgu yazılmadığı için fotoğraf hiç istenmiyordu). O durumda fotoğraf yeni bulgu
    yazmaz, cevap satırına (`five_s_audit_answers.photo_before_url`) yazılır; form
    `denetim/_utils/answerPhoto.ts`, kuyruk `answerPhotoQuestionIds` + `replayAnswerPhoto.ts`
    (bu alanı taşımayan eski kuyruk kaydı `legacyAnswerPhoto.ts` ile hiçbir şey gönderilmeden
    kenara alınır). Sunucuda üç kapı: gönderimde bulgular ve açık bulgulu cevaplar
    (`guards/photoRequired.ts`), her yeni bulgu POST'u (`guards/findingPhotoRequired.ts`, 422).
    Pasif soru satırı (`is_active=false`) fotoğraf istemez. Soru bağlanmamış bağımsız tekil
    bulgu denetlenmez. Tuzak: `photoRequiredPlanSend.test.ts`'in sahte okuyucusu SQL'i
    `from main.five_s_findings f` metniyle ayırır; yeni sorguda bu metni kullanma.
  - Mail: pencere (48 saat) retry'lar arasında kapanan plan hiç gönderilmez.
  - Bir denetimi aynı ekipten başka biri devam ettirirse, ilk kişinin
    çektiği fotoğraflar onun cihazında kalır.

## Yanıltıcı ya da eski dosyalar

- `azure-pipelines.yml`, `docker-compose*.yml`, Dockerfile'lar,
  `scripts/bundle-for-deployment.ts`: canlı yol değil, eskimiş.
- `apps/be-nucleus/README.md` sürümü 0.9.951 diyor; doğrusu `package.json`'daki.
  `entities.json` hiçbir yerde kullanılmıyor, şemanın kaynağı `config.json`.
- `apps/be-nucleus/*.sh` ve `*.sql` (diag-*, fix-*, verify-* ...): Ağustos–
  Eylül'den kalma tek seferlik teşhis ve onarım betikleri. Kalıp olarak
  okunabilir ama otomatik çalışan hiçbir şey onlara bağlı değil.
  `supervise.sh`'in yerini systemd servisleri aldı.
- Bazı betiklerde godmin şifresi açık yazılı. Takipli `fe/.env` dosyası da
  bir şifreleme anahtarı içeriyor. Bu değerleri yeni dosyalara, belgelere ya
  da commit'lere kopyalama.

## Çalışma kuralları (founder'ın)

- Türkçe, sade dille yaz; sorulana cevap ver. Bulguyu sonuç gibi sunma:
  "doğrulandı" demek için kanıt (test çıktısı, ekran) göster.
- Commit mesajları Türkçe, küçük harfli ve kısa. Model adı ya da
  `Co-Authored-By` satırı YAZMA.
- Yalnız kendi dosyalarını commit'le: `git add -A` yasak, açık yollar ver.
  Commit'ten sonra `git show --stat` ile kontrol et. Kökteki `.DS_Store`
  takipli ve sürekli değişir; onu ekleme.
- Canlıya kurulumu sen tetikleme. Push edersin, `update.sh`'i founder
  çalıştırır.
- Founder'ın makinesinde aynı anda tek ağır süreç çalıştır (next build,
  dev server ...). Yerel sunucu açtıysan iş bitince kapat.
- Arka uç `reusePort` ile açılır; aynı portta eski bir süreç kalırsa
  istekler ona da gidebilir. Kontrol: `lsof -nP -iTCP:<port> -sTCP:LISTEN`.
- Müşteri adına mail atma ya da gönderme yapma; metni hazırla, founder
  gönderir.
