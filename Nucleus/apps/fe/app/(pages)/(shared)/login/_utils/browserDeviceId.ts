/*
 * Bu tarayıcının kalıcı kimliği, girişte `deviceHint` olarak gidiyor.
 *
 * nucleus bir hesaba "aynı cihazdan" yeni giriş yapılınca o hesabın aynı
 * cihazdaki öteki oturumlarını kapatıyor. Cihaz izi ipucu verilmezse yalnız
 * "tarayıcı-işletim sistemi-tür" (Chrome-Windows-desktop) oluyor; yani aynı
 * hesabı kullanan bütün Windows bilgisayarları tek cihaz sayılıyor ve biri
 * girince öbürü atılıyordu. Canlıda 30 Eylül günlüğünde her /auth/refresh 401,
 * kullanıcılar tekrar tekrar giriş yapıyordu. Tarayıcı başına rastgele bir
 * kimlikle yalnız aynı tarayıcının eski oturumu kapanıyor.
 *
 * crypto.randomUUID kullanılmıyor: sayfa http://172.26.16.27 üzerinden
 * açılıyor, güvenli bağlam değil ve orada tanımsız. getRandomValues her
 * yerde var. Depolama kapalıysa ipucu gönderilmez, eski davranış sürer.
 *
 * Microsoft ile girişte bu ipucu gitmez (giriş nucleus'un OAuth dönüşünde
 * kurulur): aynı kişi iki bilgisayarda aynı tarayıcıyla Microsoft ile girerse
 * ilk bilgisayardaki oturumu kapanır. Kişi başına hesap olduğu için ortak
 * hesaptaki eski sorun burada yok.
 */
const KEY = "biltim_device_id";

export function browserDeviceId(): string | undefined {
  try {
    const stored = window.localStorage.getItem(KEY);
    if (stored && /^[0-9a-f]{32}$/.test(stored)) return stored;
    const bytes = new Uint8Array(16);
    window.crypto.getRandomValues(bytes);
    const id = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    window.localStorage.setItem(KEY, id);
    return id;
  } catch {
    return undefined;
  }
}
