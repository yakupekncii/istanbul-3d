# İstanbul 3D

Tarayıcıda çalışan, gerçek harita verisiyle kurulmuş açık kaynak bir İstanbul. Arabaya bin, in, yürü, şehri tanı.

### ▶ [Oyunu tarayıcıda aç](https://yakupekncii.github.io/istanbul-3d/)
Kurulum yok. Bilgisayarda, güncel Chrome ya da Edge ile aç; ilk açılış internet hızına göre biraz sürer.

*An open-source 3D Istanbul in the browser, built from OpenStreetMap: drive, walk, explore. Contributions welcome, in Turkish or English.*

![Galata Köprüsü'nde T1 tramvayı](resim/tramvay.jpg)

| | |
| - | - |
| ![Galata Köprüsü](resim/galata-koprusu.jpg) | ![Köprünün altındaki yürüyüş yolu](resim/kopru-alti.jpg) |
| ![Kapalıçarşı](resim/kapalicarsi.jpg) | ![Beyazıt Kapısı](resim/beyazit-kapisi.jpg) |
| ![Sultanahmet Camii'nin avlusu](resim/sultanahmet-avlu.jpg) | ![Gece Ayasofya](resim/ayasofya-gece.jpg) |
| ![Eminönü'nde otobüs](resim/otobus.jpg) | ![Gece Eminönü durağı](resim/gece.jpg) |

**Şu anki bölge:** Galata, Karaköy, Eminönü, Kapalıçarşı, Sarayburnu (yaklaşık 3,1 x 3,7 km, 13.700 bina, 5.800 yol parçası).

## Çalıştır
Node 22 ya da üstü gerekir.
```
git clone https://github.com/yakupekncii/istanbul-3d.git
cd istanbul-3d
npm install
npm run dev
```
Tarayıcıda http://localhost:5175 adresini aç. En iyi sonuç güncel Chrome ya da Edge'de, ayrı ekran kartıyla alınır.

| Tuş | İş |
| - | - |
| W A S D, oklar | Sür, yürü |
| Boşluk | El freni, zıpla |
| E | Arabaya bin, in |
| Shift | Koş |
| H | Korna |
| Esc | Mola: ayarlar, arabayı yola koy, ana ekrana çık |
| T | Günün saati |
| R | Arabayı yola koy |
| F | Kare hızı |

Esc menüsünden günün saati, görüntü kalitesi, trafik yoğunluğu, ses ve fare hızı değişir. Oyun kolu desteği de var. Adres sonuna `?saat=gece`, `?oran=1` (çözünürlük) ve `?ayna=0.25` (su yansıması) eklenebilir.

## İçinde ne var?
- Şerit, ışık ve takip mesafesine uyan trafik: otomobil, taksi, minibüs, otobüs
- T1 ve T5 tramvayları, duraklar, kırmızı nostaljik tramvay
- Galata Köprüsü: üstünde balıkçılar, altında yürüyüş yolu ve lokantalar
- Yalnız yaya geçidinden geçen yayalar; Sultanahmet, Eminönü, Kapalıçarşı ve Galata çevresinde bayraklı rehberiyle gezen turist kafileleri
- İskeleler arasında sefer yapan, yanaşıp kalkan vapurlar, peşlerinde martılar, balık ekmek tekneleri; martı ve düdük sesleri
- Eminönü, Karaköy ve Haliç iskelelerinden vapura binilir: güvertede gezilir, karşıda inilir, istenirse yol atlanır
- Trafik lambaları, levhalar, sokak adı tabelaları
- Kapalıçarşı: 90 sokağı, boyalı tonozları ve dükkânlarıyla içinde gezilir
- Ayasofya, Sultanahmet, Süleymaniye, Yeni Cami, Galata Kulesi, Dikilitaş, çeşmeler ve türbeler kendi biçimleriyle; üç büyük caminin avlusuna girilir, geceleri ışıklandırılır
- Haritadaki 7.600'den fazla yerin gerçek adı: dükkân tabelaları, kurum levhaları, han yazıları

En ayrıntılı işlenen yer Eminönü Meydanı ile Galata Köprüsü çevresi.

## Neyi gerçek, neyi temsili?
- **Gerçek:** sokaklar ve adları, haritada kayıtlı dükkân ve kurum adları, Kapalıçarşı'nın sokak planı, bina izleri, kıyı çizgisi, tepeler, köprülerin yeri.
- **Tahmini:** bina yüksekliklerinin çoğu. OpenStreetMap'te kat sayısı olan bina az.
- **Temsili:** trafiğin akışı, ışık süreleri, levhaların yeri, tramvay saatleri, cepheler, haritada adı olmayan dükkânların tabelaları, Kapalıçarşı'nın ölçüleri ve süslemeleri, simge yapıların ayrıntısı (yerleri haritadan, biçimleri fotoğraflarından ve bilinen ölçülerinden). Öteki camiler hâlâ genel kalıpla çiziliyor.

## Kod
| Yer | Ne |
| - | - |
| `araclar/` | OpenStreetMap ve yükseklik verisini oyunun haritasına çevirir. Bölge sınırı `bolge.mjs` içinde |
| `src/harita.js`, `src/carpisma.js` | Zemin yüksekliği, kıyı, köprü ve duvarlar |
| `src/dunya/` | Arazi, binalar, simge yapılar (`simge.js`), cepheler, yollar, işaretler, sahil, su, gökyüzü, çizilen dokular |
| `src/trafik/` | Araç modelleri, trafik, tramvay |
| `src/insan/` | Balıkçılar ve yayalar |
| `src/oyuncu/` | Araba, yürüyen karakter, kamera, tuşlar, ses |
| `src/arayuz/` | Göstergeler, Esc menüsü, küçük harita, "şehri tanı" kartları (`yerler.js`) |

Haritayı yenilemek için: `npm run harita-cek`, sonra `npm run harita`.

Katkı için [CONTRIBUTING.md](CONTRIBUTING.md). Lisanslar için [KAYNAKLAR.md](KAYNAKLAR.md).
