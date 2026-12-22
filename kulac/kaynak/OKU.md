# Kaynak

`../index.html` tek başına çalışır; bu klasör yalnızca değiştirmek içindir.

    npm install
    node build.mjs            # src + gen -> ../index.html
    node sculpt/bake.mjs el   # bir heykeli yeniden üret (el, parmak, bas, govde, balina, dalgic, tas)

- `src/` oyun, ses, gölgelendiriciler ve metinler
- `sculpt/` heykellerin tarifleri, `gen/` pişmiş hâlleri
- `shot.mjs`, `rt.mjs`, `perf.mjs` görüntü ve hız denemeleri (Chrome gerekir; önce `../.shots` klasörünü oluştur)
