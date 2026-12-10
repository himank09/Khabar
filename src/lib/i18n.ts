export interface Lang { code: string; name: string; native: string; dir: "ltr" | "rtl"; speech: string }

/** Indian languages first, then world languages. Each is shown in its own script. */
export const LANGS: Lang[] = [
  { code: "en", name: "English", native: "English", dir: "ltr", speech: "en-IN" },
  { code: "hi", name: "Hindi", native: "हिन्दी", dir: "ltr", speech: "hi-IN" },
  { code: "bn", name: "Bengali", native: "বাংলা", dir: "ltr", speech: "bn-IN" },
  { code: "mr", name: "Marathi", native: "मराठी", dir: "ltr", speech: "mr-IN" },
  { code: "ta", name: "Tamil", native: "தமிழ்", dir: "ltr", speech: "ta-IN" },
  { code: "te", name: "Telugu", native: "తెలుగు", dir: "ltr", speech: "te-IN" },
  { code: "gu", name: "Gujarati", native: "ગુજરાતી", dir: "ltr", speech: "gu-IN" },
  { code: "kn", name: "Kannada", native: "ಕನ್ನಡ", dir: "ltr", speech: "kn-IN" },
  { code: "ml", name: "Malayalam", native: "മലയാളം", dir: "ltr", speech: "ml-IN" },
  { code: "pa", name: "Punjabi", native: "ਪੰਜਾਬੀ", dir: "ltr", speech: "pa-IN" },
  { code: "ur", name: "Urdu", native: "اردو", dir: "rtl", speech: "ur-PK" },
  { code: "es", name: "Spanish", native: "Español", dir: "ltr", speech: "es-ES" },
  { code: "fr", name: "French", native: "Français", dir: "ltr", speech: "fr-FR" },
  { code: "de", name: "German", native: "Deutsch", dir: "ltr", speech: "de-DE" },
  { code: "ar", name: "Arabic", native: "العربية", dir: "rtl", speech: "ar-SA" },
  { code: "zh", name: "Chinese", native: "中文", dir: "ltr", speech: "zh-CN" },
  { code: "ja", name: "Japanese", native: "日本語", dir: "ltr", speech: "ja-JP" },
];

export const langOf = (code?: string | null) => LANGS.find((l) => l.code === code) ?? LANGS[0];

export type Dict = Record<string, string>;

export const EN: Dict = {
  tagline: "News, deduplicated · every claim linked",
  sections: "Sections",
  seeAll: "See all",
  "tab.Top": "Top stories", "tab.For you": "For you", "tab.Near you": "Near you", "tab.India": "India", "tab.World": "World",
  "tab.Politics": "Politics", "tab.Business": "Business", "tab.Tech": "Tech", "tab.Sports": "Sports",
  "tab.Entertainment": "Entertainment", "tab.Science": "Science", "tab.Health": "Health",
  today: "Today,", inOneLine: "in one line.",
  todayFallback: "Every story below is one event, merged from every outlet and X post that covered it, ranked by how much it matters, not by clicks.",
  weather: "Weather", feels: "feels", highLow: "High / Low", humidity: "Humidity", wind: "Wind", uv: "UV index",
  sunrise: "Sunrise", sunset: "Sunset", next12: "Next 12 hours", next5: "Next 5 days", airQuality: "Air quality",
  scores: "Scores", live: "live", final: "Final", fullFeed: "The full feed", rankedBy: "ranked by importance, not clicks",
  readStory: "Read the story", howWorks: "How Khabar works", ask: "Ask", askTheNews: "Ask the news", search: "Search stories, people, places",
  listen: "Listen", pause: "Pause", resume: "Resume", stop: "Stop", speed: "Speed", briefing: "Listen to the top stories",
  whatWeKnow: "What we know", stillUnclear: "Still unclear", whyItMatters: "Why it matters", standard: "Standard", eli5: "Explain like I'm 12",
  timeline: "Timeline of coverage", verification: "Verification", coverage: "Coverage", readAt: "Read at", related: "Related",
  askFollowUp: "Ask a follow-up", plainHeadline: "Plain headline", originalHeadline: "Original headline", allStories: "All stories",
  developing: "Developing", mostRead: "Most read today", language: "Language", accessibility: "Accessibility",
  textSize: "Text size", highContrast: "High contrast", dyslexiaFont: "Easy-read font", reduceMotion: "Reduce motion",
  lineSpacing: "Wider line spacing", simpleLanguage: "Simple language", skip: "Skip to content", reset: "Reset",
  translating: "Translating…", aiNote: "Summary written by AI from the reports below. Check the sources for anything important.",
  newStories: "new stories", stories: "stories",
  searchPlace: "Search any city in the world", useLocation: "Use my location", recentPlaces: "Recent places", rainChance: "Rain chance",
  noPlaces: "No places found", loading: "Loading…", weatherFor: "Weather for", now: "Now",
  special: "What's special today", events: "Events", births: "Born today", observances: "Observances", surprise: "Surprise me",
  readOnWiki: "Read on Wikipedia", close: "Close", onThisDay: "On this day",
  "trust.verified": "Verified", "trust.likely_true": "Likely true", "trust.developing": "Developing", "trust.unverified": "Unverified",
  "trust.disputed": "Disputed", "trust.likely_false": "Likely false", "trust.false": "False", "trust.onlyOnX": "Only on X", "trust.single": "Single source",
  whyRating: "Why this rating", trustScore: "Trust score out of 100", confidence: "confidence", claimsChecked: "Claims checked across reports",
  factChecks: "Related fact-checks", howVerify: "How Khabar verifies news", translatedBy: "Translated by AI", showOriginal: "Show original",
  uvLow: "Low", uvModerate: "Moderate", uvHigh: "High", uvVeryHigh: "Very high", uvExtreme: "Extreme",
};

export const HI: Dict = {
  tagline: "एक ख़बर, एक कार्ड · हर दावे का स्रोत",
  sections: "विभाग",
  seeAll: "सभी देखें",
  "tab.Top": "मुख्य ख़बरें", "tab.For you": "आपके लिए", "tab.Near you": "आपके पास", "tab.India": "भारत", "tab.World": "दुनिया",
  "tab.Politics": "राजनीति", "tab.Business": "कारोबार", "tab.Tech": "तकनीक", "tab.Sports": "खेल",
  "tab.Entertainment": "मनोरंजन", "tab.Science": "विज्ञान", "tab.Health": "सेहत",
  today: "आज,", inOneLine: "एक पंक्ति में।",
  todayFallback: "नीचे हर कहानी एक घटना है, जिसे हर अख़बार और X पोस्ट से जोड़कर बनाया गया है, और क्लिक नहीं, महत्व के हिसाब से क्रम दिया गया है।",
  weather: "मौसम", feels: "महसूस", highLow: "अधिकतम / न्यूनतम", humidity: "नमी", wind: "हवा", uv: "यूवी सूचकांक",
  sunrise: "सूर्योदय", sunset: "सूर्यास्त", next12: "अगले 12 घंटे", next5: "अगले 5 दिन", airQuality: "हवा की गुणवत्ता",
  scores: "स्कोर", live: "लाइव", final: "समाप्त", fullFeed: "पूरी फ़ीड", rankedBy: "क्लिक नहीं, महत्व के हिसाब से",
  readStory: "पूरी ख़बर पढ़ें", howWorks: "ख़बर कैसे काम करता है", ask: "पूछें", askTheNews: "ख़बरों से पूछें", search: "ख़बरें, लोग, जगहें खोजें",
  listen: "सुनें", pause: "रोकें", resume: "फिर चलाएँ", stop: "बंद करें", speed: "गति", briefing: "मुख्य ख़बरें सुनें",
  whatWeKnow: "हम क्या जानते हैं", stillUnclear: "अभी साफ़ नहीं", whyItMatters: "यह क्यों अहम है", standard: "सामान्य", eli5: "आसान भाषा में",
  timeline: "कवरेज की समय-रेखा", verification: "पुष्टि", coverage: "कवरेज", readAt: "यहाँ पढ़ें:", related: "संबंधित",
  askFollowUp: "आगे सवाल पूछें", plainHeadline: "सीधी सुर्ख़ी", originalHeadline: "मूल सुर्ख़ी", allStories: "सभी ख़बरें",
  developing: "ताज़ा घटनाक्रम", mostRead: "आज सबसे ज़्यादा पढ़ी गई", language: "भाषा", accessibility: "सुलभता",
  textSize: "अक्षर का आकार", highContrast: "हाई कॉन्ट्रास्ट", dyslexiaFont: "पढ़ने में आसान फ़ॉन्ट", reduceMotion: "एनिमेशन कम करें",
  lineSpacing: "पंक्तियों में ज़्यादा जगह", simpleLanguage: "आसान भाषा", skip: "सीधे सामग्री पर जाएँ", reset: "रीसेट",
  translating: "अनुवाद हो रहा है…", aiNote: "यह सारांश AI ने नीचे दी गई रिपोर्टों से लिखा है। ज़रूरी बातों के लिए स्रोत ज़रूर देखें।",
  newStories: "नई ख़बरें", stories: "ख़बरें",
  searchPlace: "दुनिया का कोई भी शहर खोजें", useLocation: "मेरी लोकेशन", recentPlaces: "हाल की जगहें", rainChance: "बारिश की संभावना",
  noPlaces: "कोई जगह नहीं मिली", loading: "लोड हो रहा है…", weatherFor: "मौसम:", now: "अभी",
  special: "आज ख़ास क्या है", events: "घटनाएँ", births: "आज जन्मे", observances: "दिवस", surprise: "कुछ भी दिखाओ",
  readOnWiki: "विकिपीडिया पर पढ़ें", close: "बंद करें", onThisDay: "इतिहास में आज",
  "trust.verified": "पुष्ट", "trust.likely_true": "संभवतः सही", "trust.developing": "विकसित हो रही", "trust.unverified": "अपुष्ट",
  "trust.disputed": "विवादित", "trust.likely_false": "संभवतः ग़लत", "trust.false": "ग़लत", "trust.onlyOnX": "सिर्फ़ X पर", "trust.single": "एक ही स्रोत",
  whyRating: "यह रेटिंग क्यों", trustScore: "भरोसा स्कोर (100 में से)", confidence: "विश्वास", claimsChecked: "रिपोर्टों में जाँचे गए दावे",
  factChecks: "संबंधित फ़ैक्ट-चेक", howVerify: "ख़बर ख़बरों की पुष्टि कैसे करता है", translatedBy: "AI द्वारा अनुवादित", showOriginal: "मूल देखें",
  uvLow: "कम", uvModerate: "मध्यम", uvHigh: "ज़्यादा", uvVeryHigh: "बहुत ज़्यादा", uvExtreme: "अत्यधिक",
};

export function makeT(dict: Dict) {
  return (k: string) => dict[k] ?? EN[k] ?? k;
}
