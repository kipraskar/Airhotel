// Room list and types, carried over from the old app.
export interface Room {
  num: string;
  building: 'A' | 'B';
  floor: 1 | 2;
  type: string;
}

const TYPES: Record<string, string> = {
  "101A":"TWI","102A":"TWI","103A":"TWIV","104A":"TWI","105A":"TWIV","106A":"TWIV","107A":"TWIV","108A":"TWIV","109A":"TWIV","110A":"TWIV","111A":"TWIV","112A":"TWIV",
  "114A":"TWIV","115A":"TWIV","116A":"TWIDV","117A":"TWIDV","118A":"TWID","119A":"TWID","121A":"TWI","122A":"TWI","123A":"TWI","124A":"TRPLN-V","125A":"TWI","127A":"TRPLN",
  "201A":"TWI","202A":"TWI","203A":"TWIV","204A":"TWI","205A":"TWIV","206A":"TWIV","207A":"TWIV","208A":"TWIV","209-211A":"QUAD","210-212A":"QUAD",
  "214A":"TWIV","215A":"TWIV","216A":"TWIDV","217A":"TWIDV","218A":"TWID","219A":"TWID","220A":"TWI","221A":"TWI","222A":"TWI","223A":"TWI","224A":"TWI","225A":"TWI","226A":"TWI","227A":"TRPLN","228A":"TWI","230A":"TRPLN-V",
  "101B":"TWI","102B":"TWI","103B":"TWI","104B":"TWI","105B":"TWI","106B":"TWI","107B":"TWIDV","108B":"TWIDV","109B":"TWID","110B":"TWID","111B":"TWIV","112B":"TWIV",
  "114B":"TWIDV","115B":"TWIDV","116B":"TWID","117B":"TWID","118B":"TRPLN","119B":"TWI","120B":"TWIN","121B":"TWI","122B":"TRPLN","123B":"TWI",
  "201B":"TWIV","202B":"TWIV","203B":"TWIV","204B":"TWIV","205B":"TWIV","206B":"TWIV","207B":"TWIV","208B":"TWIV","209B":"TWI","210B":"TWI","211B":"VIP","212B":"VIP",
  "214B":"VIP","215B":"VIP","216B":"TWI","217B":"TWIV","218B":"TWI","219B":"TWIV","220B":"TWIV","221B":"TWIV","222B":"TWIV","223B":"TWIV","224B":"TWIV","226B":"TWIV",
};

export const ROOMS: Room[] = Object.entries(TYPES).map(([num, type]) => ({
  num,
  type,
  building: num.endsWith('A') ? 'A' : 'B',
  floor: parseInt(num, 10) < 200 ? 1 : 2,
}));

export const isVip = (r: Room) => r.type.includes('VIP');
