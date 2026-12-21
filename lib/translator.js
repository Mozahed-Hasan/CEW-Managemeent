/**
 * Smart translator & transliterator for CEW accounting exports.
 * Translates English to Bengali and transliterates Banglish / Phonetic English to Bengali script.
 */

// Comprehensive business terminology map for instant, flawless translation
export const BN_TERMS = {
  // Expense Categories
  "General": "সাধারণ খরচ",
  "Bank Deposit": "ব্যাংক জমা (ফান্ড ট্রান্সফার)",
  "Supplier Payment (Raw Materials)": "সাপ্লায়ার পেমেন্ট (কাঁচামাল)",
  "Carrying Charge (In)": "পরিবহন খরচ (মালামাল আনা)",
  "Carrying Charge (Out)": "পরিবহন খরচ (ডেলিভারি)",
  "Company Own Withdrawal": "কোম্পানির নিজস্ব উত্তোলন",
  "Debt Payment": "ঋণ / দেনা পরিশোধ",
  "Company Bank Deposit": "কোম্পানি ব্যাংক জমা",
  "Farm": "খামার খরচ",
  "Salary": "স্টাফ বেতন",
  "Overtime": "ওভারটাইম",
  "Fuel": "জ্বালানী / তেল",
  "Hardware": "হার্ডওয়্যার সামগ্রী",
  "Repairing Materials": "মেরামত সামগ্রী",
  "Mechanic Fee": "মেকানিক বিল",
  "Bazar": "বাজার খরচ",
  "Others": "অন্যান্য খরচ",
  "Other": "অন্যান্য খরচ",

  // Banks & Deposit Terms
  "IFIC Bank": "আইএফআইসি ব্যাংক",
  "IFIC": "আইএফআইসি",
  "Dutch-Bangla Bank (DBBL)": "ডাচ-বাংলা ব্যাংক",
  "Dutch-Bangla Bank": "ডাচ-বাংলা ব্যাংক",
  "DBBL": "ডাচ-বাংলা ব্যাংক",
  "The City Bank": "সিটি ব্যাংক",
  "City Bank": "সিটি ব্যাংক",
  "Southeast Bank": "সাউথইস্ট ব্যাংক",
  "United Commercial Bank (UCB)": "ইউসিবি ব্যাংক",
  "UCB": "ইউসিবি ব্যাংক",
  "Bank Deposit - IFIC Bank": "ব্যাংক জমা - আইএফআইসি ব্যাংক",
  "Bank Deposit - bKash": "ব্যাংক জমা - বিকাশ",
  "Bank Deposit - Nagad": "ব্যাংক জমা - নগদ",
  "Bank Deposit - Dutch-Bangla Bank (DBBL)": "ব্যাংক জমা - ডাচ-বাংলা ব্যাংক",
  "Bank Deposit - The City Bank": "ব্যাংক জমা - সিটি ব্যাংক",
  "Bank Deposit - Southeast Bank": "ব্যাংক জমা - সাউথইস্ট ব্যাংক",
  "Bank Deposit - United Commercial Bank (UCB)": "ব্যাংক জমা - ইউসিবি ব্যাংক",
  "Deposit": "জমা",

  // Payment Methods
  "Cash": "নগদ",
  "Bank": "ব্যাংক ট্রান্সফার",
  "bKash": "বিকাশ",
  "Nagad": "নগদ (মোবাইল ব্যাংকিং)",
  "Rocket": "রকেট",
  "Cheque": "চেক",

  // Status & Financial Terms
  "DUE": "বাকি",
  "Due": "বাকি",
  "due": "বাকি",
  "ADVANCE": "অগ্রিম",
  "Advance": "অগ্রিম",
  "advance": "অগ্রিম",
  "SETTLED": "পরিশোধিত",
  "Settled": "পরিশোধিত",
  "settled": "পরিশোধিত",
  "PAID": "পরিশোধ",
  "Paid": "পরিশোধ",
  "paid": "পরিশোধ",
  "NET DUE": "মোট বাকি",
  "NET ADVANCE": "মোট অগ্রিম",

  // English Months in Bengali
  "January": "জানুয়ারি",
  "February": "ফেব্রুয়ারি",
  "March": "মার্চ",
  "April": "এপ্রিল",
  "May": "মে",
  "June": "জুন",
  "July": "জুলাই",
  "August": "আগস্ট",
  "September": "সেপ্টেম্বর",
  "October": "অক্টোবর",
  "November": "নভেম্বর",
  "December": "ডিসেম্বর",
  "Jan": "জানুয়ারি",
  "Feb": "ফেব্রুয়ারি",
  "Mar": "মার্চ",
  "Apr": "এপ্রিল",
  "Jun": "জুন",
  "Jul": "জুলাই",
  "Aug": "আগস্ট",
  "Sep": "সেপ্টেম্বর",
  "Oct": "অক্টোবর",
  "Nov": "নভেম্বর",
  "Dec": "ডিসেম্বর",

  // Days of week
  "Sunday": "রবিবার",
  "Monday": "সোমবার",
  "Tuesday": "মঙ্গলবার",
  "Wednesday": "বুধবার",
  "Thursday": "বৃহস্পতিবার",
  "Friday": "শুক্রবার",
  "Saturday": "শনিবার",
  "Sun": "রবিবার",
  "Mon": "সোমবার",
  "Tue": "মঙ্গলবার",
  "Wed": "বুধবার",
  "Thu": "বৃহস্পতিবার",
  "Fri": "শুক্রবার",
  "Sat": "শনিবার",

  // Known CEW Staff Names (preserves names correctly)
  "Ikram": "ইকরাম",
  "Jony": "জনি",
  "Sohel": "সোহেল",
  "Akter": "আক্তার",
  "Shahim": "শাহিম",
  "Juwel Office": "জুয়েল অফিস",
  "Juwel": "জুয়েল",
  "Ganesh": "গণেশ",
  "Shamim Accounts": "শামীম অ্যাকাউন্টস",
  "Shamim": "শামীম",
  "Sujon": "সুজন",
  "Khala": "খালা",
  "Babu": "বাবু",
  "Rakibul Guard": "রাকিবুল গার্ড",
  "Rakibul": "রাকিবুল",
  "Fajlur Rahman": "ফজলুর রহমান",
  "Ibrahim": "ইব্রাহিম",
  "Aslam": "আসলাম",
  "Kamrul": "কামরুল",
  "Sumon Grill": "সুমন গ্রিল",
  "Sumon": "সুমন",
  "Grill": "গ্রিল",
  "Atik Khamar": "আতিক খামার",
  "Atik": "আতিক",
  "Foyej Mollah": "ফয়েজ মোল্লা",
  "Foyej": "ফয়েজ",
  "Alamgir": "আলমগীর",
  "Liyon Laser": "লিওন লেজার",
  "Liyon": "লিওন",
  "Sohag Khamar": "সোহাগ খামার",
  "Sohag": "সোহাগ",
  "Sourab": "সৌরভ",
  "Employee": "কর্মচারী",
  "Staff": "স্টাফ",
  "Labour": "মজুরি",
  "Labor": "মজুরি",
  "Bonus": "বোনাস",
  "Advance Salary": "অগ্রিম বেতন",

  // Table Headers & Labels
  "SL": "ক্রমিক",
  "Date": "তারিখ",
  "Payment Date": "পরিশোধের তারিখ",
  "Bill Date": "বিলের তারিখ",
  "Bill No": "বিল নং",
  "Customer Name": "গ্রাহকের নাম",
  "Customer ID": "গ্রাহক আইডি",
  "Customer ID & Mobile": "গ্রাহক আইডি ও মোবাইল",
  "Mobile No": "মোবাইল নং",
  "Address": "ঠিকানা",
  "Items Count": "পণ্যের সংখ্যা",
  "Items Breakdown Summary": "পণ্যের বিবরণী",
  "Total Bill (BDT)": "মোট বিল (টাকা)",
  "Payment (BDT)": "জমা / পরিশোধ (টাকা)",
  "Due (BDT)": "বাকি (টাকা)",
  "Advance (BDT)": "অগ্রিম (টাকা)",
  "Due Recieved (BDT)": "বাকি আদায় (টাকা)",
  "Remaining Balance (BDT)": "চলতি ব্যালেন্স (টাকা)",
  "Remarks / Note": "মন্তব্য / নোট",
  "Note / Remarks": "মন্তব্য / নোট",
  "Title": "শিরোনাম / বিবরণ",
  "Category": "ক্যাটাগরি",
  "Method": "পেমেন্ট মাধ্যম",
  "Paid To": "গ্রহীতা / পেয়ী",
  "Amount (BDT)": "টাকার পরিমাণ (টাকা)",
  "Invoices Count": "চালানের সংখ্যা",
  "Total Billed (BDT)": "মোট বিল (টাকা)",
  "Total Paid (BDT)": "মোট পরিশোধ (টাকা)",
  "Net Balance (BDT)": "নীট ব্যালেন্স (টাকা)",
  "Balance Status": "ব্যালেন্স স্ট্যাটাস",
  "Labour (BDT)": "লেবার চার্জ (টাকা)",
  "Transport (BDT)": "পরিবহন খরচ (টাকা)",
  "Discount (BDT)": "ছাড় (টাকা)",
  "Bill Due / Adv (BDT)": "বিলের বাকি/অগ্রিম (টাকা)",
  "Running Balance (BDT)": "চলতি ব্যালেন্স (টাকা)",
  "Status": "স্ট্যাটাস",
  "Month-Year": "মাস-বছর",
  "Employee Name": "কর্মচারীর নাম",
  "Title / Designation": "পদবী / কাজের বিবরণ",
  "Payment Method": "পেমেন্ট মাধ্যম",
  "From Bank / Channel": "প্রেরক ব্যাংক / মাধ্যম",
  "To Bank / Account": "প্রাপক ব্যাংক / অ্যাকাউন্ট",
  "Salary Amount (BDT)": "বেতনের পরিমাণ (টাকা)",
  "TOTAL": "সর্বমোট",
  "Total": "সর্বমোট",
  "Grand Total": "সর্বমোট",
  "GRAND TOTAL": "সর্বমোট",
  "TOTAL ACTUAL EXPENSE": "মোট প্রকৃত খরচ",
  "TOTAL FUND TRANSFER": "মোট ফান্ড ট্রান্সফার",
  "SUMMARY": "সারসংক্ষেপ",
  "Total Actual Business Expense (BDT)": "মোট প্রকৃত ব্যবসায়িক খরচ (টাকা)",
  "Total Fund Transfer / Bank Deposits (BDT)": "মোট ফান্ড ট্রান্সফার / ব্যাংক জমা (টাকা)",
  "Grand Total Outflow (BDT)": "সর্বমোট আউটফ্লো / ব্যয় (টাকা)",
  "Expense From Cash Drawer": "ক্যাশ ড্রয়ার থেকে খরচ",
  "Expense From Bank Account": "ব্যাংক অ্যাকাউন্ট থেকে খরচ",
  "Actual Business Expense Total (BDT)": "প্রকৃত ব্যবসায়িক মোট খরচ (টাকা)",
  "SECTION 1: ACTUAL BUSINESS EXPENSES": "বিভাগ ১: প্রকৃত ব্যবসায়িক খরচসমূহ",
  "SECTION 2: FUND TRANSFER (BANK DEPOSITS)": "বিভাগ ২: ফান্ড ট্রান্সফার (ব্যাংক জমা)",
  "SALARY PAYMENT DISBURSEMENT LEDGER": "স্টাফ বেতন ও মজুরি পরিশোধ খতিয়ান",
  "CUSTOMER INVOICES & PAYMENT ACCOUNT LEDGER": "গ্রাহকের ইনভয়েস ও লেনদেন খতিয়ান",
  "CUSTOMER BALANCES SUMMARY": "গ্রাহকদের ব্যালেন্স সারসংক্ষেপ",
  "OUTSTANDING DUE INVOICES": "বকেয়া / বাকি ইনভয়েস তালিকা",
  "ADVANCE PAYMENT INVOICES": "অগ্রিম পেমেন্ট ইনভয়েস তালিকা",
  "DUE CUSTOMERS SUMMARY": "বকেয়া গ্রাহকদের সারসংক্ষেপ",
  "ADVANCE CUSTOMERS SUMMARY": "অগ্রিম গ্রাহকদের সারসংক্ষেপ",
  "ALL INVOICES MASTER REPORT": "সকল ইনভয়েসের মাস্টার রিপোর্ট",
  "FILTERED INVOICES": "ফিল্টারকৃত ইনভয়েস তালিকা",
  "PAID INVOICES": "পরিশোধিত ইনভয়েসসমূহ"
};

// Comprehensive CEW Banglish vocabulary & common operator typo dictionary
const BANGLISH_WORDS = {
  // Core action & typo variants
  "vara": "ভাড়া",
  "bhaada": "ভাড়া",
  "bhada": "ভাড়া",
  "dokan": "দোকান",
  "dokane": "দোকানে",
  "khoroch": "খরচ",
  "khala": "খালা",
  "babu": "বাবু",
  "karigor": "কারিগর",
  "mojuri": "মজুরি",
  "babod": "বাবদ",
  "babd": "বাবদ",
  "babo": "বাবদ",
  "kena": "কেনা",
  "kina": "কেনা",
  "keba": "কেনা",
  "krna": "কেনা",
  "deya": "দেয়া",
  "keya": "দেয়া",
  "beya": "দেয়া",
  "neya": "নেয়া",
  "nawya": "নেয়া",
  "ana": "আনা",
  "aba": "আনা",
  "nana": "আনা",
  "pathano": "পাঠানো",
  "pathanu": "পাঠানো",
  "pathenu": "পাঠানো",
  "ferot": "ফেরত",
  "aday": "আদায়",
  "rakha": "রাখা",
  "kom": "কম",
  "barti": "বাড়তি",
  "lass": "লেস",
  "less": "লেস",
  "komison": "কমিশন",
  "komishon": "কমিশন",
  "joma": "জমা",
  "jma": "জমা",
  "nogod": "নগদ",
  "nogot": "নগদ",
  "theke": "থেকে",
  "thake": "থেকে",
  "theka": "থেকে",
  "kheke": "থেকে",
  "thaka": "থেকে",
  "madyome": "মাধ্যমে",
  "madyme": "মাধ্যমে",
  "madome": "মাধ্যমে",
  "nikot": "নিকট",
  "jonno": "জন্য",
  "gotokal": "গতকাল",
  "gtkal": "গতকাল",
  "adyo": "অদ্য",
  "tarikh": "তারিখ",
  "nong": "নং",
  "memor": "মেমোর",
  "memo": "মেমো",
  "bajar": "বাজার",
  "bazar": "বাজার",
  "karkhana": "কারখানা",
  "karkhanar": "কারখানার",
  "khamar": "খামার",
  "khamare": "খামারে",
  "khamarer": "খামারের",
  "ghamarer": "খামারের",
  "bar": "বার",
  "jon": "জন",
  "ta": "টা",
  "pis": "পিস",
  "kg": "কেজি",
  "bosta": "বস্তা",
  "jaoya": "যাওয়া",
  "zaoya": "যাওয়া",
  "asa": "আসা",
  "zatayat": "যাতায়াত",
  "kate": "কাটতে",
  "kete": "কাটতে",
  "katte": "কাটতে",
  "khaoya": "খাওয়া",
  "taka": "টাকা",
  "holo": "হলো",
  "beton": "বেতন",
  "gari": "গাড়ি",
  "garir": "গাড়ির",
  "tel": "তেল",
  "mal": "মাল",
  "becha": "বেচা",
  "advance": "অগ্রিম",
  "baki": "বাকি",
  "boshot": "বসত",
  "bill": "বিল",
  "bil": "বিল",
  "office": "অফিস",
  "mistri": "মিস্ত্রি",
  "khabar": "খাবার",
  "nasta": "নাস্তা",
  "bkash": "বিকাশ",
  "bank": "ব্যাংক",

  // Farm & daily items
  "gorur": "গরুর",
  "grur": "গরুর",
  "gorurn": "গরুর",
  "goru": "গরু",
  "basur": "বাছুর",
  "basor": "বাছুর",
  "gavi": "গাভী",
  "gabi": "গাভী",
  "gavir": "গাভীর",
  "ousod": "ওষুধ",
  "ousud": "ওষুধ",
  "oushud": "ওষুধ",
  "oushod": "ওষুধ",
  "vushi": "ভুষি",
  "vusi": "ভুষি",
  "voshi": "ভুষি",
  "bushi": "ভুষি",
  "sailes": "সাইলেজ",
  "siles": "সাইলেজ",
  "fid": "ফিড",
  "kura": "কুড়া",
  "khoil": "খৈল",
  "khol": "খৈল",
  "kher": "খড়",
  "khar": "খড়",
  "kherer": "খড়ের",
  "khod": "খুদ",
  "chola": "ছোলা",
  "chula": "ছোলা",
  "khesari": "খেসারি",
  "musuri": "মসুরী",
  "msuri": "মসুরী",
  "lobon": "লবণ",
  "dud": "দুধ",
  "gobor": "গোবর",
  "koyel": "কয়েল",
  "kyel": "কয়েল",
  "mosar": "মশার",
  "moshar": "মশার",
  "saban": "সাবান",
  "paudar": "পাউডার",
  "pauder": "পাউডার",
  "huil": "হুইল",
  "polithin": "পলিথিন",
  "poli": "পলি",
  "sorisha": "সরিষার",
  "sorishar": "সরিষার",
  "vat": "ভাত",
  "mach": "মাছ",
  "mas": "মাছ",
  "dim": "ডিম",
  "mehoman": "মেহমান",
  "injekson": "ইনজেকশন",
  "injekshon": "ইনজেকশন",
  "cikisa": "চিকিৎসা",
  "doctor": "ডাক্তার",
  "kisti": "কিস্তি",
  "freeze": "ফ্রিজ",
  "frizz": "ফ্রিজ",
  "biddut": "বিদ্যুৎ",
  "sar": "সার",
  "iuriya": "ইউরিয়া",
  "mesin": "মেশিন",
  "pyaket": "প্যাকেট",
  "idurer": "ইঁদুরের",
  "bish": "বিষ",
  "richarge": "রিচার্জ",
  "recharg": "রিচার্জ",
  "mobile": "মোবাইল",
  "sempu": "শ্যাম্পু",
  "kostip": "কসটেপ",
  "harpic": "হারপিক",
  "kobutor": "কবুতর",
  "hash": "হাঁস",
  "haser": "হাঁসের",
  "rosi": "রশি",
  "roshi": "রশি",
  "dram": "ড্রাম",
  "cusni": "চুষনি",
  "myat": "ম্যাট",
  "gadyo": "খাদ্য",
  "khadyo": "খাদ্য",
  "godi": "গদি",
  "prani": "প্রাণী",
  "sheba": "সেবা",
  "sebar": "সেবার",

  // Workshop, transport, banking & names
  "md": "মোঃ",
  "md.": "মোঃ",
  "engineering": "ইঞ্জিনিয়ারিং",
  "textile": "টেক্সটাইল",
  "enterprise": "এন্টারপ্রাইজ",
  "hardware": "হার্ডওয়্যার",
  "traders": "ট্রেডার্স",
  "motors": "মোটরস",
  "steel": "স্টিল",
  "king": "কিং",
  "bhai": "ভাই",
  "vai": "ভাই",
  "store": "স্টোর",
  "market": "মার্কেট",
  "palla": "পাল্লা",
  "plet": "প্লেট",
  "lejar": "লেজার",
  "laser": "লেজার",
  "kating": "কাটিং",
  "scrow": "স্ক্রু",
  "faibar": "ফাইবার",
  "fiber": "ফাইবার",
  "tails": "টাইলস",
  "dolna": "দোলনা",
  "dolnar": "দোলনার",
  "dulnar": "দোলনার",
  "trank": "ট্রাঙ্ক",
  "trunk": "ট্রাঙ্ক",
  "cek": "চেক",
  "scale": "স্কেল",
  "company": "কোম্পানি",
  "saheb": "সাহেব",
  "mama": "মামা",
  "apa": "আপা",
  "mr": "জনাব",
  "courasta": "চৌরাস্তা",
  "uttora": "উত্তরা",
  "joydebpur": "জয়দেবপুর",
  "dhaka": "ঢাকা",
  "hauj": "হাউজ",
  "hause": "হাউজ",
  "house": "হাউজ",
  "nahar": "নাহার",
  "akash": "আকাশ",
  "arafat": "আরাফাত",
  "hannan": "হান্নান",
  "group": "গ্রুপ",
  "fiona": "ফিয়োনা",
  "fiyona": "ফিয়োনা",
  "risord": "রিসোর্ট",
  "gauchiya": "গাউছিয়া",
  "furman": "ফোরম্যান",
  "misinari": "মেশিনারি",
  "sotota": "সততা",
  "kaj": "কাজ",
  "electric": "ইলেকট্রিক",
  "light": "লাইট",
  "battery": "ব্যাটারি",
  "service": "সার্ভিস",
  "charge": "চার্জ",
  "door": "ডোর",
  "window": "উইন্ডো",
  "gate": "গেট",
  "box": "বক্স",
  "single": "সিঙ্গেল",
  "singel": "সিঙ্গেল",
  "metal": "মেটাল",
  "frame": "ফ্রেম",
  "almari": "আলমারি",
  "railling": "রেলিং",
  "channel": "চ্যানেল",
  "sheet": "সিট",
  "design": "ডিজাইন",
  "profile": "প্রোফাইল",
  "tin": "টিন",
  "cork": "কর্ক",
  "insulation": "ইনসুলেশন",
  "transport": "ট্রান্সপোর্ট",
  "enterpriz": "এন্টারপ্রাইজ",
  "tradars": "ট্রেডার্স",
  "trening": "ট্রেডিং",
  "hachan": "হাসান",
  "jsim": "জসিম",
  "njrul": "নজরুল",
  "rbiul": "রবিউল",
  "helel": "হেলাল",
  "sumn": "সুমন",
  "rayhand": "রায়হান",
  "voiya": "ভূঁইয়া",
  "mymnsingh": "ময়মনসিংহ",
  "mohammdiya": "মোহাম্মদিয়া",
  "ific": "আইএফআইসি",
  "dbbl": "ডাচ-বাংলা",
  "ucb": "ইউসিবি",
  "deposit": "জমা",
  "jnno": "জন্য",
  "basar": "বাসার",
  "jolpai": "জলপাই",
  "corkseet": "কর্কশীট",
  "corksheet": "কর্কশীট",
  "rong": "রং",
  "kerosin": "কেরোসিন",
  "kobutorer": "কবুতরের",
  "agor": "আগর",
  "bati": "বাতি",
  "pani": "পানি",
  "jatayat": "যাতায়াত",
  "credit": "ক্রেডিট",
  "card": "কার্ড",
  "gril": "গ্রিল"
};

const translationCache = new Map();

function makeCacheKey(text, context = "") {
  const ctx = String(context || "").trim();
  return ctx ? `${ctx}::${text}` : text;
}

/**
 * Normalizes messy Banglish text (typos, stray digits inside words, multi-word forms,
 * context-aware terms like gash=ঘাস vs গ্যাস, and Bengali case particles).
 */
export function normalizeBanglishForTranslation(str, context = "") {
  if (!str) return "";
  let s = String(str);
  if (isCodeOrId(s.trim())) return s;

  // Fix accidental single digit stuck inside Latin words (e.g. khaba9r -> khabar, basu9r -> basur)
  s = s.replace(/\b([A-Za-z]{2,})[0-9]([A-Za-z]{1,})\b/g, "$1$2");

  // Add breathing room around '+' separators (e.g. bazar+nasta -> bazar + nasta)
  s = s.replace(/([^\s+])\+/g, "$1 +").replace(/\+([^\s+])/g, "+ $1");

  // Collapse spaced acronyms & standard bank phrases before tokenizing
  s = s
    .replace(/\bI\s+F\s+I\s+C\b/gi, "IFIC")
    .replace(/\bP\s+V\s+C\b/gi, "পিভিসি")
    .replace(/\bD\s+B\s+B\s+L\b/gi, "DBBL")
    .replace(/\bU\s+C\s+B\b/gi, "UCB")
    .replace(/\bBank\s+Deposit\b/gi, "ব্যাংক জমা");

  // Multi-word & punctuation-heavy Banglish patterns
  s = s
    .replace(/\bgoto\s+kal\b/gi, "গতকাল")
    .replace(/\bgoto\s+porso\b/gi, "গত পরশু")
    .replace(/\b(?:no|n)\s*:\s*memor\b/gi, "নং মেমোর")
    .replace(/\bnong\s+memor\b/gi, "নং মেমোর")
    .replace(/\b(?:no|n)\s*:\s*memo\b/gi, "নং মেমো")
    .replace(/\bnong\s+memo\b/gi, "নং মেমো")
    .replace(/\bdr[.:]\s*/gi, "ডা. ")
    .replace(/\bda:\s*/gi, "ডাক্তার ")
    .replace(/\benter:\s*/gi, "এন্টারপ্রাইজ ");

  // Context-aware disambiguation for "gash" (ঘাস in Farm/fodder context, গ্যাস otherwise)
  const isFarmContext =
    /farm|খামার/i.test(String(context || "")) ||
    /\b(kat|kete|kate|katte|gobor|goru|grur|bosura|koler|gash\s+(?:ana|nana|aba))\b/i.test(s);
  s = s.replace(/\bgash\b/gi, isFarmContext ? "ঘাস" : "গ্যাস");

  // Possessive / case particles
  s = s
    .replace(/\b(?:ar|er)\s+jonno\b/gi, "এর জন্য")
    .replace(/([A-Za-z\u0980-\u09FF]+)\s+(?:ar|er)\b/gi, "$1 এর")
    .replace(/\bke\b/gi, "কে")
    .replace(/\bder\b/gi, "দের")
    .replace(/([A-Za-z\u0980-\u09FF]+)\s+a\b/gi, "$1 এ");

  return s;
}

/**
 * Attaches standalone Bengali case markers cleanly onto preceding Bengali words
 * (e.g. "অফিস এর" -> "অফিসের", "অফিস এ" -> "অফিসে", "ভাই কে" -> "ভাইকে").
 */
function attachBanglaCaseMarkers(str) {
  if (!str) return str;
  let out = String(str);
  // Vowel-ending words take "র" instead of "এর" only where safe, otherwise "ের"
  out = out.replace(/([\u0985-\u09B9\u09DC-\u09DF\u09CE])\s+এর(?=\s|$|[.,+)])/g, "$1ের");
  out = out.replace(/([\u09BE-\u09CC])\s+এর(?=\s|$|[.,+)])/g, "$1র");
  out = out.replace(/([\u0985-\u09B9\u09DC-\u09DF\u09CE])\s+এ(?=\s|$|[.,+)])/g, "$1ে");
  out = out.replace(/([\u0985-\u09CC\u09DC-\u09DF\u09CE])\s+কে(?=\s|$|[.,+)])/g, "$1কে");
  out = out.replace(/([\u0985-\u09CC\u09DC-\u09DF\u09CE])\s+দের(?=\s|$|[.,+)])/g, "$1দের");
  return out.replace(/\s{2,}/g, " ").trim();
}

/**
 * Detects if a string is a Customer ID, System Code, or Account Code that must stay in English
 */
export function isCodeOrId(str) {
  if (!str || typeof str !== "string") return false;
  const s = str.trim();
  // Standard customer ID formats: CID-..., CUST-..., CD-..., CEW-..., ID-..., M-..., GUEST-..., ACC-...
  if (/^(CID|CUST|CD|ID|CEW|GUEST|ACC)[-_0-9A-Za-z]+$/i.test(s) || /^M[-_0-9]+$/i.test(s)) return true;
  // Multiple hyphenated alphanumeric segments (e.g. CID-10-T15-03717, CD-10-T15-03717)
  if (/^[A-Za-z]{1,5}-([A-Za-z0-9]+-)+[A-Za-z0-9]+$/.test(s)) return true;
  return false;
}

/**
 * Replace known English/Banglish keywords, normalize typos, and convert digits to Bengali.
 */
export function replaceWordsSmart(str, context = "") {
  if (!str) return str;
  const trimmed = str.trim();
  // Preserve Customer IDs like CID-10-T15-03717, CUST-2026-001
  if (isCodeOrId(trimmed)) return str;

  // If contains delimiter " | " (e.g. "CID-10-T15-03717 | ০১৭১২৩৪৫৬৭৮")
  if (trimmed.includes(" | ")) {
    return trimmed
      .split(" | ")
      .map((part) => (isCodeOrId(part.trim()) ? part.trim() : replaceWordsSmart(part.trim(), context)))
      .join(" | ");
  }

  const normalized = normalizeBanglishForTranslation(str, context);

  // Split keeping delimiters intact
  const tokens = normalized.split(/(\s+|[-_,./()+:])/);
  const replaced = tokens.map((token) => {
    if (!token || /^\s+$/.test(token)) return token;
    const clean = token.trim();
    if (isCodeOrId(clean)) return token;

    // Check clean word against BN_TERMS and expanded BANGLISH_WORDS
    const cleanLower = clean.toLowerCase();
    const cleanCap = clean.charAt(0).toUpperCase() + clean.slice(1).toLowerCase();

    const dict =
      BANGLISH_WORDS[cleanLower] ||
      BN_TERMS[clean] ||
      BN_TERMS[clean.toUpperCase()] ||
      BN_TERMS[cleanLower] ||
      BN_TERMS[cleanCap];
    if (dict) return dict;

    // Convert digits in token
    if (/^\d+$/.test(clean)) return toBengaliDigits(clean);
    return token;
  });

  return attachBanglaCaseMarkers(toBengaliDigits(replaced.join("")));
}

/**
 * Translates a single text string into Bengali.
 * Uses exact dictionary matching -> Banglish typo normalizer & word replacement -> Google Input Tools fallback.
 */
const LS_CACHE_KEY = "cew_bn_ai_cache_v2";
const MAX_LS_ENTRIES = 4000;
let lsHydrated = false;

function hydrateLocalCache() {
  if (lsHydrated || typeof window === "undefined") return;
  lsHydrated = true;
  try {
    const raw = window.localStorage.getItem(LS_CACHE_KEY);
    if (!raw) return;
    const obj = JSON.parse(raw);
    if (obj && typeof obj === "object") {
      Object.entries(obj).forEach(([k, v]) => {
        if (k && typeof v === "string" && v) {
          translationCache.set(k, v);
        }
      });
    }
  } catch {
    // Ignore storage errors (private browsing / corrupt cache)
  }
}

function saveAiEntriesToLocalCache(entriesObj) {
  if (typeof window === "undefined" || !entriesObj) return;
  const newKeys = Object.keys(entriesObj);
  if (newKeys.length === 0) return;
  try {
    let stored = {};
    const raw = window.localStorage.getItem(LS_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") stored = parsed;
    }
    newKeys.forEach((k) => {
      if (entriesObj[k]) stored[k] = String(entriesObj[k]);
    });
    const allKeys = Object.keys(stored);
    if (allKeys.length > MAX_LS_ENTRIES) {
      const pruned = {};
      allKeys.slice(-MAX_LS_ENTRIES).forEach((k) => {
        pruned[k] = stored[k];
      });
      stored = pruned;
    }
    window.localStorage.setItem(LS_CACHE_KEY, JSON.stringify(stored));
  } catch {
    // Ignore quota / private browsing errors
  }
}

export async function smartTranslateToBengali(text, context = "") {
  hydrateLocalCache();
  if (text === null || text === undefined) return "";
  const str = String(text).trim();
  if (!str) return str;

  // Preserve Customer IDs in English
  if (isCodeOrId(str)) return str;

  // Numbers or dates: convert to Bengali digits
  if (/^-?\d+(\.\d+)?$/.test(str)) return toBengaliDigits(str);
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return toBengaliDigits(str);

  const cacheKey = makeCacheKey(str, context);

  // Exact dictionary match (case insensitive)
  const exactMatch =
    BN_TERMS[str] ||
    BN_TERMS[str.toUpperCase()] ||
    BN_TERMS[str.toLowerCase()] ||
    BN_TERMS[str.charAt(0).toUpperCase() + str.slice(1).toLowerCase()];
  if (exactMatch) {
    translationCache.set(cacheKey, exactMatch);
    translationCache.set(str, exactMatch);
    return exactMatch;
  }

  // Cache check
  if (translationCache.has(cacheKey)) return translationCache.get(cacheKey);
  if (!context && translationCache.has(str)) return translationCache.get(str);

  // If pure Bengali script without any English letters, convert digits if any and return
  if (/[\u0980-\u09FF]/.test(str) && !/[a-zA-Z]/.test(str)) {
    const res = toBengaliDigits(str);
    translationCache.set(cacheKey, res);
    return res;
  }

  // Typo-normalized token-level replacement
  const smartReplaced = replaceWordsSmart(str, context);
  // If all English letters have been resolved to Bengali
  if (!/[a-zA-Z]/.test(smartReplaced)) {
    translationCache.set(cacheKey, smartReplaced);
    return smartReplaced;
  }

  try {
    // Google Input Tools for Banglish / Phonetic Bangla transliteration (only on remaining ASCII runs)
    const asciiRuns = smartReplaced.match(/[A-Za-z]+(?:\s+[A-Za-z]+)*/g) || [];
    let out = smartReplaced;
    for (const run of asciiRuns) {
      const itUrl = `https://inputtools.google.com/request?text=${encodeURIComponent(run)}&itc=bn-t-i0-und&num=1`;
      const res = await fetch(itUrl);
      if (res.ok) {
        const data = await res.json();
        if (data[0] === "SUCCESS" && data[1]?.[0]?.[1]?.[0]) {
          out = out.replace(run, data[1][0][1][0].trim());
        }
      }
    }
    const transliterated = attachBanglaCaseMarkers(toBengaliDigits(out));
    translationCache.set(cacheKey, transliterated);
    return transliterated;
  } catch {}

  // Offline Fallback: return token-replaced with Bengali digits
  translationCache.set(cacheKey, smartReplaced);
  return smartReplaced;
}

/**
 * Batch translates a 2D table array into Bengali using:
 * 1) Persistent AI translation API (/api/translate-bn with Gemini Flash / Groq + PostgreSQL cache) when available
 * 2) Smart local Banglish typo-normalizer + 160-word CEW dictionary + Google Input Tools fallback
 *
 * `contexts` (optional): string applied to all cells, 1D array matching row index, or 2D array matching rows.
 */
export async function batchTranslateTable(rows, onProgress = null, contexts = null) {
  hydrateLocalCache();
  const getCellContext = (rIdx, cIdx) => {
    if (!contexts) return "";
    if (typeof contexts === "string") return contexts;
    if (Array.isArray(contexts)) {
      const rowCtx = contexts[rIdx];
      if (Array.isArray(rowCtx)) return String(rowCtx[cIdx] || "");
      return String(rowCtx || "");
    }
    return "";
  };

  // Collect all unique (key, text, context) items needing translation
  const uniqueMap = new Map();
  rows.forEach((row, rIdx) => {
    if (!Array.isArray(row)) return;
    row.forEach((cell, cIdx) => {
      if (typeof cell !== "string") return;
      const trimmed = cell.trim();
      if (
        !trimmed ||
        /^-?\d+(\.\d+)?$/.test(trimmed) ||
        /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ||
        isCodeOrId(trimmed)
      ) {
        return;
      }
      const ctx = getCellContext(rIdx, cIdx);
      const key = makeCacheKey(trimmed, ctx);

      // Skip exact BN_TERMS hits
      const exact =
        BN_TERMS[trimmed] ||
        BN_TERMS[trimmed.toUpperCase()] ||
        BN_TERMS[trimmed.toLowerCase()] ||
        BN_TERMS[trimmed.charAt(0).toUpperCase() + trimmed.slice(1).toLowerCase()];
      if (exact) {
        translationCache.set(key, exact);
        return;
      }

      // Skip pure Bengali strings
      if (/[\u0980-\u09FF]/.test(trimmed) && !/[a-zA-Z]/.test(trimmed)) {
        translationCache.set(key, toBengaliDigits(trimmed));
        return;
      }

      if (!translationCache.has(key) && !uniqueMap.has(key)) {
        uniqueMap.set(key, { key, text: trimmed, context: ctx });
      }
    });
  });

  const uniqueItems = Array.from(uniqueMap.values());
  const total = uniqueItems.length;
  let completed = 0;

  // Step 1: Try AI translation backend (/api/translate-bn + PostgreSQL cache) in browser
  // 60 items per request with concurrency = 2 (fast while safe for Vercel Hobby & Supabase Free)
  if (typeof window !== "undefined" && uniqueItems.length > 0) {
    const chunkSize = 60;
    const chunks = [];
    for (let i = 0; i < uniqueItems.length; i += chunkSize) {
      chunks.push(uniqueItems.slice(i, i + chunkSize));
    }

    const allServerTranslations = {};
    let nextIdx = 0;
    let stopAll = false;

    const runWorker = async () => {
      while (!stopAll) {
        const idx = nextIdx++;
        if (idx >= chunks.length) break;
        const chunk = chunks[idx];
        try {
          const res = await fetch("/api/translate-bn", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ items: chunk }),
          });
          if (!res.ok) {
            stopAll = true;
            break;
          }
          const data = await res.json();
          const map = data?.translations || {};
          let resolvedInChunk = 0;
          Object.entries(map).forEach(([k, v]) => {
            if (v) {
              const s = String(v);
              translationCache.set(k, s);
              allServerTranslations[k] = s;
              resolvedInChunk += 1;
            }
          });
          completed += resolvedInChunk;
          if (onProgress && total > 0) {
            onProgress(Math.min(95, Math.round((completed / total) * 100)));
          }
          if (data?.provider === "none") {
            stopAll = true;
            break;
          }
        } catch {
          stopAll = true;
          break;
        }
      }
    };

    const workerCount = Math.min(2, chunks.length);
    await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
    saveAiEntriesToLocalCache(allServerTranslations);
  }

  // Step 2: Run upgraded local Banglish normalizer + Google Input Tools fallback for remaining misses
  const remaining = uniqueItems.filter((it) => !translationCache.has(it.key));
  const batchSize = 6;
  for (let i = 0; i < remaining.length; i += batchSize) {
    const slice = remaining.slice(i, i + batchSize);
    await Promise.all(
      slice.map(async (item) => {
        const trans = await smartTranslateToBengali(item.text, item.context);
        if (trans) translationCache.set(item.key, trans);
        completed++;
        if (onProgress && total > 0) {
          onProgress(Math.min(99, Math.round((completed / total) * 100)));
        }
      })
    );
  }

  // Step 3: Map original rows to translated rows
  const translatedRows = rows.map((row, rIdx) => {
    if (!Array.isArray(row)) return row;
    return row.map((cell, cIdx) => {
      if (typeof cell !== "string") return cell;
      const trimmed = cell.trim();
      if (isCodeOrId(trimmed)) return cell;

      const ctx = getCellContext(rIdx, cIdx);
      const key = makeCacheKey(trimmed, ctx);

      if (translationCache.has(key)) return translationCache.get(key);
      if (translationCache.has(trimmed)) return translationCache.get(trimmed);

      const dict =
        BN_TERMS[trimmed] ||
        BN_TERMS[trimmed.toUpperCase()] ||
        BN_TERMS[trimmed.toLowerCase()] ||
        BN_TERMS[trimmed.charAt(0).toUpperCase() + trimmed.slice(1).toLowerCase()];
      if (dict) return dict;

      return replaceWordsSmart(cell, ctx);
    });
  });

  if (onProgress) onProgress(100);
  return translatedRows;
}

export const BN_MONTHS = [
  "জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন",
  "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"
];

export const BN_DAYS = [
  "রবিবার", "সোমবার", "মঙ্গলবার", "বুধবার", "বৃহস্পতিবার", "শুক্রবার", "শনিবার"
];

/**
 * Converts ASCII digits (0-9) to Bengali digits (০-৯)
 */
export function toBengaliDigits(val) {
  if (val === null || val === undefined) return "";
  return String(val).replace(/[0-9]/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]);
}

/**
 * Converts a numeric amount to formatted Bengali currency string (e.g. 5200 -> ৫,২০০)
 */
export function toBengaliCurrency(amount) {
  if (amount === null || amount === undefined || amount === "") return "০";
  const num = Number(amount);
  if (isNaN(num)) return toBengaliDigits(amount);
  const formatted = Math.round(num) === num
    ? num.toLocaleString("en-IN")
    : num.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return toBengaliDigits(formatted);
}

/**
 * Translates period labels like "All Time", "This Month", etc. into Bengali
 */
export function translatePeriodLabel(label) {
  if (!label) return "";
  const map = {
    "All Time": "সর্বকালীন (সব সময়ের)",
    "all": "সর্বকালীন (সব সময়ের)",
    "Today": "আজকের দিন",
    "Yesterday": "গতকাল",
    "This Week": "এই সপ্তাহ",
    "This Month": "এই মাস",
    "Last Month": "গত মাস",
    "This Year": "এই বছর",
    "Custom": "নির্দিষ্ট সময়কাল"
  };
  return map[label] || BN_TERMS[label] || toBengaliDigits(label);
}

/**
 * Applies professional formatting and the requested Google Font "Noto Serif Bengali"
 * across all cells of an Excel worksheet.
 */
export function applyExcelStyles(ws, isBn = false) {
  if (!ws) return;
  const fontName = isBn ? "Noto Serif Bengali" : "Calibri";

  for (const cellAddr in ws) {
    if (cellAddr.startsWith("!")) continue;
    const cell = ws[cellAddr];
    if (!cell) continue;

    const rowMatch = cellAddr.match(/\d+/);
    const rowNum = rowMatch ? parseInt(rowMatch[0], 10) : 1;
    const val = String(cell.v !== undefined ? cell.v : "").trim();

    const isCompanyHeader = rowNum === 1;
    const isReportTitle = rowNum === 2;
    const isSectionHeader =
      val.startsWith("SECTION") ||
      val.startsWith("বিভাগ") ||
      val.startsWith("SUMMARY") ||
      val.startsWith("সারসংক্ষেপ");
    const isTotalRow =
      val.includes("TOTAL") ||
      val.includes("মোট") ||
      val.includes("সর্বমোট") ||
      val.includes("GRAND TOTAL");
    const isColHeader =
      val === "Date" ||
      val === "তারিখ" ||
      val === "SL" ||
      val === "ক্রমিক" ||
      val === "Bill No" ||
      val === "চালান নং" ||
      val === "Payment Date" ||
      val === "পরিশোধের তারিখ" ||
      val === "Employee Name" ||
      val === "কর্মচারীর নাম" ||
      val === "Customer Name" ||
      val === "গ্রাহকের নাম" ||
      val === "Title" ||
      val === "বিবরণ / শিরোনাম" ||
      val === "Expense Category" ||
      val === "খরচের ক্যাটাগরি";

    let s = {
      font: {
        name: fontName,
        sz: 10.5,
        color: { rgb: "1E293B" }
      },
      alignment: {
        vertical: "center"
      }
    };

    if (isCompanyHeader) {
      s.font = { name: fontName, sz: 14, bold: true, color: { rgb: "0F172A" } };
    } else if (isReportTitle) {
      s.font = { name: fontName, sz: 11.5, bold: true, color: { rgb: "1E3A8A" } };
    } else if (isSectionHeader) {
      s.font = { name: fontName, sz: 11, bold: true, color: { rgb: "15803D" } };
    } else if (isTotalRow) {
      s.font = { name: fontName, sz: 11, bold: true, color: { rgb: "0F172A" } };
      s.fill = { fgColor: { rgb: "F1F5F9" } };
    } else if (isColHeader) {
      s.font = { name: fontName, sz: 10.5, bold: true, color: { rgb: "0F172A" } };
      s.fill = { fgColor: { rgb: "F8FAFC" } };
    }

    // Align numbers to right, dates to center
    if (typeof cell.v === "number" || /^[০-৯,.]+$/.test(val)) {
      s.alignment = { ...s.alignment, horizontal: "right" };
    } else if (
      /^\d{4}-\d{2}-\d{2}$/.test(val) ||
      /^[০-৯]{4}-[০-৯]{2}-[০-৯]{2}$/.test(val) ||
      val === "-" ||
      val === "১" ||
      val === "1"
    ) {
      s.alignment = { ...s.alignment, horizontal: "center" };
    }

    cell.s = s;
  }
}
