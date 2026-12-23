// Real photography used on the landing (Pexels, free licence). One place to swap for
// Editside's own generated shots later.
// Numbers are Pexels ids, strings are Unsplash photo ids (free licence, hotlinked as Unsplash asks).
export const px = (id, w = 900) => typeof id === "string"
  ? `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=72`
  : `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${w}`;

// Real product photography across categories (Unsplash, unbranded or barely branded).
export const U = {
  handReach: "1574676122993-cd7fcf7f9030", handSoft: "1617069897015-7d27a76232ed", handsTwo: "1566592802312-4fb1d22b3d60",
  budsCase: "1655560378428-7605bda51749", budsDuo: "1590658268037-6bf12165a8df", budsDark: "1722439667098-f32094e3b1d4", budsOpen: "1668649176554-3ad841a780d0",
  phonesClay: "1618366712010-f4ae9c647dcb", phonesWhite: "1641048930621-ab5d225ae5b0", phonesYellow: "1505740106531-4243f3831c78",
  watchRound: "1632794716789-42d9995fb5b6", watchBand: "1575311373937-040b8e1fd5b6",
  shoeColor: "1560769629-975ec94e6a86", shoeBeige: "1603808033192-082d6919d3e1", shoeGrey: "1605034313761-73ea4a0cfbf3",
  serum: "1608571423902-eed4a5ad8108", serumHand: "1620916297397-a4a5402a3c6c", tube: "1620916566398-39f1143ab7be",
  jar: "1763503834047-ac85c4105c0b", orangeSkin: "1615397349754-cfa2066a298e", darkJars: "1567721913486-6585f069b332",
  perfHand: "1784183972601-17a1b00ea05e", perfOrange: "1622618991746-fe6004db3a47", perfAmber: "1761329842950-f3551938e4da", perfPink: "1543422655-ac1c6ca993ed",
  camera: "1452780212940-6f5c0d14d848", sunBeach: "1566421966482-ad8076104d8e", sunGold: "1589642380614-4a8c2147b857",
  phoneHand: "1691256676376-357c3aa66c89",
  holdBottle: "1601049541079-473f79fd3746", holdJar: "1659533931822-3459fb20ec18", holdDark: "1668022812056-261bd7dbafad",
};

// Two unbranded product series, so one product carries each story:
//  OIL  = a cleansing-oil pump bottle shot on many studio sets (photographer series)
//  TUB  = a white supplement tub held by one model (photographer series)
export const OIL = { product: 15569181, silk: 16378451, moss: 15569179, florals: 16378442, vanity: 16378447, marble: 15569177, duo: 16378446, flatlay: 15569183, drape: 16378450 };
export const TUB = { hold: 17891264, hug: 17891270, still: 17891259 };

export const P = {
  coverWoman: 17891264,   // model holding the white tub (TUB series)
  handsPerfume: 15569179, // oil bottle on moss and wood (OIL series)
  manPerfume: 14687019,   // man in dinner jacket with fragrance
  stillPerfume: 15569181, // oil bottle product photo (OIL series)
  amberPerfume: 16378451, // oil bottle on silk (OIL series)
  serumWhite: 16378451, tube: 10897819, towel: 6635917, cosmeticsWhite: 7691161,
  sneakerBox: 7289729, watchDark: 9713527, watches: 8968349, watchWrist: 8533465,
  lipDark: 4938514, tubesPink: 12969358, flatlay: 8558523,
  holdBottle: 934674, dropper: 8990733, holdTub: 17891264,
  phonesTrench: 7896560, jacket: 8968349, phonesYellow: 16969437,
  coffeeHand: 4829080, coffeePack: 39468353,
  lipModel: 6648494, lipsPink: 7256145, lipsRow: 7256093,
  bagRed: 10720158, bagWoman: 20086671, bags: 21897132,
  sunnies: 5376562, sunniesWoman: 18742635, sunniesJacket: 5891808,
};
