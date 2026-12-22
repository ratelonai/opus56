# Kırpık

`index.html` dosyasına çift tıkla, **Işığı yak** düğmesine bas. Kurulum, sunucu ve internet gerekmez.
Chrome ya da Edge ile, sesi açarak ve F11 tam ekranda en iyisi. Açılış yaklaşık bir dakika sürer; sonra sahne senindir.

- Sahnedeki lambayı tutup sürükle (çift tık ya da `R`: yerine döner). Boş yeri sürükle: bakışı çevir. Tekerlek: yaklaş.
- `1`–`4` lambalar, `V` bakış, `M` ses, `Esc` açılışı geç.
- Kendi resmini seçebilir, pencereye bırakabilir ya da yapıştırabilirsin. Resim bilgisayarından çıkmaz.

---

**Aşağısı sürprizi bozar.**

Dört ayrı resmin hepsi aynı siyah kâğıt yığınının gerçek gölgesidir; duvara yansıtılan hazır bir görüntü yoktur.
Bir kâğıdın düzlemi öteki iki lambadan geçecek biçimde eğilirse o lambalar onu kenarından görür ve gölgesi kaybolur.
Böylece her renkli lamba yalnızca kendi kâğıtlarının gölgesini düşürür, üçü birleşince renkli resim çıkar.
Kâğıdın ışın boyunca nerede durduğu bu resimleri değiştirmez; dördüncü lambanın sözü bu serbestlikle çözülür.

Denetim: tarayıcı konsolunda `olc()` yaz. Duvardaki gölge haritasını geri okur ve hedef resimlerle karşılaştırır.

Kaynak `src/` içinde; `node build.mjs` tek dosyayı yeniden üretir.
