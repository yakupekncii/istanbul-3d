// Oyunun kapsadığı bölge. Haritayı büyütmek için sınırları değiştir,
// sonra: npm run harita-cek && npm run harita
export const BOLGE = {
  ad: 'Galata - Eminönü',
  guney: 41.003, bati: 28.955, kuzey: 41.036, dogu: 28.992,
  lat0: 41.0195, lon0: 28.9735,
  mLat: 111062, mLon: 84092, // bu enlemde bir derecenin metre karşılığı
};
export const metre = (lat, lon) => [(lon - BOLGE.lon0) * BOLGE.mLon, -(lat - BOLGE.lat0) * BOLGE.mLat];

// Deniz üstündeki köprüler. Eksen, iki yönün tam ortasından geçer. Uçlar karaya biraz girer.
export const KOPRULER = [
  { ad: 'Galata Köprüsü', genislik: 42, yukseklik: 5.2, eksen: [[41.01800, 28.97172], [41.02205, 28.97462]] },
  { ad: 'Atatürk Köprüsü', genislik: 27, yukseklik: 5.2, eksen: [[41.02275, 28.96210], [41.02300, 28.96256], [41.02541, 28.96772], [41.02560, 28.96812]] },
];
