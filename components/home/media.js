// Real photography used on the landing (Pexels, free licence). One place to swap for
// Lumio's own generated shots later.
export const px = (id, w = 900) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${w}`;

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
