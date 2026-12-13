# KRAX 3D — Mesajlaşma arayüzü uygulama durumu

Tarih: 2026-12-13  
Dal: `security/supabase-hardening`

## Hazırlanan arayüz

- Özel mesajlar ve yönetici duyuruları ayrı sekmelerde gösterilir.
- Kullanıcılar özel mesaj için kişi seçebilir.
- Yönetici duyuruyu tüm atölyeye veya listeden tek bir kullanıcıya yönlendirebilir.
- Çalışanlar duyuru sekmesini okuyabilir; duyuru oluşturma kontrolleri arayüzde kapalıdır.
- Özel mesaj ve duyuru okunmamış sayıları ayrı izlenir.
- Mesaj türü `private` / `announcement` olarak yerel kayda eklenir.
- Önceki `to_user=__all__` kayıtları duyuru olarak gösterilmeye devam eder.

## Güvenlik sınırı — kritik

Bu değişiklik yalnızca istemci arayüzü ve yerel prototip davranışıdır. Rol kontrolü tarayıcıdaki `activeUser.role` değerine dayandığı için güvenlik sınırı değildir; geliştirici araçlarıyla aşılabilir. Yerel `localStorage` verileri kullanıcılar arasında güvenli biçimde paylaşılmaz.

Eski anonim Supabase erişimi fail-closed durumda kaldığından bu yeni arayüz gerçek cihazlar arasında bulut mesajı/duyuru göndermez. Sunucu tarafı Supabase Auth, doğrulanmış yönetici rolü, atölye üyeliği, alıcı ilişkileri, RLS, özel Storage ve erişim testleri tamamlanmadan bu özellik güvenli/çok kullanıcılı olarak sunulamaz.

## Yayın kapısı

- Canlı Supabase üzerinde hiçbir değişiklik yapılmadı.
- Ana dala birleştirme veya üretim yayını yapılmadı.
- Ücretsiz test backend'i bulunmadığından gerçek RLS/Storage testleri çalıştırılmadı.
- Güvenlik doğrulama dosyasındaki bekleyen kontroller tamamlanmadan release gate kapalı kalmalıdır.

## Sonraki teknik adımlar

1. Auth kullanıcılarını mevcut KRAX kullanıcılarıyla güvenli ve kayıpsız eşleştirmek.
2. Yönetici rolünü ve atölye üyeliğini istemciden değiştirilemeyen sunucu kaynağına taşımak.
3. Mesaj, alıcı, duyuru ve bildirim tablolarını yalnız test ortamı için tasarlamak.
4. RLS ile A/B/C kullanıcıları arasında erişim testlerini gerçekleştirmek.
5. Özel Storage ve signed URL erişimini doğrulamak.
6. Çevrimdışı senkronizasyon, geçmiş ve okundu raporu regresyonlarını test etmek.
