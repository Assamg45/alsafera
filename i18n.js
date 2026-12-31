(function () {
  const STORAGE_KEY = "safira_portal_lang";

  // Comprehensive exact-phrase dictionary for seamless AR <-> EN UI switching
  const DICT = {
    "الجمهورية العربية السورية": "Syrian Arab Republic",
    "محافظة حلب - منطقة السفيرة": "Aleppo Governorate — Al-Safira District",
    "محافظة حلب — منطقة السفيرة": "Aleppo Governorate — Al-Safira District",
    "بوابة منطقة السفيرة الرقمية": "Al-Safira District Digital Portal",
    "الموقع الرسمي لإدارة المنطقة": "Official District Portal",
    "الخدمات الرقمية الرسمية لأهالي منطقة السفيرة": "Official Digital Services for Al-Safira Residents",
    "البوابة الإلكترونية الرسمية لإدارة منطقة السفيرة في ريف حلب الجنوبي الشرقي: الخدمات، وجداول الكهرباء والمياه، والمفقودات، والتعميمات، وأرقام الطوارئ في مكان واحد.": "The official digital portal of Al-Safira District in southeastern Aleppo: e-services, electricity & water schedules, lost & found, official circulars, and emergency contacts in one place.",
    "الرئيسية": "Home",
    "الخدمات": "Services",
    "الخدمات الإلكترونية": "E-Services",
    "الكهرباء والمياه": "Power & Water",
    "جدول تقنين الكهرباء وضخ المياه": "Electricity & Water Schedules",
    "المفقودات": "Lost & Found",
    "دليل المفقودات والوثائق": "Lost & Found Documents Directory",
    "القرى والمخاتير": "Villages & Mukhtars",
    "دليل القرى والبلدات والمخاتير": "Villages, Towns & Mukhtars Directory",
    "الأفران والمواصلات": "Bakeries & Transit",
    "دليل الأفران والمواصلات": "Bakeries & Transit Directory",
    "الأسئلة الشائعة": "FAQ",
    "الأسئلة الشائعة والإرشادات السريعة": "FAQ & Quick Guides",
    "المركز الإعلامي": "Media Center",
    "أرقام الطوارئ": "Emergency",
    "المخطط التنظيمي": "Urban Plan",
    "الدوائر الخدمية": "Public Offices",
    "الصيدليات المناوبة": "On-Duty Pharmacies",
    "الصيدلية المناوبة": "On-Duty Pharmacy",
    "الصيدلية المناوبة اليوم": "Today's On-Duty Pharmacy",
    "الصيدليات المناوبة اليوم": "Today's On-Duty Pharmacies",
    "التقويم وأوقات الصلاة": "Calendar & Prayer Times",
    "عن المنطقة": "About Al-Safira",
    "عن منطقة السفيرة": "About Al-Safira District",
    "تتبّع طلبك": "Track Request",
    "تابع طلبك": "Track Your Request",
    "البحث": "Search",
    "بحث": "Search",
    "البحث في البوابة": "Search Portal",
    "تطبيق الجوال": "Mobile App",
    "سياسة الخصوصية": "Privacy Policy",
    "لوحة الإدارة": "Admin Dashboard",
    "المزيد": "More",
    "شكوى": "Complaint",
    "تقديم شكوى": "Submit Complaint",
    "نافذة الشكاوى": "Complaints Desk",
    "قدّم شكواك": "Submit Complaint",
    "تحقّق": "Check",
    "اعرض الحالة": "Check Status",
    "شكوى أو حجز": "Complaint or Proposal",
    "برقم مرجعي": "With Tracking Code",
    "كل المناوبات": "All Shifts",
    "كل الخدمات": "All Services",
    "كل الأرقام": "All Numbers",
    "كل التعميمات": "All Circulars",
    "اقرأ المزيد": "Read More",
    "اتصال": "Call",
    "واتساب": "WhatsApp",
    "مشاركة": "Share",
    "الكل": "All",
    "تعميم": "Circular",
    "خبر": "News",
    "مقال": "Article",
    "مثبّت": "Pinned",
    "متاحة": "Available",
    "محدّث يومياً": "Updated Daily",
    "ماذا تستطيع أن تفعل هنا؟": "What Can You Do Here?",
    "خدمات الإدارة من جوالك، دون مراجعة المكتب.": "Access public services from your phone without visiting the office.",
    "في حالة طارئة، اتصل مباشرة": "In an Emergency, Call Directly",
    "اضغط «اتصال» ليُفتح الرقم في هاتفك، أو «واتساب» للمراسلة.": "Tap Call to dial directly, or WhatsApp to message.",
    "آخر التعميمات والأخبار": "Latest Circulars & News",
    "دليل الأماكن": "Places Directory",
    "خريطة منطقة السفيرة": "Al-Safira District Map",
    "الدوائر الحكومية والمراكز الصحية والصيدليات. اضغط على أي نقطة لتفاصيلها، ويمكن تعديل النقاط من لوحة الإدارة.": "Government offices, clinics, pharmacies, and landmarks. Tap any pin for details and directions.",
    "إدارة المنطقة": "District Administration",
    "إدارة منطقة السفيرة": "Al-Safira District Administration",
    "احجز لقاءً أو تواصل معنا": "Book a Meeting or Contact Us",
    "احجز لقاءً مع مدير المنطقة": "Book a Meeting with District Director",
    "احجز موعداً مع مدير المنطقة": "Schedule a Meeting",
    "احجز مكانك": "Book Slot",
    "اقترح مشروعاً": "Propose a Project",
    "الفعاليات الثقافية": "Cultural Events",
    "روزنامة الفعاليات": "Events Calendar",
    "تصفّح المخطط": "Explore Plan",
    "افتح التقويم": "Open Calendar",
    "السجل المدني": "Civil Registry",
    "بلدية السفيرة": "Al-Safira Municipality",
    "مكتب بريد السفيرة": "Al-Safira Post Office",
    "روابط": "Links",
    "البوابة": "Portal",
    "تواصل معنا": "Contact Us",
    "السفيرة، ريف حلب الجنوبي الشرقي": "Al-Safira, Southeastern Aleppo, Syria",
    "خدمات إدارة منطقة السفيرة وتعميماتها وأرقام الطوارئ.": "Al-Safira District Administration e-services, circulars, and emergency numbers.",
    "© 2026 إدارة منطقة السفيرة": "© 2026 Al-Safira District Administration",
    "البوابة الرسمية لإدارة منطقة السفيرة": "Official Portal of Al-Safira District",
    "الإشعارات": "Notifications",
    "عرض": "View",
    "إغلاق": "Close",
    "أرسل الشكوى": "Submit Complaint",
    "أرسل المقترح": "Submit Proposal",
    "تحديد الموقع على الخريطة (انقر أو اسحب الدبوس)": "Pin Location on Map (Click or Drag Pin)",
    "حدّد موقعي (اختياري)": "Detect My GPS Location (Optional)",
    "العودة إلى الرئيسية": "Back to Home",
    "العودة إلى المركز الإعلامي": "Back to Media Center",
    "جدول المناوبات": "Duty Schedule",
    "الكهرباء": "Electricity",
    "المياه": "Water",
    "موجود (تم العثور عليه)": "Found Item",
    "مفقود": "Lost Item",
    "الأفران التموينية": "Public Bakeries",
    "المواصلات والكراجات": "Transit & Bus Terminals",
    "متاح للاستلام": "Available for Claim",
    "تم التسليم": "Claimed / Returned",
    "الخدمات والدوام": "Services & Hours",
    "دوائر أخرى": "Other Offices",
    "أوقات الدوام": "Working Hours",
    "الخدمات والأوراق المطلوبة": "Services & Required Documents",
    "كيف تُعالج شكواك": "How Your Complaint Is Handled",
    "أين أجد رقمي؟": "Where Do I Find My Code?",
    "حاسبة البناء": "Building Calculator",
    "احسب مساحة البناء": "Calculate Building Area",
    "نظام ضابطة البناء": "Building Regulations",
    "تثبيت التطبيق": "Install App",
    "اكتب الرقم المرجعي الذي ظهر لك بعد إرسال الطلب.": "Enter the reference code shown after submitting your request.",
    "أخبرنا بمشكلة في حيّك، وأرفق صورة وموقعها، وتابعها برقمها.": "Report an issue in your neighborhood with a photo and map pin, and track it by reference code."
  };

  function getLang() {
    try {
      return localStorage.getItem(STORAGE_KEY) === "en" ? "en" : "ar";
    } catch {
      return "ar";
    }
  }

  function applyTranslations(lang) {
    const html = document.documentElement;
    html.lang = lang;
    html.dir = lang === "en" ? "ltr" : "rtl";
    html.classList.toggle("lang-en", lang === "en");

    // 1. Explicit data-ar / data-en attributes
    document.querySelectorAll("[data-en]").forEach((el) => {
      if (!el.dataset.ar) el.dataset.ar = el.textContent;
      el.textContent = lang === "en" ? el.dataset.en : el.dataset.ar;
    });
    document.querySelectorAll("[data-placeholder-en]").forEach((el) => {
      if (!el.dataset.placeholderAr) el.dataset.placeholderAr = el.placeholder || "";
      el.placeholder = lang === "en" ? el.dataset.placeholderEn : el.dataset.placeholderAr;
    });

    // 2. Smart text-node dictionary pass for static Arabic UI labels
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const parent = node.parentElement;
      if (!parent || ["SCRIPT", "STYLE", "CODE", "PRE", "TEXTAREA"].includes(parent.tagName)) continue;
      const raw = node.nodeValue;
      const trimmed = raw.trim();
      if (!trimmed) continue;

      if (!node._origAr && DICT[trimmed]) {
        node._origAr = trimmed;
      }
      if (node._origAr) {
        const target = lang === "en" ? DICT[node._origAr] : node._origAr;
        if (target && trimmed !== target) {
          node.nodeValue = raw.replace(trimmed, target);
        }
      }
    }

    // Update toggle buttons text
    document.querySelectorAll("[data-lang-toggle]").forEach((btn) => {
      btn.textContent = lang === "en" ? "العربية" : "EN";
      btn.title = lang === "en" ? "التبديل إلى العربية" : "Switch to English";
    });

    // Dispatch event so dynamic Supabase renders re-render in active language
    window.dispatchEvent(new CustomEvent("portal:langchange", { detail: { lang } }));
  }

  window.PORTAL_I18N = {
    getLang,
    t(ar, en) {
      return getLang() === "en" && en ? en : ar;
    },
    toggle() {
      const next = getLang() === "en" ? "ar" : "en";
      try { localStorage.setItem(STORAGE_KEY, next); } catch {}
      applyTranslations(next);
    },
    apply() {
      applyTranslations(getLang());
    }
  };

  function injectToggleButton() {
    const actions = document.querySelector(".header .head-actions");
    if (actions && !actions.querySelector("[data-lang-toggle]")) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "icon-btn";
      btn.setAttribute("data-lang-toggle", "");
      btn.style.cssText = "width:auto;padding:0 12px;font-weight:700;font-size:13.5px;min-width:46px";
      btn.textContent = getLang() === "en" ? "العربية" : "EN";
      btn.addEventListener("click", () => window.PORTAL_I18N.toggle());
      actions.prepend(btn);
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    injectToggleButton();
    applyTranslations(getLang());
  });
})();
