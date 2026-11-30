/* GN Care UI language: English, Telugu (తెలుగు), Hindi (हिन्दी). Core navigation and shop labels only.
   Missing keys fall back to English, so nothing breaks while more strings are added. */
(function (g) {
  var D = {
    te: {
      'Home': 'హోమ్', 'Routine': 'రొటీన్', 'Face Scan': 'ఫేస్ స్కాన్', 'Face scan': 'ఫేస్ స్కాన్', 'Shop': 'షాప్', 'Deals': 'డీల్స్',
      'Today': 'ఈరోజు', 'Scan': 'స్కాన్', 'Shelf': 'షెల్ఫ్', 'Timer': 'టైమర్', 'Shelf & ₹': 'షెల్ఫ్ & ₹', 'Coach': 'కోచ్', 'More': 'మరిన్ని',
      'Good morning': 'శుభోదయం', 'Good afternoon': 'శుభ మధ్యాహ్నం', 'Good evening': 'శుభ సాయంత్రం',
      'Any price': 'ఏ ధరైనా', 'Under ₹199': '₹199 లోపు', 'Under ₹299': '₹299 లోపు', 'Under ₹499': '₹499 లోపు',
      'Any concern': 'ఏ సమస్యైనా', 'Live Flipkart price only': 'ప్రస్తుత Flipkart ధర మాత్రమే',
      'Concern filters are a shopping guide, not medical advice.': 'ఈ ఫిల్టర్లు షాపింగ్ గైడ్ మాత్రమే, వైద్య సలహా కాదు.',
      'Language': 'భాష', 'Pick the app language.': 'యాప్ భాషను ఎంచుకోండి.'
    },
    hi: {
      'Home': 'होम', 'Routine': 'रूटीन', 'Face Scan': 'फेस स्कैन', 'Face scan': 'फेस स्कैन', 'Shop': 'शॉप', 'Deals': 'डील्स',
      'Today': 'आज', 'Scan': 'स्कैन', 'Shelf': 'शेल्फ़', 'Timer': 'टाइमर', 'Shelf & ₹': 'शेल्फ़ & ₹', 'Coach': 'कोच', 'More': 'और',
      'Good morning': 'सुप्रभात', 'Good afternoon': 'नमस्कार', 'Good evening': 'शुभ संध्या',
      'Any price': 'कोई भी कीमत', 'Under ₹199': '₹199 से कम', 'Under ₹299': '₹299 से कम', 'Under ₹499': '₹499 से कम',
      'Any concern': 'कोई भी समस्या', 'Live Flipkart price only': 'सिर्फ़ मौजूदा Flipkart कीमत',
      'Concern filters are a shopping guide, not medical advice.': 'ये फ़िल्टर सिर्फ़ शॉपिंग गाइड हैं, चिकित्सा सलाह नहीं।',
      'Language': 'भाषा', 'Pick the app language.': 'ऐप की भाषा चुनें।'
    }
  };
  var KEY = 'gn-ui-lang', cur = 'en';
  try { var s = localStorage.getItem(KEY); if (s === 'te' || s === 'hi') cur = s; } catch (e) {}
  g.GNI18n = {
    LANGS: [['en', 'English'], ['te', 'తెలుగు'], ['hi', 'हिन्दी']],
    get: function () { return cur; },
    set: function (l) {
      cur = (l === 'te' || l === 'hi') ? l : 'en';
      try { localStorage.setItem(KEY, cur); } catch (e) {}
      try { document.documentElement.lang = cur; } catch (e) {}
    },
    t: function (k) { return (D[cur] && D[cur][k]) || k; },
    _dict: D
  };
  try { document.documentElement.lang = cur; } catch (e) {}
})(window);
