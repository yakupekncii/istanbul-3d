# Katkı

Her türlü katkı işe yarar, kod bilmek şart değil.

*English: fork, create a branch, change, run `npm run build`, open a pull request. Issues in English are fine.*

## Adım adım
1. Bu sayfanın sağ üstündeki **Fork** düğmesine bas. Projenin bir kopyası senin hesabına gelir.
2. Kopyanı bilgisayarına indir ve çalıştır (`KULLANICI` yerine kendi adını yaz):
   ```
   git clone https://github.com/KULLANICI/istanbul-3d.git
   cd istanbul-3d
   npm install
   npm run dev
   ```
3. Yeni bir dal aç: `git checkout -b galata-kulesi`
4. Değişikliğini yap. Kaydettikçe http://localhost:5175 kendini yeniler.
5. Gönder: `git add .`, `git commit -m "Galata Kulesi modeli"`, `git push -u origin galata-kulesi`
6. GitHub'da çıkan **Compare & pull request** düğmesine bas, ne yaptığını yaz, bir ekran görüntüsü ekle.

Büyük bir işe başlamadan önce **Issues** bölümüne "bunu yapıyorum" diye yaz, iki kişi aynı işi yapmasın. Kod bilmiyorsan hata ve fikirlerini de oraya yazabilirsin.

## Kolay başlangıçlar
- **Yer kartı ekle:** `src/arayuz/yerler.js` içine bir satır. Bilgi kısa ve doğrulanabilir olsun, kaynağını isteğe yaz.
- **Tabela düzelt:** Bir dükkânın ya da kurumun adı yanlışsa veya yoksa OpenStreetMap'e ekle. Oyundaki tabelalar oradan gelir.
- **Haritayı düzelt:** Kat sayısı ya da yol yanlışsa doğrudan [OpenStreetMap](https://www.openstreetmap.org)'te düzelt. Harita yenilenince buraya da gelir.

## Büyük işler
- Galata Kulesi, Yeni Cami, Süleymaniye, Ayasofya gibi yapıların modelleri (glTF, gerçek ölçü, 60 bin üçgenden az)
- Daha ayrıntılı araç ve insan modelleri
- Yaya ve trafik davranışı: kaza, kırmızıda geçen, durağa yanaşan minibüs
- Yeni bölgeler
- Telefon için hafif görüntü ayarı

## Kurallar
- Eklediğin her model, doku ve ses için lisansı `KAYNAKLAR.md` dosyasına yaz. Yalnız CC0, CC-BY ya da kendi işin kabul edilir.
- Google Haritalar ya da Google Earth'ten model, doku veya ölçü alma. Lisansı izin vermiyor.
- Gerçek marka logosu kullanma. Haritadaki yer adları düz yazıyla yazılabilir.
- Göndermeden önce `npm run build` çalışsın ve bölgede birkaç dakika sür.
