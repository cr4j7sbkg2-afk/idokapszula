/* Karakterek (InnoXmas): itt áll, kinek milyen képe van a people/ mappában.
   Kulcs: a személy azonosítója (a névsor szerint). Akinek nincs sora, rajzolt manót kap.
   - people/<azonosító>.webp        arckép, 400×400 (kör alakú jelvény)
   - people/full/<azonosító>.webp   portré a csapatképhez, 640×640
   - people/scene/<azonosító>.webp  egész alakos, átlátszó hátterű kép a kezdőlap falujához */
window.IDOKAPSZULA_CHARS = {
  judit: 'Karácsonyi angyal',
  stefanie: 'Mikulásné, a műhely főnöke',
  matyi: 'Krampusz (a kedves fajta)',
  csani: 'Diótörő',
  norbi: 'Műhelymanó',
  krisz: 'Télapó, saját szakállal',
  petra: 'Hótündér',
  boti: 'Rénszarvas',
  beni: 'Mézeskalács-inas',
  balazs: 'A Csengős'
};
/* vendégek a csapatképen: saját vendégbelépőjük van (zoli, peti), de karakterük nem kerül a faluba, a házra és a fára */
window.IDOKAPSZULA_GUESTS = [
  { id: 'peti', name: 'Peti', char: 'Karácsonyi postás' },
  { id: 'zoli', name: 'Zoli', char: 'Szánhajtó kapitány' }
];
window.IDOKAPSZULA_AVATARS = {
  balazs: 'balazs.webp',
  beni: 'beni.webp',
  boti: 'boti.webp',
  csani: 'csani.webp',
  judit: 'judit.webp',
  krisz: 'krisz.webp',
  matyi: 'matyi.webp',
  norbi: 'norbi.webp',
  peti: 'peti.webp',
  petra: 'petra.webp',
  stefanie: 'stefanie.webp',
  zoli: 'zoli.webp'
};
