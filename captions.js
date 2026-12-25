/* Ekrandagi matnlar. Vaqtlar musiqadagi vokal iboralariga moslangan (soniyada).
   text  - matn; {so'z} bezakli yozuvda chiqadi; "/" - yangi qator, "|" - faqat telefonda yangi qator
   from  - boshlanishi, to - yo'qolishi, pace - so'zlar orasidagi vaqt
   show  - paydo bo'lishi: rise | petals | write | burst
   leave - ketishi:        wind | sink | scatter
   at    - keng ekrandagi joyi [chapdan %, tepadan %, left|center|right], atPhone - telefonda */
window.CAPTIONS = [
  { from: .15, to: 2.2, pace: .24, text: 'Tonight, / this {sky} / is yours', show: 'rise', leave: 'wind', size: 1.15, at: [7, 20, 'left'], atPhone: [7, 9, 'left'] },
  { from: 2.35, to: 5.0, pace: .28, text: 'every {petal} / knows your name', show: 'petals', leave: 'wind', size: 1.1, at: [93, 62, 'right'], atPhone: [93, 72, 'right'] },
  { from: 5.2, to: 7.8, pace: .42, text: 'come {closer}', show: 'write', leave: 'sink', size: 1.6, at: [50, 40, 'center'], atPhone: [50, 34, 'center'] },
  { from: 8.0, to: 11.4, pace: .34, text: 'even the {moon} / is leaning in', show: 'rise', leave: 'wind', size: 1.15, at: [8, 24, 'left'], atPhone: [7, 12, 'left'] },
  { from: 12.3, to: 14.9, pace: .19, text: 'and it all / took {flight}', show: 'burst', leave: 'scatter', size: 1.8, at: [50, 38, 'center'], atPhone: [50, 36, 'center'] },
  { from: 15.2, to: 18.3, pace: .32, text: 'a thousand {wings,} / one wish', show: 'petals', leave: 'wind', size: 1.1, at: [6, 58, 'left'], atPhone: [7, 66, 'left'] },
  { from: 18.7, to: 22.1, pace: .42, text: 'every color / {finding} / its way', show: 'write', leave: 'sink', size: 1.1, at: [94, 34, 'right'], atPhone: [93, 68, 'right'] },
  { from: 22.4, to: 26.0, pace: .45, text: '{there} / you are', show: 'burst', leave: 'scatter', size: 1.6, at: [7, 38, 'left'], atPhone: [50, 70, 'center'] },
  { from: 26.4, to: Infinity, pace: .30, text: 'You asked for flowers. / I turned a whole {garden} | into you.', show: 'rise', leave: 'wind', size: .95, at: [50, 72, 'center'], atPhone: [50, 68, 'center'] },
];
