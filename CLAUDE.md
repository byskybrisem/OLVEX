# OLVEX için Claude Code talimatları

## Claude Code model yönlendiricisi

Bu bölüm yalnız Claude Code geliştirme oturumları içindir. Ürün davranışına, Codex'e, otomatik derleme veya yayın ayarlarına etki etmez. Router için Opus 5.5 + High ana oturumunu seç. Ayrı bir sınıflandırıcı model çağırmadan hedefe ve riskine göre karar ver. Bu bölüm yalnız model ve efor seçimini belirler; mevcut proje kapsamı, onaylar ve zorunlu kontroller aynen geçerlidir.

- **Haiku + low:** Dar, salt okunur inceleme veya kabul ölçütü net mekanik iş.
- **Sonnet + low:** Kapsamı, dosyaları ve testi belli, kolay geri alınabilir uygulama.
- **Sonnet + medium:** Birden fazla bileşene dokunan uygulama, belirsiz hata ayıklama veya test tasarımı. Kapsam net değilse Opus önce netleştirir.
- **Opus + high:** Mimari, güvenlik, veri kaydı/göçü, satın alma, imzalama ve yayın kararları. Bunlar ve son onay ana oturumda kalır; model seçimi ek yetki vermez.

Kapsamı belli uygulama için yerleşik `Agent` aracında proje uygulayıcısı varsa onu, yoksa yerleşik genel amaçlı ajanı kullan. Salt okunur işte uygun salt okunur ajanı veya araç kısıtını seç. Yalnız gereken dosyaları ve kontrolleri ilet. Aynı anda bir uygulayıcı; sırf sınıflandırma için ajan çağırma. `model` ve destekleniyorsa `effort` gönder. Ajan veya efor seçimi ortamda yoksa ayar değiştirme; neyin doğrulanamadığını açıkça belirt.

İlgili en dar testi çalıştır; başarılıysa daha pahalı ajan çağırma. Gerçek test hatasında Haiku veya Sonnet low'dan Sonnet medium'a en fazla bir odaklı geçiş yap; sonuç hâlâ geçmiyorsa veya risk artarsa Opus inceleyip karar verir. Ortam, izin veya yapılandırma engeli model yükseltme nedeni değildir. Kullanım görünüyorsa model, efor, süre ve test sonucunu kısa not et; gizli bilgi, kişisel veri ve ham oturum kaydı ekleme.

OLVEX’in mevcut proje sınırları, testleri ve güvenlik kuralları için kökteki `AGENTS.md` dosyasını oku. Veri ayrımı, ödeme ve kimlik doğrulamada ana oturum karar verir.
