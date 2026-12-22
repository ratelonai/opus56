export const T = {
  intro: [
    ['Beşparmak Dağları’nın ortasında bir deniz vardır.', 5.4],
    ['Hiçbir haritada yoktur.', 3.8],
    ['Sünger avcıları burada hep aynı şeyi anlatır:', 4.2],
    ['dibi olmadığını.', 4.0],
    ['O gece rüzgâr yoktu. Göğün ortasında hiç yıldız da yoktu.', 5.8]],
  again: [
    ['Beşparmak Dağları’nın ortasında bir deniz vardır.', 5.0],
    ['Artık haritada nerede olduğunu biliyorsun.', 5.0]],
  dive: ['Fenerini yaktın.', 'Dibe vardığında ne göreceğini kimse söylemedi.'],
  // kayıp fenerler
  lamps: [
    ['Halil’in feneri', 'Karanlıktan korkma. O da seni ilk defa görüyor.'],
    ['Eleni’nin feneri', 'Aşağısı soğuktur demişlerdi. İndikçe ısınıyor.'],
    ['Kör Yusuf’un feneri', 'Dalga sandığım şeyi saydım. Dakikada altı. Hiç şaşmıyor.'],
    ['Adı silinmiş bir fener', 'Taşları biz diktik. Yüzünü de oyduk. Ağzını oymadık; konuşursa deniz taşar.'],
    ['Meryem’in feneri', 'Fenerim söndü. Sonra biri yaktı. Bunu kimseye anlatamadım.'],
    ['Nuri Kaptan’ın feneri', 'Duvarlarda çizgiler var. Ninem de avucuma bakar, buna benzer şeyler söylerdi.']],
  whale: 'Gökte eksik olan yıldızlar buradaydı.',
  dark: ['Fener söndü.', 'Yukarısı neresiydi, unuttun.'],
  dark2: ['Fener söndü.', 'Bekle. Biliyorsun.'],
  gold: 'Biri fenerini yaktı.',
  floor: ['Dip sıcaktı.', 'Ve nefes alıyordu.'],
  god: [['Ağzı yoktu.', 4.2], ['Söyleyemediği şeyi elinde tutuyordu.', 5.0], ['Binlerce yıldır elini hiç kıpırdatmamıştı.', 5.0], ['Dökülmesin diye.', 5.0]],
  eye: 'Gözlerinde kendi ışığını gördün.',
  pov: ['Damlanın içinde küçük bir ışık iniyordu.', 'Sonra söndü.', 'Dokun.'],
  you: 'Sendin.',
  still: ['Şimdi sıra sende.', 'Elini kıpırdatma.'],
  shake: ['Aşağıda fırtına çıktı.', 'Aşağıda bir tekne battı.', 'Aşağıda biri dua ediyor.', 'Aşağıda deniz taştı.'],
  end: n => n === 0 ? 'Bin yıl geçti. Elin hiç titremedi. Aşağıda buna huzur dediler.' : n === 1 ? 'Bin yıl geçti. Elin bir kez titredi. Aşağıda buna tufan dediler.' : `Bin yıl geçti. Elin ${n} kez titredi. Aşağıda her birine bir ad verdiler.`,
  last: 'Biri daha dalıyor.'
};
