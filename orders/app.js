/* Taj Orders - take market orders on the phone, make the invoice at once, keep every order in one Google Sheet.
   Pashto by default (right to left), English on a switch. Works without internet: orders wait on the phone
   and go to the sheet by themselves when the internet comes back. */
(function () {
  'use strict';
  var CAT = window.TAJ_ORDERS || { products: [], biz: {} };
  var INV = window.TajInvoice;
  var $app = document.getElementById('app');
  var POOL_TARGET = 8, POOL_LOW = 3, MAX_LINES = 9;
  var K = { me: 'taj.me', lang: 'taj.lang', orders: 'taj.orders', pool: 'taj.pool', customers: 'taj.customers',
            since: 'taj.since', full: 'taj.full', last: 'taj.last', draft: 'taj.draft', filt: 'taj.filt',
            api: 'taj.api', printq: 'taj.printq', lastName: 'taj.lastName', delq: 'taj.delq',
            visits: 'taj.visits', shops: 'taj.shops', vf: 'taj.vf' };
  var MK = window.TAJ_MARKETS || { shops: [], zip2zone: {}, city2zone: {} };
  var CATS = ['afghan', 'pakistani', 'indian', 'arab', 'halal'];
  var ZONES = ['arden', 'north', 'downtown', 'east', 'south', 'west', 'elkgrove', 'folsom', 'cordova', 'citrus',
               'roseville', 'davis', 'solano', 'yuba', 'stockton', 'modesto', 'other'];
  var NEW_DAYS = 21;               // a shop found by the research this many days ago or less is marked "new"
  var RESULTS = [['customer', 'ok'], ['interested', 'gold'], ['later', 'blue'], ['no', 'grey'], ['closed', 'red']];
  var EDIT_WINDOW = 30 * 60e3;     // tapping "I went" again this soon changes the same visit
  var PAYS = [['', 'notPaid'], ['Cash', 'cash'], ['Zelle', ''], ['Check', 'check']];
  var TERMS = [['Due on receipt', 'dueNow'], ['Net 7', 7], ['Net 15', 15], ['Net 30', 30]];

  // ------------------------------------------------------------------ words
  var L = {
    ps: {
      orders: 'ارډرونه', markets: 'مارکېټونه', settings: 'تنظیمات',
      newOrder: 'نوی ارډر', editOrder: function (n) { return n + ' سمول'; },
      synced: 'ټول لېږل شوي', syncing: 'لېږل کېږي…', offline: 'انټرنېټ نشته',
      waitingN: function (n) { return n + ' پاتې'; }, syncErr: 'ستونزه',
      today: 'نن', yesterday: 'پرون', week: 'اوه ورځې', all: 'ټول', mine: 'زما', everyone: 'د ټولو',
      sumToday: 'د نن پلور', sumWeek: 'د اوو ورځو پلور', sumAll: 'ټول پلور', sumFound: 'موندل شوي ارډرونه',
      ordersN: function (n) { return n + (n === 1 ? ' ارډر' : ' ارډرونه'); },
      cartonsN: function (n) { return n + (n === 1 ? ' کارتن' : ' کارتنونه'); },
      lbN: function (n) { return n + ' پونډه'; },
      unpaid: 'پاتې پیسې',
      search: 'لټون: د مارکېټ نوم یا د اینوایس نمبر',
      noOrders: 'دلته لا کوم ارډر نشته.', allOrders: 'ټول ارډرونه وښیه',
      unsent: 'نه دی لېږل شوی', unpaidP: 'پیسې پاتې دي', printedP: 'چاپ شوی', voidP: 'لغوه شوی', errP: 'سرور ونه مانه',
      errOrders: function (n) { return n + ' ارډرونه سرور ونه منل. هغه پرانیزئ او سم یې کړئ.'; },
      draftNew: 'یو نیمګړی ارډر پاتې دی.', draftEdit: function (n) { return 'د ' + n + ' سمون نیمګړی پاتې دی.'; },
      resume: 'دوام', discard: 'پاک یې کړئ', confirmDiscard: 'نیمګړی ارډر پاک کړئ؟',
      step1: 'مارکېټ', step2: 'مالونه', step3: 'کتنه',
      findMarket: 'د مارکېټ نوم ولیکئ…', addMarket: 'نوی مارکېټ',
      addNamed: function (s) { return '«' + s + '» نوی مارکېټ ورزیات کړئ'; },
      marketName: 'د مارکېټ نوم', phone: 'تلیفون (WhatsApp)', address: 'پته', optional: 'اختیاري',
      saveBtn: 'خوندي کړئ', cancel: 'پرېږدئ', next: 'بل ګام', back: 'شاته', change: 'بدلول', changed: 'بدله شوې',
      priceTxt: function (x) { return 'هر پونډ ' + x; }, cartonTxt: function (x) { return 'یو کارتن ' + x + ' پونډه'; },
      pricePerLb: 'بیه (یو پونډ)', lbPerCarton: 'پونډه په یو کارتن کې', lbWord: 'پونډه',
      needItems: 'لږ تر لږه یو مال ورزیات کړئ.', tooMany: 'یو اینوایس تر 9 ډوله مالونو زیات نه اخلي.',
      needName: 'د مارکېټ نوم ولیکئ.', badNum: 'یوه شمېره سمه نه ده.',
      subtotal: 'جمع', discount: 'تخفیف ($)', total: 'ټولټال', badDiscount: 'تخفیف له جمع څخه زیات دی.',
      date: 'نېټه', payment: 'پیسې', notPaid: 'لا نه دي ورکړل شوې', cash: 'نغدې', check: 'چک',
      terms: 'د پیسو وخت', dueNow: 'همدا اوس', netN: function (n) { return n + ' ورځې'; },
      notes: 'یادښت', notesPh: 'که څه لیکل غواړئ…',
      saveOrder: 'ارډر ثبت کړئ', saveChanges: 'بدلونونه خوندي کړئ',
      saved: 'ارډر ثبت شو', savedOff: 'ارډر ثبت شو. چې انټرنېټ راشي، شیټ ته ځي.',
      noNumbers: 'د اینوایس نمبر پاتې نه دی. یو ځل انټرنېټ ته وصل شئ.',
      fewNumbers: function (n) { return 'یوازې ' + n + ' اینوایس نمبرونه پاتې دي. انټرنېټ ته وصل شئ چې نور راشي.'; },
      sendPdf: 'په WhatsApp یې ولېږئ', sendPic: 'انځور', waText: 'لنډ پیغام', print: 'چاپ', editBtn: 'سمول',
      payBtn: 'پیسې', voidBtn: 'لغوه', restore: 'بېرته فعال',
      confirmVoid: 'دا ارډر لغوه کوئ؟ نمبر یې پاتې کېږي، خو په ټولټال کې نه شمېرل کېږي.',
      voided: 'ارډر لغوه شو', restored: 'ارډر بېرته فعال شو', yes: 'هو', no: 'نه',
      preparing: 'اینوایس جوړېږي…', downloaded: 'فایل ښکته شو. اوس یې په WhatsApp کې ولېږئ.',
      notFound: 'دا ارډر ونه موندل شو.',
      takenBy: 'ارډر اخیستونکی', printedAt: 'چاپ', notPrinted: 'لا نه دی چاپ شوی', savedAt: 'ثبت شوی',
      unsentLong: 'دا ارډر لا شیټ ته نه دی رسېدلی. چې انټرنېټ راشي، پخپله ځي.',
      errLong: function (m) { return 'سرور دا ارډر ونه مانه: ' + m; },
      didPrint: 'کاغذ سم چاپ شو؟', markedPrinted: 'په شیټ کې یې چاپ شوی ولیکل شو',
      payTitle: 'پیسې څنګه ورکړل شوې؟', paySaved: 'پیسې ثبت شوې',
      lastOrder: 'وروستی ارډر', call: 'زنګ', newFor: 'د دې مارکېټ نوی ارډر', editMarket: 'مارکېټ سمول',
      marketSaved: 'مارکېټ خوندي شو', noMarkets: 'تر اوسه هېڅ مارکېټ نشته.',
      yourName: 'ستاسو نوم', language: 'ژبه', syncNow: 'همدا اوس ولېږئ', lastSync: 'وروستی ځل',
      never: 'هېڅکله', numbersReady: 'تیار اینوایس نمبرونه', unsentCount: 'نه دي لېږل شوي',
      install: 'اپ د تلیفون په سکرین کېږدئ', installIos: 'په iPhone کې: Share او بیا Add to Home Screen',
      installBtn: 'نصب', openSheet: 'د ارډرونو شیټ (Google Sheets)', signOut: 'له دې تلیفون څخه وتل',
      confirmSignOut: 'له دې تلیفون څخه وځئ؟ ارډرونه په شیټ کې خوندي پاتې کېږي.',
      cantSignOut: function (n) { return 'لا ' + n + ' ارډرونه نه دي لېږل شوي. لومړی انټرنېټ ته وصل شئ.'; },
      version: 'نسخه', nameSaved: 'نوم خوندي شو',
      welcome: 'ښه راغلاست',
      setupLead: 'دلته د مارکېټونو ارډرونه ثبتوئ. اینوایس سملاسي جوړېږي او ټول ارډرونه په یوه ځای کې ساتل کېږي.',
      namePh: 'لکه: بلال', pin: 'د ټیم PIN', pinHelp: 'دا PIN د ټیم ټولو غړو ته یو دی.', start: 'پیل',
      checking: 'ګورم…', wrongPin: 'PIN سم نه دی.',
      locked: 'ډېر ځله غلط PIN ولیکل شو. 10 دقیقې وروسته بیا هڅه وکړئ.',
      noPinSet: 'په شیټ کې لا PIN نه دی ټاکل شوی.', needNet: 'د لومړي ځل لپاره انټرنېټ ته اړتیا ده.',
      noApi: 'د سرور پته لا نه ده ټاکل شوې.', serverErr: 'سرور ځواب ورنه کړ. بیا هڅه وکړئ.',
      pinChanged: 'د ټیم PIN بدل شوی. نوی PIN ولیکئ.', enterPin: 'نوی PIN', needYourName: 'خپل نوم ولیکئ.',
      storageFull: 'د تلیفون حافظه ډکه ده.',
      deliverBtn: 'تحویل شو', undeliverBtn: 'تحویل بېرته', deliveredP: 'تحویل شوی', deliveredAt: 'تحویل',
      notDelivered: 'لا نه دی تحویل شوی', markedDelivered: 'تحویل ثبت شو', unmarkedDelivered: 'تحویل بېرته واخیستل شو',
      toDeliver: 'نه دي تحویل شوي', anyStatus: 'ټول',
      againBtn: 'بیا همدا ارډر', againFrom: function (n) { return 'له ' + n + ' څخه نوی ارډر جوړ شو. شمېرې وګورئ.'; },
      deleteBtn: 'ارډر ړنګ کړئ',
      confirmDelete: function (n) { return n + ' بشپړ ړنګوئ؟ له شیټ او ټولو تلیفونونو څخه وځي. که اینوایس مارکېټ ته ورکړل شوی وي، «لغوه» ښه ده.'; },
      deleted: 'ارډر ړنګ شو', goneElsewhere: function (n) { return n + ' په بل تلیفون کې ړنګ شوی و.'; },
      // shop visits
      visits: 'لیدنې', shopsN: function (n) { return n + ' دوکانونه'; },
      seenOf: 'لیدل شوي دوکانونه', seenToday: 'نن', interested: 'لېوال', customersP: 'پېرودونکي', comeBack: 'بیا ورتګ',
      cat_afghan: 'افغاني', cat_pakistani: 'پاکستاني', cat_indian: 'هندي', cat_arab: 'عربي او ایراني', cat_halal: 'نور حلال',
      allAreas: 'ټولې سیمې',
      zone_arden: 'Arden او Carmichael', zone_north: 'شمالي سکرامنټو', zone_downtown: 'ډاونټاون او Midtown',
      zone_east: 'ختیځ سکرامنټو', zone_south: 'جنوبي سکرامنټو', zone_west: 'West Sacramento',
      zone_elkgrove: 'Elk Grove', zone_folsom: 'Folsom او El Dorado Hills', zone_cordova: 'Rancho Cordova',
      zone_citrus: 'Citrus Heights او Fair Oaks', zone_roseville: 'Roseville او Rocklin', zone_davis: 'Davis او Woodland',
      zone_solano: 'Fairfield او Vacaville', zone_yuba: 'Yuba City او Marysville', zone_stockton: 'Stockton، Lodi او Tracy',
      zone_modesto: 'Modesto', zone_other: 'نورې سیمې',
      st_all: 'ټول', st_todo: 'نه دي لیدل شوي', st_today: 'نن لیدل شوي', st_follow: 'بیا ورځو', st_done: 'لیدل شوي',
      st_new: 'نوي', newP: 'نوی', bothP: 'مارکېټ او رستورانت', openQ: 'خلاص دی؟',
      seenN: function (n) { return n + ' لیدل شوي'; }, openAll: 'ټول وښیه', closeAll: 'ټول پټ کړه',
      kinds: { grocery: 'مارکېټ', supermarket: 'سوپرمارکېټ', halal_meat: 'حلال غوښه', bakery: 'نانوايي', sweets: 'شیریني',
               dried_fruit: 'وچه مېوه', restaurant: 'رستورانت', other: '' },
      origins: { Persian: 'ایراني', Turkish: 'ترکي', Armenian: 'ارمني', 'Fiji Indian': 'فیجي هندي', Bangladeshi: 'بنګله‌دېشي' },
      sortArea: 'سیمې', sortCat: 'ډول', sortNear: 'نږدې', locating: 'ستاسو ځای ګورم…',
      noLocation: 'ستاسو ځای پیدا نه شو. د تلیفون Location چالان کړئ.',
      went: 'لاړم', seenP: 'لیدل شوی', notSeen: 'لا نه دی لیدل شوی', lastVisit: 'وروستۍ لیدنه',
      r_customer: 'ارډر یې راکړ', r_interested: 'لېوال دی', r_later: 'بیا ورځو', r_no: 'نه یې غواړي', r_closed: 'تړلی و',
      howWent: 'څه وشول؟', visitNotePh: 'لکه: مالک نه و، د جمعې ورځ بیا ورشئ',
      visitSaved: 'لیدنه ثبت شوه', visitUndone: 'لیدنه بېرته واخیستل شوه', undo: 'بېرته',
      map: 'نقشه', directions: 'لار', routeN: function (n) { return 'د راتلونکو ' + n + ' دوکانونو لار'; },
      addShop: 'نوی دوکان', shopName: 'د دوکان نوم', shopKind: 'ډول (لکه سودا، قصابي، رستورانت)', city: 'ښار',
      shopType: 'د دوکان ډول', shopSaved: 'دوکان خوندي شو', removeShop: 'دا دوکان له لست څخه لرې کړئ',
      confirmRemoveShop: 'دا دوکان له لست څخه لرې کوئ؟', shopRemoved: 'دوکان لرې شو',
      noShops: 'دلته هېڅ دوکان نشته.', allShops: 'ټول دوکانونه وښیه', searchShops: 'لټون: نوم، سړک یا ښار',
      checkOpen: 'ډاډه نه یو چې لا خلاص دی؛ ورشئ او وګورئ.', customerP: 'پېرودونکی', website: 'وېبپاڼه',
      visitsN: function (n) { return n + (n === 1 ? ' لیدنه' : ' لیدنې'); }, noVisits: 'لا څوک دې دوکان ته نه دی تللی.',
      addedBy: function (n) { return n + ' ورزیات کړ'; }, miles: function (n) { return n + ' مایله'; },
      agoNow: 'همدا اوس', agoMin: function (n) { return n === 1 ? 'یوه دقیقه مخکې' : n + ' دقیقې مخکې'; },
      agoHour: function (n) { return n === 1 ? 'یو ساعت مخکې' : n + ' ساعته مخکې'; },
      agoDays: function (n) { return n + ' ورځې مخکې'; }, newOrderHere: 'د دې دوکان ارډر',
      area: 'سیمه', shopExists: 'دا دوکان مخکې په لست کې شته.', editShop: 'دوکان سم کړئ', yourVisit: 'ستاسو لیدنه؛ د سمولو لپاره یې ووهئ'
    },
    en: {
      orders: 'Orders', markets: 'Markets', settings: 'Settings',
      newOrder: 'New order', editOrder: function (n) { return 'Edit ' + n; },
      synced: 'All sent', syncing: 'Sending…', offline: 'Offline',
      waitingN: function (n) { return n + ' waiting'; }, syncErr: 'Problem',
      today: 'Today', yesterday: 'Yesterday', week: '7 days', all: 'All', mine: 'Mine', everyone: 'Everyone',
      sumToday: 'Sales today', sumWeek: 'Sales, last 7 days', sumAll: 'All sales', sumFound: 'Orders found',
      ordersN: function (n) { return n + (n === 1 ? ' order' : ' orders'); },
      cartonsN: function (n) { return n + (n === 1 ? ' carton' : ' cartons'); },
      lbN: function (n) { return n + ' lb'; },
      unpaid: 'Unpaid',
      search: 'Search: market name or invoice number',
      noOrders: 'No orders here yet.', allOrders: 'Show all orders',
      unsent: 'Not sent', unpaidP: 'Unpaid', printedP: 'Printed', voidP: 'Cancelled', errP: 'Server refused',
      errOrders: function (n) { return n + ' orders were refused by the server. Open them and fix them.'; },
      draftNew: 'An unfinished order is waiting.', draftEdit: function (n) { return 'Unfinished changes to ' + n + '.'; },
      resume: 'Continue', discard: 'Discard', confirmDiscard: 'Discard the unfinished order?',
      step1: 'Market', step2: 'Products', step3: 'Review',
      findMarket: 'Type the market name…', addMarket: 'New market',
      addNamed: function (s) { return 'Add “' + s + '” as a new market'; },
      marketName: 'Market name', phone: 'Phone (WhatsApp)', address: 'Address', optional: 'optional',
      saveBtn: 'Save', cancel: 'Cancel', next: 'Next', back: 'Back', change: 'Change', changed: 'changed',
      priceTxt: function (x) { return x + ' / lb'; }, cartonTxt: function (x) { return x + ' lb / carton'; },
      pricePerLb: 'Price / lb', lbPerCarton: 'lb per carton', lbWord: 'lb',
      needItems: 'Add at least one product.', tooMany: 'One invoice holds at most 9 products.',
      needName: 'Type the market name.', badNum: 'A number is not right.',
      subtotal: 'Subtotal', discount: 'Discount ($)', total: 'Total', badDiscount: 'The discount is more than the subtotal.',
      date: 'Date', payment: 'Payment', notPaid: 'Not paid yet', cash: 'Cash', check: 'Check',
      terms: 'Terms', dueNow: 'Due on receipt', netN: function (n) { return 'Net ' + n; },
      notes: 'Note', notesPh: 'Anything to remember…',
      saveOrder: 'Save order', saveChanges: 'Save changes',
      saved: 'Order saved', savedOff: 'Order saved. It goes to the sheet when the internet is back.',
      noNumbers: 'No invoice number left. Connect to the internet once.',
      fewNumbers: function (n) { return 'Only ' + n + ' invoice numbers left. Connect to the internet to get more.'; },
      sendPdf: 'Send on WhatsApp', sendPic: 'Picture', waText: 'Short message', print: 'Print', editBtn: 'Edit',
      payBtn: 'Payment', voidBtn: 'Cancel', restore: 'Restore',
      confirmVoid: 'Cancel this order? Its number stays, but it no longer counts in the totals.',
      voided: 'Order cancelled', restored: 'Order restored', yes: 'Yes', no: 'No',
      preparing: 'Making the invoice…', downloaded: 'File downloaded. Now attach it in WhatsApp.',
      notFound: 'This order was not found.',
      takenBy: 'Taken by', printedAt: 'Printed', notPrinted: 'Not printed yet', savedAt: 'Saved',
      unsentLong: 'This order has not reached the sheet yet. It goes by itself when the internet is back.',
      errLong: function (m) { return 'The server refused this order: ' + m; },
      didPrint: 'Did the paper print well?', markedPrinted: 'Marked as printed in the sheet',
      payTitle: 'How was it paid?', paySaved: 'Payment saved',
      lastOrder: 'Last order', call: 'Call', newFor: 'New order for this market', editMarket: 'Edit market',
      marketSaved: 'Market saved', noMarkets: 'No markets yet.',
      yourName: 'Your name', language: 'Language', syncNow: 'Sync now', lastSync: 'Last sync',
      never: 'never', numbersReady: 'Invoice numbers ready', unsentCount: 'Not sent',
      install: 'Put the app on your home screen', installIos: 'On iPhone: Share, then Add to Home Screen',
      installBtn: 'Install', openSheet: 'Order book (Google Sheets)', signOut: 'Sign out on this phone',
      confirmSignOut: 'Sign out on this phone? The orders stay safe in the sheet.',
      cantSignOut: function (n) { return n + ' orders are not sent yet. Connect to the internet first.'; },
      version: 'version', nameSaved: 'Name saved',
      welcome: 'Welcome',
      setupLead: 'Take market orders here. The invoice is made at once and every order is kept in one place.',
      namePh: 'e.g. Bilal', pin: 'Team PIN', pinHelp: 'Everyone on the team uses the same PIN.', start: 'Start',
      checking: 'Checking…', wrongPin: 'Wrong PIN.',
      locked: 'Too many wrong PINs. Try again in 10 minutes.',
      noPinSet: 'No PIN is set in the sheet yet.', needNet: 'The first time you need the internet.',
      noApi: 'The server address is not set yet.', serverErr: 'The server did not answer. Try again.',
      pinChanged: 'The team PIN has changed. Type the new PIN.', enterPin: 'New PIN', needYourName: 'Type your name.',
      storageFull: 'The phone storage is full.',
      deliverBtn: 'Delivered', undeliverBtn: 'Undo delivered', deliveredP: 'Delivered', deliveredAt: 'Delivered',
      notDelivered: 'Not delivered yet', markedDelivered: 'Marked as delivered', unmarkedDelivered: 'Delivery mark removed',
      toDeliver: 'Not delivered', anyStatus: 'Any',
      againBtn: 'Order again', againFrom: function (n) { return 'New order made from ' + n + '. Check the numbers.'; },
      deleteBtn: 'Delete order',
      confirmDelete: function (n) { return 'Delete ' + n + ' for good? It leaves the sheet and every phone. If the market already has the invoice, Cancel is better.'; },
      deleted: 'Order deleted', goneElsewhere: function (n) { return n + ' was deleted on another phone.'; },
      // shop visits
      visits: 'Visits', shopsN: function (n) { return n + ' shops'; },
      seenOf: 'Shops visited', seenToday: 'Today', interested: 'Interested', customersP: 'Customers', comeBack: 'Go back',
      cat_afghan: 'Afghan', cat_pakistani: 'Pakistani', cat_indian: 'Indian', cat_arab: 'Arab & Persian', cat_halal: 'Other halal',
      allAreas: 'All areas',
      zone_arden: 'Arden & Carmichael', zone_north: 'North Sacramento', zone_downtown: 'Downtown & Midtown',
      zone_east: 'East Sacramento', zone_south: 'South Sacramento', zone_west: 'West Sacramento',
      zone_elkgrove: 'Elk Grove', zone_folsom: 'Folsom & El Dorado Hills', zone_cordova: 'Rancho Cordova',
      zone_citrus: 'Citrus Heights & Fair Oaks', zone_roseville: 'Roseville & Rocklin', zone_davis: 'Davis & Woodland',
      zone_solano: 'Fairfield & Vacaville', zone_yuba: 'Yuba City & Marysville', zone_stockton: 'Stockton, Lodi & Tracy',
      zone_modesto: 'Modesto', zone_other: 'Other places',
      st_all: 'All', st_todo: 'Not visited', st_today: 'Visited today', st_follow: 'Go back', st_done: 'Visited',
      st_new: 'New', newP: 'New', bothP: 'Market & restaurant', openQ: 'Open?',
      seenN: function (n) { return n + ' visited'; }, openAll: 'Open all', closeAll: 'Close all',
      sortArea: 'Area', sortCat: 'Type', sortNear: 'Nearest', locating: 'Finding you…',
      noLocation: 'Could not find your location. Turn Location on.',
      went: 'I went', seenP: 'Visited', notSeen: 'Not visited yet', lastVisit: 'Last visit',
      r_customer: 'Ordered', r_interested: 'Interested', r_later: 'Come back', r_no: 'Not interested', r_closed: 'Closed',
      howWent: 'How did it go?', visitNotePh: 'e.g. owner not in, come back Friday',
      visitSaved: 'Visit saved', visitUndone: 'Visit removed', undo: 'Undo',
      map: 'Map', directions: 'Directions', routeN: function (n) { return 'Route to the next ' + n + ' shops'; },
      addShop: 'New shop', shopName: 'Shop name', shopKind: 'Kind (grocery, meat, restaurant…)', city: 'City',
      shopType: 'Shop type', shopSaved: 'Shop saved', removeShop: 'Remove this shop from the list',
      confirmRemoveShop: 'Remove this shop from the list?', shopRemoved: 'Shop removed',
      noShops: 'No shops here.', allShops: 'Show all shops', searchShops: 'Search: name, street or city',
      checkOpen: 'Not sure it is still open; go and check.', customerP: 'Customer', website: 'Website',
      visitsN: function (n) { return n + (n === 1 ? ' visit' : ' visits'); }, noVisits: 'Nobody has been to this shop yet.',
      addedBy: function (n) { return 'Added by ' + n; }, miles: function (n) { return n + ' mi'; },
      agoNow: 'just now', agoMin: function (n) { return n + ' min ago'; },
      agoHour: function (n) { return n === 1 ? '1 hour ago' : n + ' hours ago'; },
      agoDays: function (n) { return n + ' days ago'; }, newOrderHere: 'Order for this shop',
      area: 'Area', shopExists: 'This shop is already in the list.', editShop: 'Edit shop', yourVisit: 'Your visit; tap to change it'
    }
  };
  var lang = load(K.lang, 'ps') === 'en' ? 'en' : 'ps';
  function t(k, a) {
    var s = L[lang][k];
    if (s == null) s = L.en[k];
    if (s == null) return k;
    return typeof s === 'function' ? s(a) : s;
  }
  function applyLang() {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ps' ? 'rtl' : 'ltr';
  }

  // ------------------------------------------------------------------ small helpers
  function load(k, d) {
    try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; }
  }
  function store(k, v) {
    try {
      if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v));
    } catch (e) { toast(t('storageFull')); }
  }
  function h(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function n2(v) {
    var x = parseFloat(String(v == null ? '' : v).replace(',', '.'));
    return isFinite(x) ? x : 0;
  }
  function clean(s, max) { return String(s == null ? '' : s).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max || 120); }
  function norm(s) { return String(s || '').trim().toLowerCase(); }
  function digits(s) { return String(s || '').replace(/\D/g, ''); }
  function initial(s) { return (String(s || '?').trim()[0] || '?').toUpperCase(); }
  function fileSafe(s) { return String(s || '').replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 60) || 'invoice'; }
  var money = INV.money, fmt = INV.num, round2 = INV.round2;
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function mdy(d) { return pad(d.getMonth() + 1) + '/' + pad(d.getDate()) + '/' + d.getFullYear(); }
  function dayNum(s) {
    var p = String(s || '').split('/');
    return p.length === 3 ? Date.UTC(+p[2], +p[0] - 1, +p[1]) / 864e5 : 0;
  }
  function todayNum() { return dayNum(mdy(new Date())); }
  function toIso(s) { var p = String(s || '').split('/'); return p.length === 3 ? p[2] + '-' + p[0] + '-' + p[1] : ''; }
  function fromIso(v) { var p = String(v || '').split('-'); return p.length === 3 ? p[1] + '/' + p[2] + '/' + p[0] : ''; }
  function dateLabel(s) {
    var d = todayNum() - dayNum(s);
    return d === 0 ? t('today') : d === 1 ? t('yesterday') : INV.longDate(s);
  }
  function when(ts) {
    if (!ts) return t('never');
    var d = new Date(ts);
    var o = { hour: 'numeric', minute: '2-digit' };
    if (mdy(d) !== mdy(new Date())) { o.month = 'short'; o.day = 'numeric'; }
    return d.toLocaleString('en-US', o);
  }
  /** A time the way the sheet keeps it: "MM/dd/yyyy HH:mm". */
  function stampNow() { var d = new Date(); return mdy(d) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  /** "12/13/2026 16:49" -> "Today 4:49 PM" / "Dec 12, 2026 4:49 PM"; anything else is shown as it is. */
  function stampLabel(s) {
    var m = /^(\d{2}\/\d{2}\/\d{4}) (\d{2}):(\d{2})$/.exec(String(s || ''));
    if (!m) return String(s || '');
    var hh = +m[2], ap = hh < 12 ? 'AM' : 'PM';
    var time = ((hh % 12) || 12) + ':' + m[3] + ' ' + ap;
    var d = todayNum() - dayNum(m[1]);
    return (d === 0 ? t('today') : d === 1 ? t('yesterday') : INV.longDate(m[1])) + ' ' + time;
  }
  function waNumber(p) { var d = digits(p); return d.length === 10 ? '1' + d : d; }
  function waLink(phone, text) {
    return 'https://wa.me/' + waNumber(phone) + '?text=' + encodeURIComponent(text);
  }
  function telLink(p) { var d = digits(p); return 'tel:' + (d.length === 10 ? '+1' + d : d); }
  function payLabel(v) {
    for (var i = 0; i < PAYS.length; i++) if (PAYS[i][0] === v) return PAYS[i][1] ? t(PAYS[i][1]) : v;
    return v;
  }
  function termsLabel(v) {
    if (!v || v === 'Due on receipt') return t('dueNow');
    var m = /^Net (\d+)$/.exec(v);
    return m ? t('netN', m[1]) : v;
  }

  var ICONS = {
    list: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
    store: '<path d="M3 9l1.6-5h14.8L21 9M4 9v11h16V9M3 9h18M9.5 20v-6h5v6"/>',
    gear: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    back: '<path d="M19 12H5M12 19l-7-7 7-7"/>',
    share: '<path d="M4 12v8h16v-8M16 6l-4-4-4 4M12 2v13"/>',
    print: '<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v8H6z"/>',
    edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    money: '<path d="M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
    x: '<path d="M18 6L6 18M6 6l12 12"/>',
    undo: '<path d="M3 7v6h6M3 13a9 9 0 1 0 3-7.7L3 8"/>',
    phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',
    chat: '<path d="M21 11.5a8.4 8.4 0 0 1-12.3 7.4L3 21l2.1-5.6A8.4 8.4 0 1 1 21 11.5z"/>',
    image: '<path d="M3 3h18v18H3zM21 15l-5-5L5 21"/><circle cx="8.5" cy="8.5" r="1.5"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
    chev: '<path d="M9 18l6-6-6-6"/>',
    sync: '<path d="M23 4v6h-6M1 20v-6h6M3.5 9a9 9 0 0 1 14.8-3.4L23 10M1 14l4.7 4.4A9 9 0 0 0 20.5 15"/>',
    sheet: '<path d="M3 3h18v18H3zM3 9h18M3 15h18M9 3v18"/>',
    truck: '<path d="M1 4h14v12H1zM15 9h4l3 3v4h-7"/><circle cx="5.5" cy="18.5" r="2"/><circle cx="18.5" cy="18.5" r="2"/>',
    repeat: '<path d="M17 1l4 4-4 4M3 11V9a4 4 0 0 1 4-4h14M7 23l-4-4 4-4M21 13v2a4 4 0 0 1-4 4H3"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>',
    pin: '<path d="M12 22s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="10" r="2.5"/>',
    check: '<path d="M20 6L9 17l-5-5"/>',
    dir: '<path d="M3 11l19-9-9 19-2-8-8-2z"/>',
    globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/>',
    locate: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7.5"/><path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3"/>'
  };
  function ic(name, cls) {
    return '<svg class="svg ' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"' +
      ' stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[name] + '</svg>';
  }

  // ------------------------------------------------------------------ state
  var LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var API = (function () {
    // A test server can be chosen with ?api=... but only on this computer, so nobody can send a link
    // that makes the phones give the PIN to another server.
    if (!LOCAL) return CAT.api || '';
    var q = new URLSearchParams(location.search).get('api');
    if (q) store(K.api, q);
    return load(K.api, '') || CAT.api || '';
  })();
  var S = {
    me: load(K.me, null), orders: load(K.orders, {}), pool: load(K.pool, []), customers: load(K.customers, []),
    since: load(K.since, ''), fullAt: load(K.full, 0), lastSync: load(K.last, 0), draft: load(K.draft, null),
    filt: load(K.filt, { who: 'all', when: 'week', q: '', st: 'all' }), printQ: load(K.printq, []),
    delQ: load(K.delq, []),     // orders deleted on this phone that the sheet does not know about yet
    visits: load(K.visits, {}), // id -> one time someone of the team went to a shop
    shops: load(K.shops, {}),   // id -> a shop the team added on a phone
    vf: load(K.vf, { cat: '', zone: '', st: 'all', sort: 'area', open: {}, v: 2 }), here: null,
    syncing: false, again: false, err: '', view: '', cur: '', mq: '', installEvt: null
  };
  S.filt.q = '';
  S.vf.q = '';
  if (S.vf.v !== 2) {      // the list was by type before; by area is easier to walk through
    if (S.vf.sort === 'cat') S.vf.sort = 'area';
    S.vf.v = 2;
  }
  if (!S.vf.open || typeof S.vf.open !== 'object') S.vf.open = {};
  if (!S.filt.st) S.filt.st = 'all';
  function persist() {
    store(K.orders, S.orders); store(K.pool, S.pool); store(K.customers, S.customers); store(K.since, S.since);
    store(K.full, S.fullAt); store(K.last, S.lastSync); store(K.printq, S.printQ); store(K.delq, S.delQ);
    store(K.visits, S.visits); store(K.shops, S.shops);
  }
  function values(m) { return Object.keys(m).map(function (k) { return m[k]; }); }
  function dirtyVisits() { return values(S.visits).filter(function (v) { return v._dirty; }); }
  function dirtyShops() { return values(S.shops).filter(function (s) { return s._dirty; }); }
  function saveDraft() { store(K.draft, S.draft); }
  function saveFilt() { store(K.filt, { who: S.filt.who, when: S.filt.when, q: '', st: S.filt.st }); }
  function allOrders() { return Object.keys(S.orders).map(function (k) { return S.orders[k]; }); }
  function dirtyOrders() { return allOrders().filter(function (o) { return o._dirty; }); }
  function pending() {
    return dirtyOrders().length + S.delQ.length + S.customers.filter(function (c) { return c._dirty; }).length +
      dirtyVisits().length + dirtyShops().length;
  }
  function deleting(num) { return S.delQ.some(function (d) { return d.number === num; }); }
  /** Takes an order off this phone (deleted here or on another phone). */
  function dropOrder(num) {
    delete S.orders[num];
    S.printQ = S.printQ.filter(function (n) { return n !== num; });
    if (S.draft && S.draft.editing === num) { S.draft = null; saveDraft(); }
  }
  function product(id) {
    for (var i = 0; i < CAT.products.length; i++) if (CAT.products[i].id === id) return CAT.products[i];
    return null;
  }

  // ------------------------------------------------------------------ server
  function post(body) {
    var ctl = window.AbortController ? new AbortController() : null;
    var timer = ctl && setTimeout(function () { ctl.abort(); }, 45000);
    return fetch(API, {
      method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      redirect: 'follow', cache: 'no-store', signal: ctl ? ctl.signal : undefined
    }).then(function (r) {
      if (!r.ok) throw new Error('http ' + r.status);
      return r.json();
    }).then(function (j) { clearTimeout(timer); return j; }, function (e) { clearTimeout(timer); throw e; });
  }
  function errKey(res) {
    var e = res && res.error;
    return e === 'pin' ? 'pin' : e === 'locked' ? 'locked' : e === 'no-pin' ? 'nopin' : 'server';
  }
  function errText(res) {
    return { pin: t('wrongPin'), locked: t('locked'), nopin: t('noPinSet'), server: t('serverErr') }[errKey(res)];
  }
  /** What the server gets for one order (the phone's own fields stay on the phone). */
  function wire(o) {
    return {
      number: o.number, date: o.date, seller: o.seller, customer: o.customer, discount: o.discount || 0,
      terms: o.terms, payment: o.payment, status: o.status, notes: o.notes, delivered: o.delivered || '',
      lines: o.lines.map(function (l) {
        return { id: l.id, item: l.item, dari: l.dari, cartons: l.cartons, lb: l.lb, price: l.price };
      })
    };
  }
  function mergePull(res, full) {
    var seen = {};
    (res.orders || []).forEach(function (so) {
      seen[so.number] = 1;
      if (deleting(so.number)) return;          // deleted here; the sheet hears it with the next sync
      var lo = S.orders[so.number];
      if (lo && lo._dirty) return;              // a change made on this phone wins until the sheet has it
      S.orders[so.number] = so;
    });
    (res.deleted || []).forEach(function (n) { if (S.orders[n]) dropOrder(n); });
    if (full && (res.orders || []).length < 500) {
      Object.keys(S.orders).forEach(function (n) {
        if (!seen[n] && !S.orders[n]._dirty) delete S.orders[n];   // removed from the sheet by hand
      });
    }
    var map = {};
    (res.customers || []).forEach(function (c) { map[norm(c.name)] = c; });
    S.customers.forEach(function (c) { if (c._dirty) map[norm(c.name)] = c; });
    S.customers = Object.keys(map).map(function (k) { return map[k]; });
    mergeMap(S.visits, res.visits, full);
    mergeMap(S.shops, res.shops, full);
    S.pool = S.pool.filter(function (n) { return !S.orders[n]; });
    S.since = res.now || S.since;
    if (full) S.fullAt = Date.now();
    S.lastSync = Date.now();
  }

  /** Visits or shops from the sheet: a change still waiting on this phone wins; removed ones leave. */
  function mergeMap(local, list, full) {
    if (!Array.isArray(list)) return;            // an older server that has no visits yet
    var seen = {};
    list.forEach(function (x) {
      if (!x || !x.id) return;
      seen[x.id] = 1;
      if (local[x.id] && local[x.id]._dirty) return;
      if (x.removed) delete local[x.id]; else local[x.id] = x;
    });
    if (full) {
      Object.keys(local).forEach(function (id) { if (!seen[id] && !local[id]._dirty) delete local[id]; });
    }
  }
  function wireVisit(v) {
    return { id: v.id, shop: v.shop, name: v.name, cat: v.cat, address: v.address, by: v.by, at: v.at,
             result: v.result || '', note: v.note || '' };
  }
  function wireShop(s) {
    return { id: s.id, name: s.name, cat: s.cat, sub: s.sub || '', address: s.address || '', city: s.city || '',
             phone: s.phone || '', note: s.note || '', removed: !!s.removed };
  }
  /** The sheet answered one visit or shop: done when nothing changed on the phone since it was sent. */
  function acked(local, x, rev, r) {
    var cur = local[x.id];
    if (!cur || !r) return;
    if (r.ok || r.error === 'invalid') {        // "invalid" can never go through: stop sending it
      if (cur._rev !== rev) return;
      delete cur._dirty;
      if (cur.removed) delete local[x.id];
    }
  }

  function sync(opts) {
    opts = opts || {};
    if (!S.me || !API) return Promise.resolve();
    if (S.syncing) { S.again = true; return S.running; }
    if (!navigator.onLine) { paintSync(); return Promise.resolve(); }
    S.syncing = true;
    paintSync();
    var full = opts.full || !S.since || Date.now() - S.fullAt > 6 * 3600e3;
    var sentOrders = dirtyOrders().slice(0, 40);
    var sentDel = S.delQ.slice(0, 10);
    var sentCust = S.customers.filter(function (c) { return c._dirty; }).slice(0, 10);
    var sentVis = dirtyVisits().slice(0, 20);
    var sentShops = dirtyShops().slice(0, 10);
    var revs = sentOrders.map(function (o) { return o._rev; });
    var vrevs = sentVis.map(function (v) { return v._rev; });
    var srevs = sentShops.map(function (s) { return s._rev; });
    var ops = sentOrders.map(function (o) { return { type: 'save', order: wire(o) }; }).concat(
      sentDel.map(function (d) { return { type: 'delete', number: d.number, order: d.order }; }),
      sentCust.map(function (c) { return { type: 'customer', customer: { name: c.name, phone: c.phone, address: c.address } }; }),
      sentVis.map(function (v) { return v.removed ? { type: 'unvisit', id: v.id } : { type: 'visit', visit: wireVisit(v) }; }),
      sentShops.map(function (s) { return { type: 'shop', shop: wireShop(s) }; }));
    var endCust = sentOrders.length + sentDel.length + sentCust.length, endVis = endCust + sentVis.length;
    var want = Math.max(0, POOL_TARGET - S.pool.length);
    S.running = post({ pin: S.me.pin, action: 'sync', seller: S.me.name, since: full ? '' : S.since, want: want, ops: ops })
      .then(function (res) {
        if (!res || !res.ok) { S.err = errKey(res); return; }
        S.err = '';
        var gone = [];
        (res.results || []).forEach(function (r, i) {
          var j = i - sentOrders.length, k = j - sentDel.length;
          if (i < sentOrders.length) {
            var o = S.orders[sentOrders[i].number];
            if (!o) return;
            if (r.ok) { if (o._rev === revs[i]) delete o._dirty; delete o._error; }
            else if (r.error === 'deleted') { gone.push(o.number); dropOrder(o.number); }   // deleted on another phone
            else o._error = r.message || r.error || 'error';
          } else if (j < sentDel.length) {
            // the sheet's answer is final either way (done, or a number it can never take)
            S.delQ = S.delQ.filter(function (d) { return d.number !== sentDel[j].number; });
          } else if (i < endCust) {
            var c = sentCust[k];
            if (c && r.ok) delete c._dirty;
          } else if (i < endVis) {
            acked(S.visits, sentVis[i - endCust], vrevs[i - endCust], r);
          } else if (sentShops[i - endVis]) {
            acked(S.shops, sentShops[i - endVis], srevs[i - endVis], r);
          }
        });
        if (gone.length) toast(t('goneElsewhere', gone.join(', ')));
        (res.numbers || []).forEach(function (n) {
          if (S.pool.indexOf(n) < 0 && !S.orders[n]) S.pool.push(n);
        });
        mergePull(res, full);
        persist();
        if (S.printQ.length) return flushPrinted();
      })
      .catch(function () { S.err = 'net'; })
      .then(function () {
        S.syncing = false;
        refresh();
        var moved = function (list, local) {     // an older server leaves visits waiting: no loop then
          return list.some(function (x) { return !local[x.id] || !local[x.id]._dirty; });
        };
        var more = S.err === '' && (sentOrders.length === 40 || sentDel.length === 10 ||
          (sentVis.length === 20 && moved(sentVis, S.visits)) || (sentShops.length === 10 && moved(sentShops, S.shops)));
        if (S.again || more) { S.again = false; return sync(); }
      });
    return S.running;
  }
  function flushPrinted() {
    var q = S.printQ.slice();
    return post({ pin: S.me.pin, action: 'printed', numbers: q }).then(function (r) {
      if (!r || !r.ok) return;
      var marked = r.marked || [];
      S.printQ = S.printQ.filter(function (n) { return marked.indexOf(n) < 0 && S.orders[n] && S.orders[n]._dirty; });
      store(K.printq, S.printQ);
    });
  }

  // ------------------------------------------------------------------ navigation
  function depth() { return (history.state && history.state.d) || 0; }
  function go(path, replace) {
    var url = '#/' + path;
    if (replace) history.replaceState({ d: depth() }, '', url);
    else history.pushState({ d: depth() + 1 }, '', url);
    route();
    window.scrollTo(0, 0);
  }
  function back(fallback) {
    if (depth() > 0) history.back(); else go(fallback || '', true);
  }
  function route() {
    if (reloadIfNew()) return;
    var parts = location.hash.replace(/^#\/?/, '').split('/').map(function (p) {
      try { return decodeURIComponent(p); } catch (e) { return p; }
    });
    closeSheets();
    if (!S.me || parts[0] === 'setup') return viewSetup();
    switch (parts[0]) {
      case '': return viewHome();
      case 'new': return viewWizard(Math.min(3, Math.max(1, Number(parts[1]) || 1)));
      case 'o': return viewOrder(parts[1]);
      case 'markets': return viewMarkets();
      case 'm': return viewMarket(parts[1]);
      case 'visits': return viewVisits();
      case 's': return viewShop(parts[1]);
      case 'settings': return viewSettings();
      default: return go('', true);
    }
  }
  /** After a sync: draw the page again, but never under the fingers of someone typing. */
  function refresh() {
    paintSync();
    var a = document.activeElement;
    var typing = a && $app.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName);
    if (S.view === 'wizard' || S.view === 'setup' || document.querySelector('.veil')) return;
    if (typing) {
      if (S.view === 'home') paintHome();
      else if (S.view === 'visits' && a.id === 'vq') paintVisits();     // the search box itself is never redrawn
      return;
    }
    var y = window.scrollY;
    route();
    window.scrollTo(0, y);
  }
  function render(html) { $app.innerHTML = html; }

  // ------------------------------------------------------------------ new versions
  // A page left open (a Safari tab, the app on the home screen) keeps the code it started with, so a
  // new version never showed until someone reloaded by hand. Now the app asks for one each time it comes
  // back to the front, and when the new files are in it starts again with them - never on the order
  // screens, during setup, with a sheet open, while someone types or while a sync is on its way.
  var UPD = { sw: null, reg: null, asked: 0 };
  function newVersion() {
    var c = 'serviceWorker' in navigator ? navigator.serviceWorker.controller : null;
    return !!(UPD.sw && c && c !== UPD.sw);
  }
  function askUpdate() {
    if (!UPD.reg || Date.now() - UPD.asked < 60000) return;
    UPD.asked = Date.now();
    UPD.reg.update().catch(function () {});
  }
  function reloadIfNew() {
    if (!newVersion() || document.hidden || S.syncing || !S.me) return false;
    var at = location.hash.replace(/^#\/?/, '').split('/')[0];       // where the app is going right now
    var a = document.activeElement;
    if (at === 'new' || at === 'setup' || document.querySelector('.veil') ||
        (a && $app.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) return false;
    UPD.sw = null;                                                     // once
    location.reload();
    return true;
  }

  // ------------------------------------------------------------------ shared pieces
  function syncBadge() {
    var n = pending(), cls = '', txt = t('synced');
    if (S.syncing) { cls = 'busy wait'; txt = t('syncing'); }
    else if (S.err === 'pin' || S.err === 'locked' || S.err === 'nopin') { cls = 'err'; txt = t('syncErr'); }
    else if (!navigator.onLine || S.err === 'net' || S.err === 'server') { cls = 'off'; txt = n ? t('waitingN', n) : t('offline'); }
    else if (n) { cls = 'wait'; txt = t('waitingN', n); }
    return '<button class="sync ' + cls + '" id="syncb" data-act="syncnow"><i></i><span>' + h(txt) + '</span></button>';
  }
  function paintSync() { var b = document.getElementById('syncb'); if (b) b.outerHTML = syncBadge(); }
  function topbar(title, sub, backTo) {
    return '<header class="top">' +
      (backTo != null ? '<button class="icon-btn" data-act="back" data-to="' + h(backTo) + '" aria-label="' + h(t('back')) + '">' + ic('back', 'flip') + '</button>'
                      : '<img class="mark" src="../brand/icon-192.png" alt="">') +
      '<h1>' + h(title) + (sub ? '<small>' + h(sub) + '</small>' : '') + '</h1>' + syncBadge() + '</header>';
  }
  function nav(on) {
    return '<nav class="nav"><div class="in-nav">' + [['', 'list', 'orders'], ['visits', 'pin', 'visits'], ['markets', 'store', 'markets'],
      ['settings', 'gear', 'settings']]
      .map(function (i) {
        return '<a href="#/' + i[0] + '" data-tab="' + i[0] + '" class="' + (on === i[0] ? 'on' : '') + '">' + ic(i[1]) + h(t(i[2])) + '</a>';
      }).join('') + '</div></nav>';
  }
  function banner(kind, text, buttons) {
    return '<div class="banner ' + kind + '"><span>' + h(text) + '</span>' + (buttons || '') + '</div>';
  }
  function langSeg() {
    return '<div class="seg">' + [['ps', 'پښتو'], ['en', 'English']].map(function (l) {
      return '<button data-act="lang" data-v="' + l[0] + '" class="' + (lang === l[0] ? 'on' : '') + '">' + l[1] + '</button>';
    }).join('') + '</div>';
  }
  function sumUp(list) {
    var s = { n: 0, cartons: 0, lb: 0, total: 0, unpaid: 0, open: 0 };
    list.forEach(function (o) {
      if (o.status === 'Void') return;
      var x = INV.totals(o);
      s.n++; s.cartons += x.cartons; s.lb += x.lb; s.total += x.total;
      if (!o.payment) s.unpaid += x.total;
      if (!o.delivered) s.open++;
    });
    s.cartons = round2(s.cartons); s.lb = round2(s.lb); s.total = round2(s.total); s.unpaid = round2(s.unpaid);
    return s;
  }
  function sortOrders(list) {
    return list.sort(function (a, b) {
      return dayNum(b.date) - dayNum(a.date) || (b.number > a.number ? 1 : b.number < a.number ? -1 : 0);
    });
  }
  function orderCard(o) {
    var x = INV.totals(o), pills = [];
    if (o._error) pills.push(['red', t('errP')]);
    else if (o._dirty) pills.push(['wait', t('unsent')]);
    if (o.status === 'Void') pills.push(['grey', t('voidP')]);
    else if (o.payment) pills.push(['ok', payLabel(o.payment)]);
    else pills.push(['red', t('unpaidP')]);
    if (o.delivered && o.status !== 'Void') pills.push(['blue', t('deliveredP')]);
    if (o.printed && o.status !== 'Void') pills.push(['gold', t('printedP')]);
    return '<a class="oc' + (o.status === 'Void' ? ' void' : '') + (o._dirty ? ' unsent' : '') + '" href="#/o/' + encodeURIComponent(o.number) + '">' +
      '<div class="l1"><span class="who">' + h(o.customer && o.customer.name) + '</span><span class="amt num">' + money(x.total) + '</span></div>' +
      '<div class="l2"><span class="num inv">' + h(o.number) + '</span><span>' + h(dateLabel(o.date)) + '</span><span>' + h(t('cartonsN', fmt(x.cartons))) +
      '</span><span>' + h(o.seller) + '</span></div>' +
      '<div class="pills">' + pills.map(function (p) { return '<span class="pill ' + p[0] + '">' + h(p[1]) + '</span>'; }).join('') + '</div></a>';
  }
  function draftHasContent(d) {
    if (!d) return false;
    if (d.editing || d.customer.name) return true;
    return Object.keys(d.qty).some(function (k) { return n2(d.qty[k]) > 0; });
  }

  // sheets (small dialogs that slide up)
  function sheet(html, onAct, noFocus) {
    var v = document.createElement('div');
    v.className = 'veil';
    v.innerHTML = '<div class="sheet" role="dialog" aria-modal="true">' + html + '</div>';
    document.body.appendChild(v);
    document.body.classList.add('sheet-open');
    function close() {
      if (v.parentNode) v.parentNode.removeChild(v);
      if (!document.querySelector('.veil')) document.body.classList.remove('sheet-open');
    }
    v.addEventListener('click', function (e) {
      if (e.target === v) return close();
      var b = e.target.closest('[data-s]');
      if (b) onAct(b.getAttribute('data-s'), b, v, close);
    });
    var first = v.querySelector('input:not([readonly]),textarea');
    if (first && !noFocus) setTimeout(function () { first.focus(); }, 60);
    return v;
  }
  function closeSheets() {
    Array.prototype.forEach.call(document.querySelectorAll('.veil'), function (v) { v.parentNode.removeChild(v); });
    document.body.classList.remove('sheet-open');
  }
  function ask(text, yes, danger) {
    return new Promise(function (resolve) {
      sheet('<p>' + h(text) + '</p><div class="row"><button class="btn" data-s="no">' + h(t('no')) + '</button>' +
        '<button class="btn ' + (danger ? 'danger' : 'primary') + '" data-s="yes">' + h(yes || t('yes')) + '</button></div>',
        function (k, b, v, close) { close(); resolve(k === 'yes'); });
    });
  }
  function bidiJoin(a) {
    return a.filter(Boolean).map(function (x) { return '<bdi>' + h(x) + '</bdi>'; }).join(' · ');
  }
  var toastTimer;
  function toast(s) {
    var el = document.getElementById('toast');
    el.textContent = s;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2800);
  }

  // ------------------------------------------------------------------ setup (first time, or a new PIN)
  function viewSetup() {
    S.view = 'setup';
    var again = !!S.me;
    render('<div class="setup">' +
      '<img class="logo" src="../brand/logo-horizontal.svg" alt="Taj Global Goods">' +
      '<h2>' + h(again ? t('enterPin') : t('welcome')) + '</h2>' +
      '<p class="lead">' + h(again ? t('pinChanged') : t('setupLead')) + '</p>' +
      '<div class="card">' +
      '<label class="f"><span>' + h(t('yourName')) + '</span><input class="in" id="su-name" autocomplete="name" maxlength="40" placeholder="' +
        h(t('namePh')) + '" value="' + h(S.me ? S.me.name : load(K.lastName, '')) + '"></label>' +
      '<label class="f"><span>' + h(t('pin')) + '</span><input class="in ltr" id="su-pin" type="password" inputmode="numeric" pattern="[0-9]*" autocomplete="off" maxlength="12"></label>' +
      '<p class="small muted" style="margin:-4px 2px 12px">' + h(t('pinHelp')) + '</p>' +
      '<div class="err" id="su-err"></div>' +
      '<button class="btn primary block big" data-act="start">' + h(t('start')) + '</button>' +
      (again ? '<button class="btn block" style="margin-top:10px" data-act="home">' + h(t('cancel')) + '</button>' : '') +
      '</div><div class="lang-switch">' + langSeg() + '</div></div>');
  }

  // ------------------------------------------------------------------ home: the order book
  function filtered() {
    var f = S.filt, tn = todayNum(), q = norm(f.q);
    return sortOrders(allOrders().filter(function (o) {
      if (f.who === 'mine' && norm(o.seller) !== norm(S.me.name)) return false;
      if (f.st === 'unpaid' && (o.payment || o.status === 'Void')) return false;
      if (f.st === 'open' && (o.delivered || o.status === 'Void')) return false;
      if (q) return norm(o.customer && o.customer.name).indexOf(q) >= 0 || norm(o.number).indexOf(q) >= 0;
      var d = tn - dayNum(o.date);
      if (f.when === 'today' && d !== 0) return false;
      if (f.when === 'week' && d > 6) return false;
      return true;
    }));
  }
  function homeBanners() {
    var b = '';
    if (S.err === 'pin') b += banner('bad', t('pinChanged'), '<button class="btn" data-act="repin">' + h(t('enterPin')) + '</button>');
    else if (S.err === 'locked') b += banner('bad', t('locked'));
    else if (S.err === 'nopin') b += banner('bad', t('noPinSet'));
    var bad = allOrders().filter(function (o) { return o._error; }).length;
    if (bad) b += banner('bad', t('errOrders', bad));
    if (S.pool.length < POOL_LOW && (!navigator.onLine || S.err)) {
      b += banner(S.pool.length ? 'warn' : 'bad', S.pool.length ? t('fewNumbers', S.pool.length) : t('noNumbers'));
    }
    if (draftHasContent(S.draft)) {
      b += banner('info', S.draft.editing ? t('draftEdit', S.draft.editing) : t('draftNew'),
        '<button class="btn" data-act="discard">' + h(t('discard')) + '</button><button class="btn primary" data-act="resume">' + h(t('resume')) + '</button>');
    }
    return b;
  }
  function todayCard(list) {
    var f = S.filt, s = sumUp(list);
    var lbl = f.q ? t('sumFound') : f.when === 'today' ? t('sumToday') : f.when === 'week' ? t('sumWeek') : t('sumAll');
    if (f.who === 'mine') lbl += ' · ' + t('mine');
    if (f.st === 'unpaid') lbl += ' · ' + t('unpaid');
    if (f.st === 'open') lbl += ' · ' + t('toDeliver');
    return '<div class="lbl">' + h(lbl) + '</div><div class="big num">' + money(s.total) + '</div><div class="stats">' +
      '<span>' + h(t('ordersN', s.n)) + '</span><span>' + h(t('cartonsN', fmt(s.cartons))) + '</span><span>' + h(t('lbN', fmt(s.lb))) + '</span>' +
      (s.unpaid ? '<span>' + h(t('unpaid')) + ': <b class="num">' + money(s.unpaid) + '</b></span>' : '') +
      (s.open && f.st !== 'open' ? '<span>' + h(t('toDeliver')) + ': <b class="num">' + s.open + '</b></span>' : '') + '</div>';
  }
  function orderList(list) {
    if (!list.length) {
      var narrowed = S.filt.when !== 'all' || S.filt.q || S.filt.st !== 'all';
      return '<div class="empty">' + ic('list', 'big-ic') + '<p>' + h(t('noOrders')) + '</p>' +
        (narrowed ? '<button class="btn" data-act="showall">' + h(t('allOrders')) + '</button>' : '') + '</div>';
    }
    return list.slice(0, 300).map(orderCard).join('');
  }
  function viewHome() {
    S.view = 'home';
    var f = S.filt, list = filtered();
    var seg = function (key, opts) {
      return '<div class="seg">' + opts.map(function (o) {
        return '<button data-act="filt" data-k="' + key + '" data-v="' + o[0] + '" class="' + (f[key] === o[0] ? 'on' : '') + '">' + h(o[1]) + '</button>';
      }).join('') + '</div>';
    };
    render(topbar('Taj Orders', S.me.name) + '<main>' + homeBanners() +
      '<div class="today" id="today">' + todayCard(list) + '</div>' +
      '<button class="btn gold big block new-btn" data-act="new">' + ic('plus') + h(t('newOrder')) + '</button>' +
      '<div class="filters">' + seg('when', [['today', t('today')], ['week', t('week')], ['all', t('all')]]) +
      seg('who', [['all', t('everyone')], ['mine', t('mine')]]) +
      seg('st', [['all', t('anyStatus')], ['unpaid', t('unpaid')], ['open', t('toDeliver')]]) +
      '<div class="search">' + ic('search') + '<input class="in" type="search" id="q" data-in="q" autocomplete="off" placeholder="' + h(t('search')) +
      '" value="' + h(f.q) + '"></div></div>' +
      '<div class="olist" id="olist">' + orderList(list) + '</div></main>' + nav(''));
  }
  function paintHome() {
    var list = filtered();
    var a = document.getElementById('today'), b = document.getElementById('olist');
    if (a) a.innerHTML = todayCard(list);
    if (b) b.innerHTML = orderList(list);
  }

  // ------------------------------------------------------------------ new order / edit: 3 steps
  function newDraft(customer) {
    return { editing: '', from: '', step: 1, customer: customer || { name: '', phone: '', address: '' }, qty: {}, price: {}, lb: {},
             extra: [], open: {}, discount: '', payment: '', terms: 'Due on receipt', notes: '', date: mdy(new Date()) };
  }
  function draftFromOrder(o) {
    var c = o.customer || {};
    var d = newDraft({ name: c.name || '', phone: c.phone || '', address: c.address || '' });
    d.editing = o.number;
    (o.lines || []).forEach(function (l) {
      var p = product(l.id) || CAT.products.filter(function (q) { return q.en === l.item; })[0];
      if (!p) {
        p = { id: l.id || ('x-' + norm(l.item).replace(/[^a-z0-9]+/g, '-')), en: l.item, fa: l.dari, ps: l.item, price: l.price, lb: l.lb, img: '' };
        d.extra.push(p);
      }
      d.qty[p.id] = l.cartons;
      if (l.price !== p.price) d.price[p.id] = l.price;
      if (l.lb !== p.lb) d.lb[p.id] = l.lb;
    });
    d.discount = o.discount ? String(o.discount) : '';
    d.payment = o.payment || '';
    d.terms = o.terms || 'Due on receipt';
    d.notes = o.notes || '';
    d.date = o.date || mdy(new Date());
    return d;
  }
  function products(d) { return CAT.products.concat(d.extra || []); }
  function priceOf(d, p) { var v = d.price[p.id]; return v != null && v !== '' && isFinite(+v) ? +v : p.price; }
  function lbOf(d, p) { var v = d.lb[p.id]; return v != null && v !== '' && isFinite(+v) ? +v : p.lb; }
  function draftLines(d) {
    return products(d).filter(function (p) { return n2(d.qty[p.id]) > 0; }).map(function (p) {
      var c = n2(d.qty[p.id]), w = lbOf(d, p), pr = priceOf(d, p), q = round2(c * w);
      return { id: p.id, item: p.en, dari: p.fa || '', cartons: c, lb: w, price: pr, qty: q, amount: round2(q * pr) };
    });
  }
  function pName(p) { return lang === 'ps' ? (p.ps || p.en) : p.en; }
  function lineName(l) { var p = product(l.id); return p ? pName(p) : l.item; }

  function viewWizard(step) {
    var d = S.draft;
    if (!d) { d = S.draft = newDraft(); }
    if (step > 1 && !d.customer.name) return go('new/1', true);
    if (step > 2 && !draftLines(d).length) return go('new/2', true);
    S.view = 'wizard';
    d.step = step;
    saveDraft();
    var title = d.editing ? t('editOrder', d.editing) : t('newOrder');
    var body = step === 1 ? wizMarket(d) : step === 2 ? wizProducts(d) : wizReview(d);
    render(topbar(title, d.customer.name, step === 1 ? '' : 'new/' + (step - 1)) +
      '<main class="has-bar"><div class="steps">' + [1, 2, 3].map(function (i) {
        return '<div class="' + (i === step ? 'on' : i < step ? 'done' : '') + '">' + h(t('step' + i)) + '</div>';
      }).join('') + '</div>' + body + '</main>' + wizBar(d, step));
  }
  function whoBox(d) {
    var c = d.customer;
    return '<div class="card who-box" style="margin-bottom:12px"><span class="av-s">' + h(initial(c.name)) + '</span><div class="t"><b>' + h(c.name) + '</b>' +
      (c.phone || c.address ? '<div class="small muted">' + bidiJoin([c.phone, c.address]) + '</div>' : '') +
      '</div><button class="link-btn" data-act="goto" data-to="new/1">' + h(t('change')) + '</button></div>';
  }
  function wizBar(d, step) {
    return '<div class="bar"><div class="in-bar"><div class="tot" id="wtot">' + barText(d, step) + '</div>' +
      (step < 3 ? '<button class="btn gold" id="wnext" data-act="wnext"' + (step === 1 && !d.customer.name ? ' disabled' : '') + '>' + h(t('next')) + '</button>'
                : '<button class="btn gold" data-act="wsave">' + h(d.editing ? t('saveChanges') : t('saveOrder')) + '</button>') +
      '</div></div>';
  }
  function barText(d, step) {
    if (step === 1) return d.customer.name ? '<b>' + h(d.customer.name) + '</b>' : '<span>' + h(t('findMarket')) + '</span>';
    var x = INV.totals({ lines: draftLines(d), discount: step === 3 ? n2(d.discount) : 0 });
    return '<b class="num">' + money(step === 3 ? x.total : x.subtotal) + '</b><span>' +
      h(t('cartonsN', fmt(x.cartons)) + ' · ' + t('lbN', fmt(x.lb))) + '</span>';
  }
  function paintBar() {
    var el = document.getElementById('wtot');
    if (el && S.draft) el.innerHTML = barText(S.draft, S.draft.step);
  }

  // step 1: the market
  function marketIndex() {
    var m = {};
    function entry(name, phone, address) {
      var k = norm(name);
      if (!m[k]) m[k] = { name: name, phone: phone || '', address: address || '', orders: [], last: -1 };
      return m[k];
    }
    S.customers.forEach(function (c) { entry(c.name, c.phone, c.address); });
    allOrders().forEach(function (o) {
      var c = o.customer || {};
      if (!norm(c.name)) return;
      var e = entry(c.name, c.phone, c.address);
      e.orders.push(o);
      e.last = Math.max(e.last, dayNum(o.date));
      if (!e.phone && c.phone) e.phone = c.phone;
      if (!e.address && c.address) e.address = c.address;
    });
    return Object.keys(m).map(function (k) { var e = m[k]; e.sum = sumUp(e.orders); return e; })
      .sort(function (a, b) { return b.last - a.last || a.name.localeCompare(b.name); });
  }
  function findMarket(name) {
    var k = norm(name);
    return marketIndex().filter(function (m) { return norm(m.name) === k; })[0] || null;
  }
  function wizMarket(d) {
    return '<div class="search">' + ic('search') + '<input class="in" type="search" id="msearch" data-in="mq" autocomplete="off" placeholder="' +
      h(t('findMarket')) + '" value="' + h(S.mq) + '"></div><div class="mlist" id="mlist">' + marketRows(d, S.mq) + '</div>';
  }
  function marketRows(d, q) {
    var list = marketIndex(), k = norm(q), dq = digits(q);
    var hits = k ? list.filter(function (m) {
      return norm(m.name).indexOf(k) >= 0 || (dq.length >= 3 && digits(m.phone).indexOf(dq) >= 0);
    }) : list;
    var exact = k && list.some(function (m) { return norm(m.name) === k; });
    var add = '<button class="mi add" data-act="addm" data-name="' + h(exact ? '' : clean(q, 80)) + '"><span class="av">+</span><span class="t"><b>' +
      h(k && !exact ? t('addNamed', clean(q, 80)) : t('addMarket')) + '</b></span></button>';
    return add + hits.map(function (m) {
      return '<button class="mi' + (norm(d.customer.name) === norm(m.name) ? ' on' : '') + '" data-act="pickm" data-name="' + h(m.name) + '">' +
        '<span class="av">' + h(initial(m.name)) + '</span><span class="t"><b>' + h(m.name) + '</b><span>' +
        (bidiJoin([m.phone, m.address]) || h(m.orders.length ? t('ordersN', m.orders.length) : '')) + '</span></span>' +
        ic('chev', 'flip chev') + '</button>';
    }).join('');
  }

  // step 2: products
  function wizProducts(d) {
    return whoBox(d) + '<div class="plist">' + products(d).map(function (p) { return productCard(d, p); }).join('') + '</div>' +
      '<div class="err" id="werr"></div>';
  }
  function productCard(d, p) {
    var q = d.qty[p.id] == null ? '' : d.qty[p.id];
    var open = d.open && d.open[p.id];
    var other = lang === 'ps' ? p.en : (p.ps || '');
    return '<div class="pc' + (n2(q) > 0 ? ' on' : '') + '" id="pc-' + h(p.id) + '">' +
      '<div class="ph"' + (p.img ? ' style="background-image:url(\'' + h(p.img) + '\')"' : '') + '>' + (p.img ? '' : h(initial(p.en))) + '</div>' +
      '<div class="nm"><b>' + h(pName(p)) + '</b>' + (other ? '<span>' + h(other) + '</span>' : '') + (p.fa ? '<span lang="fa">' + h(p.fa) + '</span>' : '') + '</div>' +
      '<div class="meta" id="meta-' + h(p.id) + '">' + metaHtml(d, p) + '</div>' +
      '<div class="ctl"><div class="step"><button data-act="dec" data-id="' + h(p.id) + '" aria-label="−">−</button>' +
      '<input type="number" inputmode="decimal" min="0" step="1" placeholder="0" data-in="qty" data-id="' + h(p.id) + '" value="' + h(q) + '" aria-label="' + h(pName(p)) + '">' +
      '<button data-act="inc" data-id="' + h(p.id) + '" aria-label="+">+</button></div>' +
      '<div class="sub" id="sub-' + h(p.id) + '">' + subHtml(d, p) + '</div></div>' +
      (open ? '<div class="more"><label>' + h(t('pricePerLb')) + '<input class="in ltr" type="number" inputmode="decimal" step="0.01" min="0" data-in="price" data-id="' +
        h(p.id) + '" value="' + h(priceOf(d, p)) + '"></label><label>' + h(t('lbPerCarton')) +
        '<input class="in ltr" type="number" inputmode="decimal" step="0.1" min="0" data-in="lb" data-id="' + h(p.id) + '" value="' + h(lbOf(d, p)) + '"></label></div>' : '') +
      '</div>';
  }
  function metaHtml(d, p) {
    var pr = priceOf(d, p), w = lbOf(d, p);
    return '<span>' + t('priceTxt', '<b class="num">' + money(pr) + '</b>') + '</span><span>·</span><span>' +
      t('cartonTxt', '<span class="num">' + fmt(w) + '</span>') + '</span>' +
      (pr !== p.price || w !== p.lb ? '<span class="chg">' + h(t('changed')) + '</span>' : '') +
      '<button class="edit" data-act="more" data-id="' + h(p.id) + '">' + h(t('change')) + '</button>';
  }
  function subHtml(d, p) {
    var c = n2(d.qty[p.id]);
    if (!(c > 0)) return '';
    var q = round2(c * lbOf(d, p));
    return '<b class="num">' + money(round2(q * priceOf(d, p))) + '</b><br><span class="num">' + fmt(q) + '</span> ' + h(t('lbWord'));
  }
  function paintProduct(id, keepInput) {
    var d = S.draft, p = products(d).filter(function (x) { return x.id === id; })[0];
    if (!p) return;
    var card = document.getElementById('pc-' + id);
    if (!card) return;
    card.classList.toggle('on', n2(d.qty[id]) > 0);
    document.getElementById('sub-' + id).innerHTML = subHtml(d, p);
    document.getElementById('meta-' + id).innerHTML = metaHtml(d, p);
    if (!keepInput) {
      var inp = card.querySelector('input[data-in="qty"]');
      if (inp) inp.value = d.qty[id] == null ? '' : d.qty[id];
    }
    paintBar();
  }

  // step 3: review and save
  function chips(group, list, cur) {
    return list.map(function (c) {
      var label = group === 'pay' ? (c[1] ? t(c[1]) : c[0]) : (typeof c[1] === 'number' ? t('netN', c[1]) : t(c[1]));
      return '<button class="chip' + (cur === c[0] ? ' on' : '') + '" data-act="chip" data-g="' + group + '" data-v="' + h(c[0]) + '">' + h(label) + '</button>';
    }).join('');
  }
  function wizReview(d) {
    var lines = draftLines(d);
    var rows = lines.map(function (l) {
      return '<tr><td><b>' + h(t('cartonsN', fmt(l.cartons))) + ' · ' + h(lineName(l)) + '</b><span class="d"><span class="num">' + fmt(l.qty) +
        ' lb × ' + money(l.price) + '</span></span></td><td class="num">' + money(l.amount) + '</td></tr>';
    }).join('');
    return whoBox(d) + '<div class="card"><table class="rv">' + rows +
      '<tr><td>' + h(t('subtotal')) + '</td><td class="num" id="subv"></td></tr>' +
      '<tr><td colspan="2"><label class="f" style="margin:4px 0 0"><span>' + h(t('discount')) + '</span>' +
      '<input class="in ltr" type="number" inputmode="decimal" step="0.01" min="0" placeholder="0.00" data-in="discount" value="' + h(d.discount) + '"></label></td></tr>' +
      '<tr class="t"><td>' + h(t('total')) + '</td><td class="num" id="totv"></td></tr></table><div class="err" id="discerr"></div></div>' +
      '<h2>' + h(t('payment')) + '</h2><div class="chips">' + chips('pay', PAYS, d.payment) + '</div>' +
      '<h2>' + h(t('terms')) + '</h2><div class="chips">' + chips('terms', TERMS, d.terms) + '</div>' +
      '<h2>' + h(t('date')) + '</h2><input class="in ltr" type="date" data-in="date" value="' + h(toIso(d.date)) + '">' +
      '<h2>' + h(t('notes')) + '</h2><textarea class="in" data-in="notes" maxlength="500" placeholder="' + h(t('notesPh')) + '">' + h(d.notes) + '</textarea>' +
      '<div class="err" id="werr"></div>';
  }
  function paintReview() {
    var d = S.draft, x = INV.totals({ lines: draftLines(d), discount: n2(d.discount) });
    var a = document.getElementById('subv'), b = document.getElementById('totv'), e = document.getElementById('discerr');
    if (a) a.textContent = money(x.subtotal);
    if (b) b.textContent = money(x.total);
    if (e) e.textContent = x.discount > x.subtotal ? t('badDiscount') : '';
    paintBar();
  }
  function orderSig(o) {
    return JSON.stringify([o.date, o.customer, o.lines, Number(o.discount) || 0, o.terms, o.status]);
  }
  function saveFromDraft() {
    var d = S.draft, lines = draftLines(d), errEl = document.getElementById('werr');
    function fail(m) { if (errEl) errEl.textContent = m; toast(m); }
    if (!d.customer.name) return fail(t('needName'));
    if (!lines.length) return fail(t('needItems'));
    if (lines.length > MAX_LINES) return fail(t('tooMany'));
    if (lines.some(function (l) { return !(l.lb > 0) || !(l.price >= 0) || l.cartons > 10000 || l.lb > 1000 || l.price > 10000; })) return fail(t('badNum'));
    if (!/^\d{2}\/\d{2}\/\d{4}$/.test(d.date)) d.date = mdy(new Date());
    var disc = round2(Math.max(0, n2(d.discount)));
    var x = INV.totals({ lines: lines, discount: disc });
    if (disc > x.subtotal) return fail(t('badDiscount'));
    var now = new Date().toISOString(), o;
    if (d.editing && S.orders[d.editing]) {
      o = JSON.parse(JSON.stringify(S.orders[d.editing]));
    } else {
      if (!S.pool.length) {
        if (navigator.onLine && !S.syncing) {
          toast(t('syncing'));
          return sync().then(function () { if (S.pool.length) saveFromDraft(); else fail(t('noNumbers')); });
        }
        return fail(t('noNumbers'));
      }
      o = { number: S.pool.shift(), seller: S.me.name, status: '', printed: '', savedAt: now };
    }
    var before = orderSig(o);
    o.date = d.date;
    o.customer = { name: clean(d.customer.name, 80), phone: clean(d.customer.phone, 30), address: clean(d.customer.address, 120) };
    o.lines = lines;
    o.discount = disc;
    o.payment = d.payment;
    o.terms = d.terms || 'Due on receipt';
    o.notes = clean(d.notes, 500);
    o.cartons = x.cartons; o.lb = x.lb; o.subtotal = x.subtotal; o.total = x.total;
    if (d.editing && before !== orderSig(o)) o.printed = '';     // the paper copy is out of date
    o.updatedAt = now;
    o._dirty = true;
    o._rev = (o._rev || 0) + 1;
    delete o._error;
    S.orders[o.number] = o;
    if (!S.customers.some(function (c) { return norm(c.name) === norm(o.customer.name); })) {
      S.customers.push({ name: o.customer.name, phone: o.customer.phone, address: o.customer.address });
    }
    var fromOrder = d.editing && d.from === 'order';
    S.draft = null;
    saveDraft();
    persist();
    toast(navigator.onLine ? t('saved') : t('savedOff'));
    if (fromOrder && depth() > 0) history.back(); else go('o/' + encodeURIComponent(o.number), true);
    sync();
  }

  // ------------------------------------------------------------------ one order: the invoice and what to do with it
  var shareCache = {};
  function shareKey(o) {
    return JSON.stringify([o.number, o.date, o.customer, o.lines, o.discount, o.terms, o.payment, o.status]);
  }
  function prepare(o) {
    var k = shareKey(o), c = shareCache[o.number];
    if (c && c.key === k) return c.ready;
    if (c && c.url) URL.revokeObjectURL(c.url);
    c = shareCache[o.number] = { key: k };
    c.ready = INV.ready().catch(function () {}).then(function () {
      return Promise.all([INV.pdf(o), INV.png(o)]);
    }).then(function (r) {
      var base = o.number + ' - ' + fileSafe(o.customer && o.customer.name);
      c.pdf = new File([r[0]], base + '.pdf', { type: 'application/pdf' });
      c.png = new File([r[1]], base + '.png', { type: 'image/png' });
      c.url = URL.createObjectURL(r[1]);
      return c;
    });
    return c.ready;
  }
  function share(kind, o) {
    var c = shareCache[o.number], f = c && c[kind];
    if (!f || c.key !== shareKey(o)) { toast(t('preparing')); prepare(o); return; }
    if (navigator.share && navigator.canShare && navigator.canShare({ files: [f] })) {
      // only the file: WhatsApp on iPhone drops the file when text is sent with it
      navigator.share({ files: [f] }).catch(function (e) {
        if (e && e.name !== 'AbortError') download(f);
      });
    } else download(f);
  }
  function download(f) {
    var u = URL.createObjectURL(f), a = document.createElement('a');
    a.href = u; a.download = f.name;
    document.body.appendChild(a); a.click(); a.parentNode.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(u); }, 60000);
    toast(t('downloaded'));
  }
  function waText(o) {
    var x = INV.totals(o), biz = CAT.biz || {};
    return [biz.name || 'Taj Global Goods',
      'Invoice ' + o.number + ' - ' + INV.longDate(o.date),
      (o.customer && o.customer.name) || '',
      fmt(x.cartons) + (x.cartons === 1 ? ' carton, ' : ' cartons, ') + fmt(x.lb) + ' lb',
      'Total: ' + money(x.total) + (o.payment ? ' (paid - ' + o.payment + ')' : ''),
      'Thank you!', biz.site_name || 'www.tajglobalgoods.com'].join('\n');
  }
  function viewOrder(num) {
    S.view = 'order';
    S.cur = num;
    var o = S.orders[num];
    if (!o) {
      render(topbar(t('orders'), '', '') + '<main><div class="empty"><p>' + h(t('notFound')) + '</p></div></main>' + nav(''));
      return;
    }
    var x = INV.totals(o), c = o.customer || {}, isVoid = o.status === 'Void';
    var facts = [
      [t('total'), '<b class="num">' + money(x.total) + '</b>' + (x.discount ? ' <span class="small muted">(' + h(t('discount').replace(' ($)', '')) + ' <span class="num">' + money(x.discount) + '</span>)</span>' : '')],
      [t('step2'), h(t('cartonsN', fmt(x.cartons)) + ' · ' + t('lbN', fmt(x.lb)))],
      [t('payment'), o.payment ? h(payLabel(o.payment)) : isVoid ? '—' : '<span class="pill red">' + h(t('notPaid')) + '</span>'],
      [t('terms'), h(termsLabel(o.terms))],
      [t('date'), h(INV.longDate(o.date))],
      [t('takenBy'), h(o.seller)],
      [t('deliveredAt'), o.delivered ? '<span class="pill blue">' + h(stampLabel(o.delivered)) + '</span>' : isVoid ? '—' : h(t('notDelivered'))],
      [t('printedAt'), o.printed ? '<span class="num">' + h(stampLabel(o.printed)) + '</span>' : h(t('notPrinted'))]
    ];
    if (c.phone) facts.push([t('phone'), '<a class="num" href="' + h(telLink(c.phone)) + '">' + h(c.phone) + '</a>']);
    if (c.address) facts.push([t('address'), h(c.address)]);
    if (o.notes) facts.push([t('notes'), h(o.notes)]);
    var b = '';
    if (o._error) b = banner('bad', t('errLong', o._error));
    else if (o._dirty) b = banner('warn', t('unsentLong'));
    function btn(act, cls, icon, label) {
      return '<button class="btn' + (cls ? ' ' + cls : '') + '" data-act="' + act + '">' + ic(icon) + h(label) + '</button>';
    }
    var btns = [
      '<button class="btn" data-act="share" data-kind="png">' + ic('image') + h(t('sendPic')) + '</button>',
      '<a class="btn" href="' + h(waLink(c.phone, waText(o))) + '" target="_blank" rel="noopener">' + ic('chat') + h(t('waText')) + '</a>',
      btn('print', '', 'print', t('print'))
    ];
    if (!isVoid) {
      btns.push(o.delivered ? btn('undeliver', '', 'undo', t('undeliverBtn')) : btn('deliver', 'blue', 'truck', t('deliverBtn')));
      btns.push(btn('pay', 'gold', 'money', t('payBtn')));
      btns.push(btn('edit', '', 'edit', t('editBtn')));
    }
    btns.push(btn('again', '', 'repeat', t('againBtn')));
    btns.push(isVoid ? btn('restore', '', 'undo', t('restore')) : btn('void', 'danger', 'x', t('voidBtn')));
    // an odd last button takes the whole row so the grid has no hole
    if (btns.length % 2) btns[btns.length - 1] = btns[btns.length - 1].replace('class="btn', 'class="btn wide');
    render(topbar(o.number, c.name, '') + '<main>' + b +
      '<div class="inv-wrap"><img class="inv-img" id="invimg" alt="' + h(o.number) + '"><div class="spin" id="invspin">' + h(t('preparing')) + '</div></div>' +
      '<div class="actions">' +
      '<button class="btn wa big wide" data-act="share" data-kind="pdf">' + ic('share') + h(t('sendPdf')) + ' (PDF)</button>' +
      btns.join('') +
      '</div><h2></h2><div class="card"><dl class="facts">' +
      facts.map(function (f) { return '<dt>' + h(f[0]) + '</dt><dd>' + f[1] + '</dd>'; }).join('') + '</dl></div>' +
      '<button class="btn danger block del" data-act="del">' + ic('trash') + h(t('deleteBtn')) + '</button></main>' + nav(''));
    prepare(o).then(function (cc) {
      var img = document.getElementById('invimg'), sp = document.getElementById('invspin');
      if (img && S.cur === num) { img.src = cc.url; if (sp) sp.parentNode.removeChild(sp); }
    }, function () {
      var sp = document.getElementById('invspin');
      if (sp) sp.textContent = t('serverErr');
    });
  }
  function changeOrder(num, fn, msg) {
    var o = S.orders[num];
    if (!o) return;
    fn(o);
    o.updatedAt = new Date().toISOString();
    o._dirty = true;
    o._rev = (o._rev || 0) + 1;
    persist();
    if (msg) toast(msg);
    route();
    sync();
  }
  function payDialog(num) {
    var o = S.orders[num];
    sheet('<h3>' + h(t('payTitle')) + '</h3><div class="chips">' + PAYS.map(function (p) {
      return '<button class="chip' + (o.payment === p[0] ? ' on' : '') + '" data-s="' + h(p[0] || '-') + '">' + h(p[1] ? t(p[1]) : p[0]) + '</button>';
    }).join('') + '</div><div class="row" style="margin-top:16px"><button class="btn" data-s="close">' + h(t('cancel')) + '</button></div>',
    function (k, b, v, close) {
      close();
      if (k === 'close') return;
      var pay = k === '-' ? '' : k;
      if (pay !== o.payment) changeOrder(num, function (x) { x.payment = pay; }, t('paySaved'));
    });
  }
  function doPrint(o) {
    INV.print(o).then(function () {
      var done = false;
      function after() {
        window.removeEventListener('afterprint', after);
        if (done) return;
        done = true;
        setTimeout(function () {
          ask(t('didPrint')).then(function (yes) {
            if (!yes) return;
            var x = S.orders[o.number];
            if (x) x.printed = when(Date.now());
            if (S.printQ.indexOf(o.number) < 0) S.printQ.push(o.number);
            persist();
            toast(t('markedPrinted'));
            route();
            sync();
          });
        }, 400);
      }
      window.addEventListener('afterprint', after);
    });
  }

  // ------------------------------------------------------------------ markets
  function marketForm(init, editing, done) {
    init = init || {};
    sheet('<h3>' + h(editing ? t('editMarket') : t('addMarket')) + '</h3>' +
      '<label class="f"><span>' + h(t('marketName')) + '</span><input class="in" id="mf-name" maxlength="80" autocomplete="off" value="' + h(init.name || '') + '"' + (editing ? ' readonly' : '') + '></label>' +
      '<label class="f"><span>' + h(t('phone')) + ' · ' + h(t('optional')) + '</span><input class="in ltr" id="mf-phone" type="tel" inputmode="tel" maxlength="30" autocomplete="off" value="' + h(init.phone || '') + '"></label>' +
      '<label class="f"><span>' + h(t('address')) + ' · ' + h(t('optional')) + '</span><input class="in" id="mf-addr" maxlength="120" autocomplete="off" value="' + h(init.address || '') + '"></label>' +
      '<div class="err" id="mf-err"></div>' +
      '<div class="row"><button class="btn" data-s="no">' + h(t('cancel')) + '</button><button class="btn primary" data-s="ok">' + h(t('saveBtn')) + '</button></div>',
    function (k, b, v, close) {
      if (k === 'no') return close();
      var c = { name: clean(v.querySelector('#mf-name').value, 80), phone: clean(v.querySelector('#mf-phone').value, 30),
                address: clean(v.querySelector('#mf-addr').value, 120) };
      if (!c.name) { v.querySelector('#mf-err').textContent = t('needName'); return; }
      var ex = S.customers.filter(function (x) { return norm(x.name) === norm(c.name); })[0];
      if (ex) {
        c.name = ex.name;
        if (c.phone !== (ex.phone || '') || c.address !== (ex.address || '')) {
          ex.phone = c.phone || ex.phone; ex.address = c.address || ex.address; ex._dirty = true;
        }
        c.phone = ex.phone || ''; c.address = ex.address || '';
      } else {
        S.customers.push({ name: c.name, phone: c.phone, address: c.address, _dirty: true });
      }
      store(K.customers, S.customers);
      close();
      done(c);
      sync();
    });
  }
  function viewMarkets() {
    S.view = 'markets';
    var list = marketIndex();
    render(topbar(t('markets'), S.me.name) + '<main>' +
      '<button class="btn block" data-act="addm2">' + ic('plus') + h(t('addMarket')) + '</button>' +
      '<div class="search" style="margin-top:12px">' + ic('search') + '<input class="in" type="search" data-in="mq2" autocomplete="off" placeholder="' + h(t('findMarket')) + '"></div>' +
      '<div class="mlist" id="mlist2">' + marketCards(list, '') + '</div></main>' + nav('markets'));
  }
  function marketCards(list, q) {
    var k = norm(q);
    var hits = k ? list.filter(function (m) { return norm(m.name).indexOf(k) >= 0; }) : list;
    if (!hits.length) return '<div class="empty"><p>' + h(t('noMarkets')) + '</p></div>';
    return hits.map(function (m) {
      return '<a class="mi" href="#/m/' + encodeURIComponent(m.name) + '"><span class="av">' + h(initial(m.name)) + '</span><span class="t"><b>' + h(m.name) + '</b>' +
        '<span class="mstat"><span>' + h(t('ordersN', m.sum.n)) + '</span><span class="num">' + money(m.sum.total) + '</span>' +
        (m.sum.unpaid ? '<span class="due">' + h(t('unpaid')) + ' <span class="num">' + money(m.sum.unpaid) + '</span></span>' : '') + '</span></span>' +
        ic('chev', 'flip chev') + '</a>';
    }).join('');
  }
  function viewMarket(name) {
    S.view = 'market';
    S.cur = name;
    var m = findMarket(name);
    if (!m) return go('markets', true);
    var orders = sortOrders(m.orders.slice());
    render(topbar(m.name, t('ordersN', m.sum.n), 'markets') + '<main>' +
      '<div class="card"><div class="who-box"><span class="av-s">' + h(initial(m.name)) + '</span><div class="t"><b>' + h(m.name) + '</b>' +
      '<div class="small muted">' + bidiJoin([m.phone, m.address]) + '</div></div>' +
      '<button class="link-btn" data-act="editm">' + h(t('change')) + '</button></div>' +
      '<div class="mstat" style="margin-top:10px;font-size:14px"><span>' + h(t('total')) + ': <b class="num">' + money(m.sum.total) + '</b></span>' +
      (m.sum.unpaid ? '<span class="due">' + h(t('unpaid')) + ': <span class="num">' + money(m.sum.unpaid) + '</span></span>' : '') + '</div>' +
      (m.phone ? '<div class="row" style="margin-top:12px"><a class="btn" href="' + h(telLink(m.phone)) + '">' + ic('phone') + h(t('call')) +
        '</a><a class="btn wa" href="https://wa.me/' + h(waNumber(m.phone)) + '" target="_blank" rel="noopener">' + ic('chat') + 'WhatsApp</a></div>' : '') +
      '</div><button class="btn gold big block new-btn" data-act="newfor">' + ic('plus') + h(t('newFor')) + '</button>' +
      '<div class="olist" style="margin-top:12px">' + (orders.length ? orders.map(orderCard).join('') : '') + '</div></main>' + nav('markets'));
  }

  // ------------------------------------------------------------------ visits: every shop to go and show the goods to
  var ZIPRE = /\b(9[56]\d{3})\b/;
  function rand4() { return (Math.random().toString(36) + '0000').slice(2, 6); }
  function saveVf() { store(K.vf, { cat: S.vf.cat, zone: S.vf.zone, st: S.vf.st, sort: S.vf.sort, open: S.vf.open, v: 2 }); }
  /** "Persian grocery" in the words of the app's language; a shop the team typed keeps its own words */
  function subLabel(s) {
    var w = L[lang];
    if (!s.kind || !w.kinds) return s.sub || '';
    return [(w.origins || {})[s.orig] || s.orig || '', w.kinds[s.kind] || ''].filter(Boolean).join(' ');
  }
  function isNew(s) {
    var at = s.added ? Date.parse(s.added + 'T12:00:00') : 0;
    return !!at && Date.now() - at < NEW_DAYS * 864e5;
  }
  /** "1234 Fulton Ave Ste 5" -> ["fulton ave", 1234]: shops on one street come one after the other */
  function streetOf(s) {
    var m = String(s.addr || '').toLowerCase().match(/^\s*(\d+)[a-z-]*\s+([^,#]*?)(?:\s+(?:ste|suite|unit|apt|spc|space|bldg)\b.*)?(?:,|#|$)/);
    return m ? [m[2].replace(/\.$/, ''), +m[1]] : ['~', 0];
  }
  function nameKey(s) { return norm(s).replace(/[^a-z0-9؀-ۿ]+/g, ''); }
  function zoneOf(s) {
    var z = s.zip || (((s.addr || '') + ' ' + (s.city || '')).match(ZIPRE) || [])[1] || '';
    return MK.zip2zone[z] || MK.city2zone[norm(s.city)] || 'other';
  }
  /** The researched list plus the shops the team added on their phones. */
  function allShops() {
    var list = MK.shops.slice();
    values(S.shops).forEach(function (s) {
      if (s.removed || !s.id) return;
      var x = { id: s.id, name: s.name, cat: CATS.indexOf(s.cat) >= 0 ? s.cat : 'halal', sub: s.sub || '', addr: s.address || '',
                city: s.city || '', zip: ((s.address || '').match(ZIPRE) || [])[1] || '', phone: s.phone || '', web: '',
                lat: null, lng: null, note: s.note || '', flag: '', mine: true, by: s.by || '' };
      x.zone = zoneOf(x);
      list.push(x);
    });
    return list;
  }
  function shopById(id) {
    var l = allShops();
    for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i];
    return null;
  }
  function tms(iso) { var v = Date.parse(iso); return isFinite(v) ? v : 0; }
  /** shop id -> its visits, newest first */
  function visitIndex() {
    var ix = {};
    values(S.visits).forEach(function (v) {
      if (v.removed || !v.shop) return;
      (ix[v.shop] = ix[v.shop] || []).push(v);
    });
    Object.keys(ix).forEach(function (k) { ix[k].sort(function (a, b) { return tms(b.at) - tms(a.at); }); });
    return ix;
  }
  /** Names of the markets that already buy from us. */
  function customerKeys() {
    var m = {};
    S.customers.forEach(function (c) { m[nameKey(c.name)] = 1; });
    allOrders().forEach(function (o) { if (o.customer && o.status !== 'Void') m[nameKey(o.customer.name)] = 1; });
    return m;
  }
  function ago(iso) {
    var at = tms(iso);
    if (!at) return '';
    var m = Math.floor(Math.max(0, Date.now() - at) / 60e3);
    if (m < 1) return t('agoNow');
    if (m < 60) return t('agoMin', m);
    if (m < 24 * 60) return t('agoHour', Math.floor(m / 60));
    var d = todayNum() - dayNum(mdy(new Date(at)));
    if (d <= 1) return t('yesterday');
    if (d < 7) return t('agoDays', d);
    return INV.longDate(mdy(new Date(at)));
  }
  function miles(a, b) {
    var r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
    var x = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 7917.6 * Math.asin(Math.min(1, Math.sqrt(x)));
  }
  function shopAddr(s) {
    var a = s.addr || '';
    if (a && s.city && norm(a).indexOf(norm(s.city)) >= 0) return a;     // typed with the city already
    return [a, s.city, s.zip ? 'CA ' + s.zip : s.city ? 'CA' : ''].filter(Boolean).join(', ');
  }
  function mapsUrl(s) { return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(s.name + ', ' + shopAddr(s)); }
  function dirUrl(s) {
    return 'https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=' + encodeURIComponent(s.name + ', ' + shopAddr(s));
  }
  function webUrl(s) { return /^https?:\/\/[^\s"'<>]+$/i.test(s.web || '') ? s.web : ''; }
  function resPill(r) {
    for (var i = 0; i < RESULTS.length; i++) if (RESULTS[i][0] === r) return '<span class="pill ' + RESULTS[i][1] + '">' + h(t('r_' + r)) + '</span>';
    return '';
  }
  /** Every shop with what the team knows about it. */
  function decorate() {
    var ix = visitIndex(), ck = customerKeys(), tn = todayNum();
    return allShops().map(function (s) {
      var vs = ix[s.id] || [], last = vs[0] || null, res = last ? last.result || '' : '';
      return {
        s: s, vs: vs, last: last, res: res,
        today: !!last && dayNum(mdy(new Date(tms(last.at)))) === tn,
        cust: !!ck[nameKey(s.name)] || vs.some(function (v) { return v.result === 'customer'; }),
        closed: res === 'closed',
        fresh: isNew(s),
        st: streetOf(s),
        dist: S.here && s.lat != null && s.lng != null ? miles(S.here, s) : null
      };
    });
  }
  function inScope(x, noCat, noZone) {
    return (noCat || !S.vf.cat || x.s.cat === S.vf.cat) && (noZone || !S.vf.zone || x.s.zone === S.vf.zone);
  }
  function visitList(all) {
    var f = S.vf, q = norm(f.q), dq = digits(f.q);
    var list = all.filter(function (x) {
      if (q) {      // a search looks through every shop, whatever the filters say
        var s = x.s;
        return norm([s.name, s.sub, subLabel(s), s.addr, s.city, s.zip].join(' ')).indexOf(q) >= 0 ||
          (dq.length >= 3 && digits(s.phone).indexOf(dq) >= 0);
      }
      if (!inScope(x)) return false;
      if (f.st === 'new') return x.fresh;
      if (f.st === 'todo') return !x.last;
      if (f.st === 'today') return x.today;
      if (f.st === 'follow') return x.res === 'later' || x.res === 'interested';
      if (f.st === 'done') return !!x.last;
      return true;
    });
    var near = f.sort === 'near' && S.here;
    list.sort(function (a, b) {
      if (near) {
        if (a.closed !== b.closed) return a.closed ? 1 : -1;
        if ((a.dist == null) !== (b.dist == null)) return a.dist == null ? 1 : -1;
        if (a.dist != null && a.dist !== b.dist) return a.dist - b.dist;
        return a.s.name.localeCompare(b.s.name);
      }
      var shut = a.closed === b.closed ? 0 : a.closed ? 1 : -1;
      if (f.sort === 'cat') {
        return CATS.indexOf(a.s.cat) - CATS.indexOf(b.s.cat) || shut ||
          ZONES.indexOf(a.s.zone) - ZONES.indexOf(b.s.zone) || a.s.name.localeCompare(b.s.name);
      }
      // by area: one part of town at a time, and inside it street by street, so a walk passes the shops in order
      return ZONES.indexOf(a.s.zone) - ZONES.indexOf(b.s.zone) || shut ||
        norm(a.s.city).localeCompare(norm(b.s.city)) || a.st[0].localeCompare(b.st[0]) || a.st[1] - b.st[1] ||
        a.s.name.localeCompare(b.s.name);
    });
    return list;
  }
  /** The heading a shop falls under: its area, or its type when the list is by type */
  function groupOf(x) { return S.vf.sort === 'cat' ? 'c:' + x.s.cat : 'z:' + x.s.zone; }
  function grouped() { return !S.vf.q && !(S.vf.sort === 'near' && S.here); }
  /** Google Maps directions through the next shops nobody has been to today, each to the closest next one. */
  function routeUrl(list) {
    var left = list.filter(function (x) { return !x.today && !x.closed && x.s.lat != null; }).slice(0, 40);
    if (left.length < 2) return null;
    var at = S.here || left[0].s, stops = [];
    while (stops.length < 4 && left.length) {
      var bi = 0;
      for (var i = 1; i < left.length; i++) if (miles(at, left[i].s) < miles(at, left[bi].s)) bi = i;
      at = left[bi].s;
      stops.push(left.splice(bi, 1)[0].s);
    }
    var q = function (s) { return shopAddr(s); };
    var last = stops.pop();
    return { n: stops.length + 1, url: 'https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=' + encodeURIComponent(q(last)) +
      (stops.length ? '&waypoints=' + encodeURIComponent(stops.map(q).join('|')) : '') };
  }
  function progressCard(all) {
    var sc = all.filter(function (x) { return inScope(x); });
    var seen = 0, today = 0, inter = 0, cust = 0;
    sc.forEach(function (x) {
      if (x.last) seen++;
      if (x.today) today++;
      if (x.res === 'interested') inter++;
      if (x.cust) cust++;
    });
    var pct = sc.length ? Math.round(seen * 100 / sc.length) : 0;
    var where = [S.vf.cat ? t('cat_' + S.vf.cat) : '', S.vf.zone ? t('zone_' + S.vf.zone) : ''].filter(Boolean).join(' · ');
    return '<div class="lbl">' + h(t('seenOf')) + (where ? ' · ' + h(where) : '') + '</div>' +
      '<div class="big num"><bdi>' + seen + ' / ' + sc.length + '</bdi></div>' +
      '<div class="prog"><i style="width:' + pct + '%"></i></div><div class="stats">' +
      '<span>' + h(t('seenToday')) + ': <b class="num">' + today + '</b></span>' +
      '<span>' + h(t('interested')) + ': <b class="num">' + inter + '</b></span>' +
      '<span>' + h(t('customersP')) + ': <b class="num">' + cust + '</b></span></div>';
  }
  function visitFilters(all) {
    var f = S.vf;
    var zoneScope = all.filter(function (x) { return inScope(x, true, false); });
    var catScope = all.filter(function (x) { return inScope(x, false, true); });
    var cats = [''].concat(CATS).map(function (c) {
      var n = c ? zoneScope.filter(function (x) { return x.s.cat === c; }).length : zoneScope.length;
      if (c && !n && f.cat !== c) return '';
      return '<button class="chip' + (f.cat === c ? ' on' : '') + '" data-act="vf" data-k="cat" data-v="' + c + '">' +
        h(c ? t('cat_' + c) : t('st_all')) + ' <span class="num cnt">' + n + '</span></button>';
    }).join('');
    var zones = [''].concat(ZONES).map(function (z) {
      var n = z ? catScope.filter(function (x) { return x.s.zone === z; }).length : catScope.length;
      if (z && !n && f.zone !== z) return '';
      return '<option value="' + z + '"' + (f.zone === z ? ' selected' : '') + '>' + h(z ? t('zone_' + z) : t('allAreas')) + ' (' + n + ')</option>';
    }).join('');
    var fresh = all.filter(function (x) { return x.fresh && inScope(x); }).length;
    var sts = ['all', 'new', 'todo', 'today', 'follow', 'done'].map(function (s) {
      if (s === 'new' && !fresh && f.st !== 'new') return '';     // only while the list has shops added in the last weeks
      return '<button class="chip' + (f.st === s ? ' on' : '') + (s === 'new' ? ' fresh' : '') + '" data-act="vf" data-k="st" data-v="' + s + '">' +
        h(t('st_' + s)) + (s === 'new' ? ' <span class="num cnt">' + fresh + '</span>' : '') + '</button>';
    }).join('');
    return '<div class="chips vcats">' + cats + '</div>' +
      '<div class="vrow"><select class="in" id="vzone" data-in="vzone" aria-label="' + h(t('area')) + '">' + zones + '</select>' +
      '<div class="seg">' + [['area', t('sortArea')], ['cat', t('sortCat')], ['near', t('sortNear')]].map(function (o) {
        return '<button data-act="vf" data-k="sort" data-v="' + o[0] + '" class="' + (f.sort === o[0] ? 'on' : '') + '">' +
          (o[0] === 'near' ? ic('locate') : '') + h(o[1]) + '</button>';
      }).join('') + '</div></div>' +
      '<div class="chips vst">' + sts + '</div>';
  }
  function shopCard(x) {
    var s = x.s, cls = 'shop' + (x.last ? ' seen' : '') + (x.today ? ' seen-today' : '') + (x.closed ? ' closed' : '');
    var byArea = grouped() && S.vf.sort !== 'cat';      // the heading above already names the area
    var line2 = [subLabel(s), byArea ? '' : t('zone_' + s.zone), x.dist != null ? t('miles', x.dist < 10 ? x.dist.toFixed(1) : Math.round(x.dist)) : ''];
    var seen = x.last ? '<div class="seen-line">' + ic('check') + '<span>' + h(t('seenP')) + '</span><span data-ago="' + h(x.last.at) + '">' +
      h(ago(x.last.at)) + '</span><bdi>' + h(x.last.by) + '</bdi>' + (x.vs.length > 1 ? '<span>' + h(t('visitsN', x.vs.length)) + '</span>' : '') +
      resPill(x.res) + '</div>' : '';
    return '<div class="' + cls + '" id="sh-' + h(s.id) + '">' +
      '<div class="l1"><a class="nm" href="#/s/' + encodeURIComponent(s.id) + '">' + h(s.name) + '</a>' +
      '<span class="pill c-' + h(s.cat) + '">' + h(t('cat_' + s.cat)) + '</span>' +
      (x.cust ? '<span class="pill ok">' + h(t('customerP')) + '</span>' : '') +
      (x.fresh ? '<span class="pill new">' + h(t('newP')) + '</span>' : '') +
      (s.both ? '<span class="pill both">' + h(t('bothP')) + '</span>' : '') +
      (s.flag === 'check' && !x.last ? '<span class="pill wait">' + h(t('openQ')) + '</span>' : '') + '</div>' +
      '<div class="l2">' + bidiJoin(line2) + '</div>' +
      '<a class="addr" href="' + h(mapsUrl(s)) + '" target="_blank" rel="noopener">' + ic('pin') + '<bdi>' + h(shopAddr(s)) + '</bdi></a>' +
      seen +
      '<div class="acts">' +
      (s.phone ? '<a class="btn sq" href="' + h(telLink(s.phone)) + '" aria-label="' + h(t('call')) + '">' + ic('phone') + '</a>' : '') +
      '<a class="btn" href="' + h(dirUrl(s)) + '" target="_blank" rel="noopener">' + ic('dir') + h(t('directions')) + '</a>' +
      '<button class="btn ' + (x.today ? 'done' : 'primary') + ' went" data-act="went" data-id="' + h(s.id) + '">' + ic('check') + h(t('went')) + '</button>' +
      '</div></div>';
  }
  function shopRows(list) {
    if (!list.length) {
      return '<div class="empty">' + ic('pin', 'big-ic') + '<p>' + h(t('noShops')) + '</p>' +
        '<button class="btn" data-act="vall">' + h(t('allShops')) + '</button></div>';
    }
    if (!grouped()) return list.map(shopCard).join('');
    // one heading per area (or type); a heading opens and closes its shops so a long list stays short
    var groups = [], by = {};
    list.forEach(function (x) {
      var g = groupOf(x);
      if (!by[g]) groups.push(by[g] = { key: g, items: [] });
      by[g].items.push(x);
    });
    var all = groups.length === 1 || list.length <= 15;
    var anyShut = !all && groups.some(function (g) { return !S.vf.open[g.key]; });
    var out = all ? [] : ['<div class="gtools"><button class="lnk" data-act="vgrpall" data-v="' + (anyShut ? 1 : 0) + '">' +
      h(t(anyShut ? 'openAll' : 'closeAll')) + '</button></div>'];
    groups.forEach(function (g) {
      var open = all || !!S.vf.open[g.key], k = g.key.slice(2), cat = g.key.charAt(0) === 'c';
      var seen = g.items.filter(function (x) { return !!x.last; }).length;
      out.push('<section class="grp' + (open ? ' open' : '') + '">' +
        '<button class="ghead" data-act="vgrp" data-g="' + h(g.key) + '" aria-expanded="' + open + '"' + (all ? ' disabled' : '') + '>' +
        (cat ? '<span class="dot c-' + h(k) + '"></span>' : '') +
        '<span class="gname">' + h(t((cat ? 'cat_' : 'zone_') + k)) + '</span>' +
        '<span class="gcnt"><bdi class="num">' + h(t('shopsN', g.items.length)) + '</bdi>' +
        (seen ? ' · <bdi class="num">' + h(t('seenN', seen)) + '</bdi>' : '') + '</span>' +
        (all ? '' : ic('chev', 'gchev')) + '</button>' +
        (open ? '<div class="gbody">' + g.items.map(shopCard).join('') + '</div>' : '') + '</section>');
    });
    return out.join('');
  }
  function viewVisits() {
    S.view = 'visits';
    render(topbar(t('visits'), S.me.name) + '<main>' + (S.err === 'pin' ? banner('bad', t('pinChanged'),
      '<button class="btn" data-act="repin">' + h(t('enterPin')) + '</button>') : '') +
      '<div class="today" id="vprog"></div>' +
      '<button class="btn block new-btn" data-act="addshop">' + ic('plus') + h(t('addShop')) + '</button>' +
      '<div class="filters" id="vfil"></div>' +
      '<div class="search">' + ic('search') + '<input class="in" type="search" id="vq" data-in="vq" autocomplete="off" placeholder="' +
      h(t('searchShops')) + '" value="' + h(S.vf.q) + '"></div>' +
      '<div id="vroute"></div><div class="vlist" id="vlist"></div></main>' + nav('visits'));
    paintVisits();
    // the list sorted by distance needs a fresh place now and then
    if (S.vf.sort === 'near' && (!S.here || Date.now() - S.here.at > 180000)) locate(paintVisits, !!S.here);
  }
  function paintVisits() {
    if (S.view !== 'visits') return;
    var all = decorate(), list = visitList(all);
    var set = function (id, html) { var el = document.getElementById(id); if (el) el.innerHTML = html; };
    set('vprog', progressCard(all));
    set('vfil', visitFilters(all));
    var r = routeUrl(list);
    set('vroute', r ? '<a class="btn blue block route" href="' + h(r.url) + '" target="_blank" rel="noopener">' + ic('dir') + h(t('routeN', r.n)) + '</a>' : '');
    set('vlist', shopRows(list));
  }
  /** Finds where the phone is. quiet: a refresh of an older place, so no messages unless nothing is known. */
  function locate(done, quiet) {
    var fail = function () {
      if (S.here) return;               // keep the last known place
      toast(t('noLocation'));
      S.vf.sort = 'area';
      saveVf();
      done();
    };
    if (!navigator.geolocation) return fail();
    if (S.locating) return;
    S.locating = true;
    if (!quiet) toast(t('locating'));
    navigator.geolocation.getCurrentPosition(function (p) {
      S.locating = false;
      S.here = { lat: p.coords.latitude, lng: p.coords.longitude, at: Date.now() };
      done();
    }, function () {
      S.locating = false;
      fail();
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  }
  /** Draws the page again after a visit changed, wherever we are. */
  function repaintVisits() {
    if (S.view === 'visits') paintVisits();
    else if (S.view === 'shop') viewShop(S.cur);
  }
  function visitSheet(id, sh) {
    var v = S.visits[id];
    if (!v) return;
    var cur = v.result || '';
    sheet('<h3>' + h(sh ? sh.name : v.name) + '</h3>' +
      '<p class="small muted vs-when">' + ic('check') + '<span>' + h(t('seenP')) + ' · ' + h(ago(v.at)) + '</span></p>' +
      '<div class="flabel">' + h(t('howWent')) + '</div>' +
      '<div class="chips vres">' + RESULTS.map(function (r) {
        return '<button class="chip' + (cur === r[0] ? ' on' : '') + '" data-s="r" data-v="' + r[0] + '">' + h(t('r_' + r[0])) + '</button>';
      }).join('') + '</div>' +
      '<label class="f" style="margin-top:12px"><span>' + h(t('notes')) + ' · ' + h(t('optional')) + '</span>' +
      '<textarea class="in" id="vs-note" maxlength="300" rows="2" placeholder="' + h(t('visitNotePh')) + '">' + h(v.note || '') + '</textarea></label>' +
      '<div class="row"><button class="btn" data-s="undo">' + ic('undo') + h(t('undo')) + '</button>' +
      '<button class="btn primary" data-s="ok">' + h(t('saveBtn')) + '</button></div>',
    function (k, b, veil, close) {
      var x = S.visits[id];
      if (k === 'r') {
        var val = b.getAttribute('data-v');
        cur = cur === val ? '' : val;
        Array.prototype.forEach.call(b.parentNode.children, function (c) { c.classList.toggle('on', c.getAttribute('data-v') === cur); });
        return;
      }
      var note = clean(veil.querySelector('#vs-note').value, 300);
      close();
      if (!x) return;
      if (k === 'undo') {
        x.removed = true;
        x._dirty = true;
        x._rev = (x._rev || 0) + 1;
        persist();
        toast(t('visitUndone'));
        repaintVisits();
        sync();
        return;
      }
      if (k !== 'ok') return;
      if ((x.result || '') !== cur || (x.note || '') !== note) {
        x.result = cur;
        x.note = note;
        x._dirty = true;
        x._rev = (x._rev || 0) + 1;
        persist();
        sync();
      }
      toast(t('visitSaved'));
      repaintVisits();
      if (cur === 'customer' && sh) startOrderFor(sh);
    }, true);
  }
  /** "I went": one tap saves the visit with the time; the sheet after it is for how it went. */
  function wentTo(sh) {
    var mine = (visitIndex()[sh.id] || []).filter(function (v) { return norm(v.by) === norm(S.me.name); })[0];
    if (mine && Date.now() - tms(mine.at) < EDIT_WINDOW) return visitSheet(mine.id, sh);
    var v = { id: 'v-' + Date.now().toString(36) + '-' + rand4(), shop: sh.id, name: sh.name, cat: sh.cat, address: shopAddr(sh),
              by: S.me.name, at: new Date().toISOString(), result: '', note: '', _dirty: true, _rev: 1 };
    S.visits[v.id] = v;
    persist();
    repaintVisits();
    sync();
    visitSheet(v.id, sh);
  }
  function startOrderFor(sh) {
    var m = findMarket(sh.name);
    var c = m ? { name: m.name, phone: m.phone || sh.phone || '', address: m.address || shopAddr(sh) }
              : { name: sh.name, phone: sh.phone || '', address: shopAddr(sh) };
    var start = function () {
      S.draft = newDraft(c);
      saveDraft();
      go('new/2');
    };
    if (draftHasContent(S.draft)) ask(t('confirmDiscard'), t('discard'), true).then(function (yes) { if (yes) start(); });
    else start();
  }
  function viewShop(id) {
    S.view = 'shop';
    S.cur = id;
    var x = decorate().filter(function (y) { return y.s.id === id; })[0];
    if (!x) return go('visits', true);
    var s = x.s, web = webUrl(s);
    var facts = [
      [t('shopType'), h(t('cat_' + s.cat)) + (subLabel(s) ? ' · ' + h(subLabel(s)) : '') + (s.both ? ' · ' + h(t('bothP')) : '')],
      [t('address'), '<a href="' + h(mapsUrl(s)) + '" target="_blank" rel="noopener"><bdi>' + h(shopAddr(s)) + '</bdi></a>'],
      [t('area'), h(t('zone_' + s.zone)) + (x.dist != null ? ' · ' + h(t('miles', x.dist < 10 ? x.dist.toFixed(1) : Math.round(x.dist))) : '')]
    ];
    if (s.phone) facts.push([t('phone'), '<a class="num" href="' + h(telLink(s.phone)) + '">' + h(s.phone) + '</a>']);
    if (web) facts.push([t('website'), '<a class="ltr-t" href="' + h(web) + '" target="_blank" rel="noopener">' + h(web.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '')) + '</a>']);
    if (s.note) facts.push([t('notes'), h(s.note)]);
    if (s.mine && s.by) facts.push(['', h(t('addedBy', s.by))]);
    var hist = x.vs.length ? x.vs.map(function (v) {
      var mine = norm(v.by) === norm(S.me.name);
      var inner = '<span class="vw"><bdi>' + h(v.by) + '</bdi><span data-ago="' + h(v.at) + '">' + h(ago(v.at)) + '</span>' + resPill(v.result) +
        (v._dirty ? '<span class="pill wait">' + h(t('unsent')) + '</span>' : '') + '</span>' + (v.note ? '<span class="vn">' + h(v.note) + '</span>' : '');
      return mine ? '<button class="vrow-h mine" data-act="editv" data-id="' + h(v.id) + '" title="' + h(t('yourVisit')) + '">' + inner + ic('edit') + '</button>'
                  : '<div class="vrow-h">' + inner + '</div>';
    }).join('') : '<p class="small muted">' + h(t('noVisits')) + '</p>';
    render(topbar(s.name, t('cat_' + s.cat), 'visits') + '<main>' +
      '<div class="card shop-head' + (x.cust ? ' cust' : '') + '">' +
      (x.cust ? '<span class="pill ok">' + h(t('customerP')) + '</span>' : '') +
      (s.flag === 'check' ? '<div class="flag">' + h(t('checkOpen')) + '</div>' : '') +
      '<dl class="facts">' + facts.map(function (f) { return '<dt>' + h(f[0]) + '</dt><dd>' + f[1] + '</dd>'; }).join('') + '</dl></div>' +
      '<button class="btn ' + (x.today ? 'done' : 'primary') + ' big block went" data-act="went" data-id="' + h(s.id) + '">' + ic('check') + h(t('went')) + '</button>' +
      '<div class="actions">' +
      '<a class="btn" href="' + h(mapsUrl(s)) + '" target="_blank" rel="noopener">' + ic('pin') + h(t('map')) + '</a>' +
      '<a class="btn blue" href="' + h(dirUrl(s)) + '" target="_blank" rel="noopener">' + ic('dir') + h(t('directions')) + '</a>' +
      (s.phone ? '<a class="btn" href="' + h(telLink(s.phone)) + '">' + ic('phone') + h(t('call')) + '</a>' : '') +
      '<button class="btn gold' + (s.phone ? '' : ' wide') + '" data-act="shoporder">' + ic('plus') + h(t('newOrderHere')) + '</button>' +
      '</div>' +
      '<h2 class="sec">' + h(t('visits')) + (x.vs.length ? ' · ' + h(t('visitsN', x.vs.length)) : '') + '</h2>' +
      '<div class="card vhist">' + hist + '</div>' +
      (s.mine ? '<div class="actions"><button class="btn" data-act="editshop">' + ic('edit') + h(t('editShop')) + '</button>' +
        '<button class="btn danger" data-act="rmshop">' + ic('trash') + h(t('removeShop')) + '</button></div>' : '') +
      '</main>' + nav('visits'));
  }
  function shopForm(init) {
    init = init || {};
    var cat = CATS.indexOf(init.cat) >= 0 ? init.cat : (S.vf.cat || 'afghan');
    var field = function (id, label, val, max, extra) {
      return '<label class="f"><span>' + h(label) + '</span><input class="in" id="' + id + '" maxlength="' + max + '" autocomplete="off" value="' +
        h(val || '') + '"' + (extra || '') + '></label>';
    };
    sheet('<h3>' + h(init.id ? t('editShop') : t('addShop')) + '</h3>' +
      field('sf-name', t('shopName'), init.name, 80) +
      '<div class="f"><span class="flabel">' + h(t('shopType')) + '</span><div class="chips" id="sf-cat">' + CATS.map(function (c) {
        return '<button class="chip' + (c === cat ? ' on' : '') + '" data-s="cat" data-v="' + c + '">' + h(t('cat_' + c)) + '</button>';
      }).join('') + '</div></div>' +
      field('sf-sub', t('shopKind') + ' · ' + t('optional'), init.sub, 60) +
      field('sf-addr', t('address'), init.address, 120) +
      field('sf-city', t('city'), init.id ? init.city : (init.city || 'Sacramento'), 40) +
      field('sf-phone', t('phone') + ' · ' + t('optional'), init.phone, 30, ' type="tel" inputmode="tel"') +
      field('sf-note', t('notes') + ' · ' + t('optional'), init.note, 200) +
      '<div class="err" id="sf-err"></div>' +
      '<div class="row"><button class="btn" data-s="no">' + h(t('cancel')) + '</button><button class="btn primary" data-s="ok">' + h(t('saveBtn')) + '</button></div>',
    function (k, b, v, close) {
      if (k === 'cat') {
        cat = b.getAttribute('data-v');
        Array.prototype.forEach.call(b.parentNode.children, function (c) { c.classList.toggle('on', c === b); });
        return;
      }
      if (k === 'no') return close();
      var val = function (id, max) { return clean(v.querySelector('#' + id).value, max); };
      var s = { name: val('sf-name', 80), cat: cat, sub: val('sf-sub', 60), address: val('sf-addr', 120), city: val('sf-city', 40),
                phone: val('sf-phone', 30), note: val('sf-note', 200) };
      var err = v.querySelector('#sf-err');
      if (!s.name) { err.textContent = t('needName'); return; }
      var dup = allShops().some(function (o) {
        return o.id !== init.id && nameKey(o.name) === nameKey(s.name) && norm(o.city) === norm(s.city);
      });
      if (dup) { err.textContent = t('shopExists'); return; }
      var id = init.id || ('p-' + Date.now().toString(36) + '-' + rand4());
      var x = S.shops[id] || { id: id, by: S.me.name };
      Object.keys(s).forEach(function (f) { x[f] = s[f]; });
      x._dirty = true;
      x._rev = (x._rev || 0) + 1;
      S.shops[id] = x;
      persist();
      close();
      toast(t('shopSaved'));
      sync();
      if (init.id) viewShop(id); else go('s/' + encodeURIComponent(id));
    });
  }

  // ------------------------------------------------------------------ settings
  function viewSettings() {
    S.view = 'settings';
    var standalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone;
    var ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    var install = '';
    if (!standalone && S.installEvt) install = '<div class="card"><div class="set-row"><span class="k">' + h(t('install')) + '</span><button class="btn primary" data-act="install">' + h(t('installBtn')) + '</button></div></div>';
    else if (!standalone && ios) install = '<div class="card"><b>' + h(t('install')) + '</b><p class="small muted" style="margin:4px 0 0">' + h(t('installIos')) + '</p></div>';
    var pool = S.pool.length ? S.pool[0] + (S.pool.length > 1 ? ' … ' + S.pool[S.pool.length - 1] : '') + '  (' + S.pool.length + ')' : '0';
    render(topbar(t('settings'), S.me.name) + '<main>' +
      '<div class="card"><label class="f"><span>' + h(t('yourName')) + '</span><div class="row"><input class="in" id="st-name" maxlength="40" value="' + h(S.me.name) + '">' +
      '<button class="btn" style="flex:none" data-act="setname">' + h(t('saveBtn')) + '</button></div></label>' +
      '<div class="f"><span class="small muted" style="display:block;margin:0 2px 5px;font-weight:600">' + h(t('language')) + '</span>' + langSeg() + '</div></div>' +
      '<div class="card">' +
      '<div class="set-row"><span class="k">' + h(t('lastSync')) + '</span><span class="v num">' + h(when(S.lastSync)) + '</span></div>' +
      '<div class="set-row"><span class="k">' + h(t('unsentCount')) + '</span><span class="v num">' + pending() + '</span></div>' +
      '<div class="set-row"><span class="k">' + h(t('numbersReady')) + '</span><span class="v num inv">' + h(pool) + '</span></div>' +
      '<button class="btn block" style="margin-top:8px" data-act="syncnow">' + ic('sync') + h(t('syncNow')) + '</button></div>' +
      install +
      (CAT.sheet ? '<a class="btn block" style="margin-top:10px" href="' + h(CAT.sheet) + '" target="_blank" rel="noopener">' + ic('sheet') + h(t('openSheet')) + '</a>' : '') +
      '<button class="btn danger block" style="margin-top:10px" data-act="signout">' + h(t('signOut')) + '</button>' +
      '<p class="small muted" style="text-align:center;margin-top:18px">Taj Orders · ' + h(t('version')) + ' ' + h(CAT.version || 'dev') + '</p>' +
      '</main>' + nav('settings'));
  }

  // ------------------------------------------------------------------ taps
  var ACT = {
    back: function (el) {
      var to = el.getAttribute('data-to');
      if (/^new\//.test(to)) go(to, true); else back(to);
    },
    home: function () { go('', true); },
    goto: function (el) { go(el.getAttribute('data-to'), true); },
    syncnow: function () {
      if (!navigator.onLine) { toast(t('offline')); return; }
      sync({ full: S.view === 'settings' });
    },
    lang: function (el) {
      lang = el.getAttribute('data-v') === 'en' ? 'en' : 'ps';
      store(K.lang, lang);
      applyLang();
      route();
    },
    start: function (el) {
      var name = clean(document.getElementById('su-name').value, 40);
      var pin = document.getElementById('su-pin').value.trim();
      var err = document.getElementById('su-err');
      err.textContent = '';
      if (!name) { err.textContent = t('needYourName'); return; }
      if (!pin) { err.textContent = t('wrongPin'); return; }
      if (!API) { err.textContent = t('noApi'); return; }
      if (!navigator.onLine) { err.textContent = t('needNet'); return; }
      el.disabled = true;
      el.textContent = t('checking');
      post({ pin: pin, action: 'pull', since: '' }).then(function (res) {
        if (!res || !res.ok) { err.textContent = errText(res); return false; }
        S.me = { name: name, pin: pin };
        store(K.me, S.me);
        store(K.lastName, name);
        S.err = '';
        mergePull(res, true);
        persist();
        return true;
      }, function () { err.textContent = t('serverErr'); return false; }).then(function (ok) {
        el.disabled = false;
        el.textContent = t('start');
        if (ok) { go('', true); sync(); }
      });
    },
    repin: function () { go('setup'); },
    filt: function (el) {
      var k = el.getAttribute('data-k'), v = el.getAttribute('data-v');
      S.filt[k] = v;
      // "not paid" / "not delivered" are about old orders too
      if (k === 'st' && v !== 'all') S.filt.when = 'all';
      saveFilt();
      viewHome();
    },
    showall: function () {
      S.filt.when = 'all'; S.filt.q = ''; S.filt.st = 'all';
      saveFilt();
      viewHome();
    },
    'new': function () {
      if (!draftHasContent(S.draft)) { S.draft = newDraft(); saveDraft(); }
      S.mq = '';
      go('new/' + (S.draft.step || 1));
    },
    resume: function () { S.mq = ''; go('new/' + (S.draft.step || 1)); },
    discard: function () {
      ask(t('confirmDiscard'), t('discard'), true).then(function (yes) {
        if (!yes) return;
        S.draft = null; saveDraft(); viewHome();
      });
    },
    pickm: function (el) {
      var m = findMarket(el.getAttribute('data-name'));
      if (!m) return;
      S.draft.customer = { name: m.name, phone: m.phone, address: m.address };
      saveDraft();
      go('new/2', true);
    },
    addm: function (el) {
      marketForm({ name: el.getAttribute('data-name') }, false, function (c) {
        S.draft.customer = c;
        saveDraft();
        go('new/2', true);
      });
    },
    addm2: function () {
      marketForm({}, false, function (c) { toast(t('marketSaved')); go('m/' + encodeURIComponent(c.name)); });
    },
    editm: function () {
      var m = findMarket(S.cur);
      if (!m) return;
      marketForm(m, true, function () { toast(t('marketSaved')); viewMarket(m.name); });
    },
    newfor: function () {
      var m = findMarket(S.cur);
      if (!m) return;
      var start = function () {
        S.draft = newDraft({ name: m.name, phone: m.phone, address: m.address });
        saveDraft();
        go('new/2');
      };
      if (draftHasContent(S.draft)) {
        ask(t('confirmDiscard'), t('discard'), true).then(function (yes) { if (yes) start(); });
      } else start();
    },
    wnext: function () {
      var d = S.draft;
      if (d.step === 1 && !d.customer.name) return toast(t('needName'));
      if (d.step === 2) {
        var n = draftLines(d).length, e = document.getElementById('werr');
        var m = !n ? t('needItems') : n > MAX_LINES ? t('tooMany') : '';
        if (m) { if (e) e.textContent = m; return toast(m); }
      }
      go('new/' + (d.step + 1), true);
    },
    wsave: function () { saveFromDraft(); },
    inc: function (el) { stepQty(el.getAttribute('data-id'), 1); },
    dec: function (el) { stepQty(el.getAttribute('data-id'), -1); },
    more: function (el) {
      var id = el.getAttribute('data-id'), d = S.draft;
      d.open = d.open || {};
      d.open[id] = !d.open[id];
      saveDraft();
      var p = products(d).filter(function (x) { return x.id === id; })[0];
      var card = document.getElementById('pc-' + id);
      if (p && card) card.outerHTML = productCard(d, p);
    },
    chip: function (el) {
      var g = el.getAttribute('data-g'), v = el.getAttribute('data-v');
      if (g === 'pay') S.draft.payment = v; else S.draft.terms = v;
      saveDraft();
      Array.prototype.forEach.call(el.parentNode.children, function (c) { c.classList.toggle('on', c === el); });
    },
    share: function (el) { var o = S.orders[S.cur]; if (o) share(el.getAttribute('data-kind'), o); },
    print: function () { var o = S.orders[S.cur]; if (o) doPrint(o); },
    edit: function () {
      var o = S.orders[S.cur];
      if (!o) return;
      var start = function () {
        S.draft = draftFromOrder(o);
        S.draft.from = 'order';
        saveDraft();
        go('new/2');
      };
      if (draftHasContent(S.draft) && S.draft.editing !== o.number) {
        ask(t('confirmDiscard'), t('discard'), true).then(function (yes) { if (yes) start(); });
      } else if (S.draft && S.draft.editing === o.number) { S.draft.from = 'order'; go('new/' + (S.draft.step || 2)); }
      else start();
    },
    pay: function () { payDialog(S.cur); },
    deliver: function () {
      var num = S.cur, o = S.orders[num];
      if (!o) return;
      changeOrder(num, function (x) { x.delivered = stampNow(); }, t('markedDelivered'));
      // handing the goods over is when the money usually comes
      if (!o.payment) payDialog(num);
    },
    undeliver: function () { changeOrder(S.cur, function (o) { o.delivered = ''; }, t('unmarkedDelivered')); },
    again: function () {
      var o = S.orders[S.cur];
      if (!o) return;
      var start = function () {
        var d = draftFromOrder(o);
        d.editing = ''; d.from = ''; d.payment = ''; d.discount = ''; d.notes = ''; d.date = mdy(new Date());
        S.draft = d;
        saveDraft();
        go('new/2');
        toast(t('againFrom', o.number));
      };
      if (draftHasContent(S.draft)) {
        ask(t('confirmDiscard'), t('discard'), true).then(function (yes) { if (yes) start(); });
      } else start();
    },
    del: function () {
      var num = S.cur, o = S.orders[num];
      if (!o) return;
      ask(t('confirmDelete', num), t('deleteBtn'), true).then(function (yes) {
        if (!yes || !S.orders[num]) return;
        if (!deleting(num)) S.delQ.push({ number: num, order: wire(o) });
        dropOrder(num);
        persist();
        toast(t('deleted'));
        back('');
        sync();
      });
    },
    'void': function () {
      ask(t('confirmVoid'), t('voidBtn'), true).then(function (yes) {
        if (yes) changeOrder(S.cur, function (o) { o.status = 'Void'; o.printed = ''; }, t('voided'));
      });
    },
    restore: function () { changeOrder(S.cur, function (o) { o.status = ''; o.printed = ''; }, t('restored')); },
    setname: function () {
      var v = clean(document.getElementById('st-name').value, 40);
      if (!v) return toast(t('needYourName'));
      S.me.name = v;
      store(K.me, S.me);
      store(K.lastName, v);
      toast(t('nameSaved'));
      viewSettings();
    },
    install: function () {
      if (!S.installEvt) return;
      S.installEvt.prompt();
      S.installEvt = null;
    },
    // ---- visits
    went: function (el) { var s = shopById(el.getAttribute('data-id')); if (s) wentTo(s); },
    vf: function (el) {
      var k = el.getAttribute('data-k'), v = el.getAttribute('data-v');
      S.vf[k] = v;
      saveVf();
      paintVisits();
      if (k === 'sort' && v === 'near') locate(paintVisits);
    },
    vgrp: function (el) {
      var g = el.getAttribute('data-g');
      if (S.vf.open[g]) delete S.vf.open[g]; else S.vf.open[g] = 1;
      saveVf();
      paintVisits();
      var b = document.querySelector('.ghead[data-g="' + g + '"]');
      if (b && S.vf.open[g]) {      // bring the opened heading to the top when it sits low on the screen
        var r = b.getBoundingClientRect();
        if (r.top > window.innerHeight * 0.6) b.scrollIntoView({ block: 'start', behavior: 'smooth' });
      }
    },
    vgrpall: function (el) {
      var open = el.getAttribute('data-v') === '1';
      S.vf.open = {};
      if (open) decorate().forEach(function (x) { S.vf.open[groupOf(x)] = 1; });
      saveVf();
      paintVisits();
    },
    vall: function () {
      S.vf.cat = ''; S.vf.zone = ''; S.vf.st = 'all'; S.vf.q = '';
      saveVf();
      var q = document.getElementById('vq');
      if (q) q.value = '';
      paintVisits();
    },
    addshop: function () { shopForm(); },
    editshop: function () { var s = S.shops[S.cur]; if (s) shopForm(s); },
    rmshop: function () {
      ask(t('confirmRemoveShop'), t('removeShop'), true).then(function (yes) {
        var s = S.shops[S.cur];
        if (!yes || !s) return;
        s.removed = true;
        s._dirty = true;
        s._rev = (s._rev || 0) + 1;
        persist();
        sync();
        toast(t('shopRemoved'));
        back('visits');
      });
    },
    editv: function (el) { var v = S.visits[el.getAttribute('data-id')]; if (v) visitSheet(v.id, shopById(v.shop)); },
    shoporder: function () { var s = shopById(S.cur); if (s) startOrderFor(s); },
    signout: function () {
      var n = pending();
      if (n) return toast(t('cantSignOut', n));
      ask(t('confirmSignOut'), t('signOut'), true).then(function (yes) {
        if (!yes) return;
        [K.me, K.orders, K.pool, K.customers, K.since, K.full, K.last, K.draft, K.printq, K.delq, K.visits, K.shops, K.vf].forEach(function (k) { store(k, null); });
        S.me = null; S.orders = {}; S.pool = []; S.customers = []; S.since = ''; S.fullAt = 0; S.lastSync = 0; S.draft = null; S.printQ = []; S.delQ = [];
        S.visits = {}; S.shops = {}; S.vf = { cat: '', zone: '', st: 'all', sort: 'area', open: {}, v: 2, q: '' }; S.here = null;
        S.err = '';
        go('', true);
      });
    }
  };
  function stepQty(id, by) {
    var d = S.draft;
    var v = Math.max(0, round2(n2(d.qty[id]) + by));
    if (v) d.qty[id] = v; else delete d.qty[id];
    saveDraft();
    paintProduct(id);
  }

  $app.addEventListener('click', function (e) {
    var a = e.target.closest('a[data-tab]');
    if (a) { e.preventDefault(); go(a.getAttribute('data-tab'), true); return; }
    var l = e.target.closest('a[href^="#/"]');
    if (l) { e.preventDefault(); go(l.getAttribute('href').slice(2)); return; }
    var el = e.target.closest('[data-act]');
    if (!el || !$app.contains(el) || el.disabled) return;
    var fn = ACT[el.getAttribute('data-act')];
    if (fn) { e.preventDefault(); fn(el, e); }
  });
  $app.addEventListener('input', function (e) {
    var el = e.target, k = el.getAttribute && el.getAttribute('data-in');
    if (!k) return;
    var d = S.draft, id = el.getAttribute('data-id');
    if (k === 'q') { S.filt.q = el.value; paintHome(); return; }
    if (k === 'vq') { S.vf.q = el.value; paintVisits(); return; }
    if (k === 'vzone') return;      // handled on 'change'
    if (k === 'mq') { S.mq = el.value; document.getElementById('mlist').innerHTML = marketRows(d, el.value); return; }
    if (k === 'mq2') { document.getElementById('mlist2').innerHTML = marketCards(marketIndex(), el.value); return; }
    if (!d) return;
    if (k === 'qty') {
      if (el.value === '' || !(n2(el.value) > 0)) delete d.qty[id]; else d.qty[id] = n2(el.value);
      saveDraft(); paintProduct(id, true); return;
    }
    if (k === 'price' || k === 'lb') {
      var p = products(d).filter(function (x) { return x.id === id; })[0];
      var v = n2(el.value);
      if (el.value === '' || !(v >= 0) || (k === 'lb' && !(v > 0)) || v === (k === 'price' ? p.price : p.lb)) delete d[k][id]; else d[k][id] = v;
      saveDraft(); paintProduct(id, true); return;
    }
    if (k === 'discount') { d.discount = el.value; saveDraft(); paintReview(); return; }
    if (k === 'notes') { d.notes = el.value; saveDraft(); return; }
    if (k === 'date') { var dt = fromIso(el.value); if (dt) { d.date = dt; saveDraft(); } return; }
  });
  $app.addEventListener('change', function (e) {
    var el = e.target;
    if (el.getAttribute && el.getAttribute('data-in') === 'vzone') { S.vf.zone = el.value; saveVf(); paintVisits(); }
  });
  $app.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter') return;
    if (e.target.id === 'vq') { e.preventDefault(); e.target.blur(); return; }
    if (e.target.id === 'su-pin' || e.target.id === 'su-name') { e.preventDefault(); var b = document.querySelector('[data-act="start"]'); if (b) b.click(); }
    if (e.target.getAttribute('data-in') === 'qty') e.target.blur();
  });

  // ------------------------------------------------------------------ start
  window.addEventListener('popstate', route);
  window.addEventListener('online', function () { paintSync(); sync(); });
  window.addEventListener('offline', paintSync);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden || reloadIfNew()) return;
    askUpdate();
    if (S.me && Date.now() - S.lastSync > 20000) sync();
  });
  setInterval(function () { if (!document.hidden && S.me && navigator.onLine) sync(); }, 90000);
  // "went 5 minutes ago" keeps counting while the page stays open
  setInterval(function () {
    if (document.hidden) return;
    Array.prototype.forEach.call(document.querySelectorAll('[data-ago]'), function (el) { el.textContent = ago(el.getAttribute('data-ago')); });
  }, 60000);
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); S.installEvt = e; });
  window.addEventListener('storage', function (e) {
    // the app open in two tabs: keep them the same
    if (e.key === K.orders) { S.orders = load(K.orders, {}); refresh(); }
    if (e.key === K.pool) S.pool = load(K.pool, []);
    if (e.key === K.delq) S.delQ = load(K.delq, []);
    if (e.key === K.visits) { S.visits = load(K.visits, {}); refresh(); }
    if (e.key === K.shops) { S.shops = load(K.shops, {}); refresh(); }
  });

  applyLang();
  if (!history.state) history.replaceState({ d: 0 }, '', location.hash || '#/');
  INV.ready().catch(function () {});
  route();
  if (S.me) sync();
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    UPD.sw = navigator.serviceWorker.controller;          // none on the very first visit of a phone
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (!UPD.sw) { UPD.sw = navigator.serviceWorker.controller; return; }   // that first one brings nothing new
      reloadIfNew();
    });
    // a new helper asks each open page whether it takes new versions by itself; this one does (reloadIfNew),
    // so the helper leaves it alone - pages that do not answer (older apps) are started again by the helper
    navigator.serviceWorker.addEventListener('message', function (e) {
      if (e.data && e.data.type === 'taj-new' && e.ports && e.ports[0]) e.ports[0].postMessage('mine');
    });
    if (navigator.serviceWorker.startMessages) navigator.serviceWorker.startMessages();
    navigator.serviceWorker.register('sw.js').then(function (reg) { UPD.reg = reg; }).catch(function () {});
  }
  window.TajApp = { state: S, sync: sync, version: CAT.version };   // for tests
})();
