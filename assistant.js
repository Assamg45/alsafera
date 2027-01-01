// ============================================================
// المساعد الذكي الشامل - بوابة منطقة السفيرة الرقمية (بدون API)
// + 35+ نية بديهية وعامية وفصحى + فحص حيّ لدوام الدوائر
// + بحث متكامل في جداول Supabase + تفكير (1ث / 10 أحرف) + كتابة حرفاً بحرف
// ============================================================
(function () {
  if (document.getElementById("sf-ai-root")) return;

  const isEn = () => (window.PORTAL_I18N ? window.PORTAL_I18N.getLang() === "en" : false);
  const tr = (ar, en) => (isEn() && en ? en : ar);
  const esc = (s) =>
    String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  const getRoot = () => {
    const sc = document.querySelector('script[src*="assistant.js"], script[src*="portal-supabase.js"]');
    if (sc) {
      const src = sc.getAttribute("src") || "";
      return src.replace(/(assistant|portal-supabase)\.js.*$/, "");
    }
    return "./";
  };
  const ROOT = getRoot();

  const STOP_WORDS = new Set([
    "في", "من", "على", "الى", "عن", "مع", "هل", "ما", "كيف", "وين", "اين", "متى",
    "ايمتى", "شو", "ايش", "بدي", "اريد", "ممكن", "لو", "سمحت", "منطقه", "سفيره",
    "اليوم", "الان", "هلق", "هي", "هو", "هذا", "هذه", "فيك", "عندكم", "بقدر", "ليش",
    "the", "is", "are", "how", "what", "where", "when", "in", "of", "to", "can", "you", "do"
  ]);

  // مرادفات اللهجة العامية والفصحى
  const SYNONYMS = {
    ضو: "كهربا", امبير: "كهربا", تقنين: "كهربا", قطع: "كهربا", وصل: "كهربا", كهرباء: "كهربا",
    مي: "مياه", ميه: "مياه", حنفيه: "مياه", ضخ: "مياه", خزان: "مياه",
    دوا: "صيدليه", دواء: "صيدليه", مناوبه: "صيدليه",
    خبز: "فرن", ربطه: "فرن", افران: "فرن", مخبز: "فرن",
    سرفيس: "مواصلات", باص: "مواصلات", كراج: "مواصلات", نقل: "مواصلات", حلب: "مواصلات",
    شرطه: "طواري", امن: "طواري", اسعاف: "طواري", اطفاء: "طواري", حريق: "طواري", مشفى: "طواري",
    ضايع: "مفقودات", ضاع: "مفقودات", لقيت: "مفقودات", مفقود: "مفقودات", موجود: "مفقودات",
    نفوس: "سجل مدني", هويه: "سجل مدني", قيد: "سجل مدني", عائلي: "سجل مدني",
    بلاغ: "شكوى", اشتكي: "شكوى", عطل: "شكوى", مشكله: "شكوى", زباله: "نظافه", قمامه: "نظافه",
    راتب: "بريد", صراف: "بريد", بايميرا: "بريد", فاتوره: "بريد"
  };

  function normalize(text) {
    return String(text || "")
      .toLowerCase()
      .replace(/[\u064B-\u065F\u0670]/g, "")
      .replace(/[أإآ]/g, "ا")
      .replace(/ة/g, "ه")
      .replace(/ى/g, "ي")
      .replace(/ؤ/g, "و")
      .replace(/ئ/g, "ي")
      .replace(/[^\u0600-\u06FFa-z0-9\s+\-*/×÷?؟%]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function tokenize(text) {
    const raw = normalize(text)
      .replace(/[+\-*/×÷?؟%]/g, " ")
      .split(" ")
      .map((w) => (w.length > 3 && w.startsWith("ال") ? w.slice(2) : w))
      .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
    const expanded = [];
    for (const w of raw) {
      expanded.push(w);
      if (SYNONYMS[w]) expanded.push(SYNONYMS[w]);
    }
    return [...new Set(expanded)];
  }

  function editDist1(a, b) {
    if (Math.abs(a.length - b.length) > 1) return false;
    let i = 0, j = 0, diff = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) { i++; j++; }
      else {
        if (++diff > 1) return false;
        if (a.length > b.length) i++;
        else if (b.length > a.length) j++;
        else { i++; j++; }
      }
    }
    return diff + (a.length - i) + (b.length - j) <= 1;
  }

  function scoreMatch(queryTokens, targetText) {
    if (!queryTokens.length) return 0;
    const normTarget = normalize(targetText);
    const targetTokens = tokenize(targetText);
    const targetSet = new Set(targetTokens);
    let score = 0;
    for (const qt of queryTokens) {
      if (targetSet.has(qt)) score += 3;
      else if (normTarget.includes(qt)) score += 2;
      else {
        for (const tt of targetTokens) {
          if (qt.length >= 3 && (tt.startsWith(qt) || qt.startsWith(tt) || (qt.length >= 4 && editDist1(qt, tt)))) {
            score += 1.4;
            break;
          }
        }
      }
    }
    return score / queryTokens.length;
  }

  // فحص حيّ لحالة دوام الدوائر (الأحد-الخميس 8:00 - 16:00)
  function getOfficeStatusLive() {
    const now = new Date();
    const day = now.getDay(); // 0=الأحد .. 5=الجمعة, 6=السبت
    const hr = now.getHours();
    const isWeekend = day === 5 || day === 6;
    const isOpen = !isWeekend && hr >= 8 && hr < 16;
    if (isOpen) {
      return tr(
        "الدوائر الخدمية (السجل المدني، البلدية، البريد) <strong>مفتوحة الآن</strong> — الدوام مستمر حتى الساعة 4:00 عصراً (الأحد إلى الخميس).",
        "Public offices (Civil Registry, Municipality, Post) are <strong>OPEN NOW</strong> until 4:00 PM (Sun–Thu)."
      );
    }
    return tr(
      "الدوائر الخدمية <strong>مغلقة حالياً</strong>. أوقات الدوام الرسمي من الأحد إلى الخميس (8:00 صباحاً – 4:00 عصراً)، والعطلة يومي الجمعة والسبت. أما خدمات البوابة الإلكترونية فتعمل 24 ساعة.",
      "Public offices are <strong>CLOSED right now</strong>. Working hours are Sun–Thu (8:00 AM – 4:00 PM). Online portal services remain available 24/7."
    );
  }

  const WISDOMS = [
    "قال المتنبي: «عَلى قَدرِ أَهلِ العَزمِ تَأتي العَزائِمُ، وَتَأتي عَلى قَدرِ الكِرامِ المَكارِمُ».",
    "«من جدّ وجد، ومن زرع حصد، ومن سار على الدرب وصل».",
    "«خير الناس أنفعهم للناس» — خدمة المجتمع تبدأ بمبادرة صادقة.",
    "«لا تؤجّل عمل اليوم إلى الغد، فالوقت أثمن ما تملك»."
  ];

  // ذاكرة مؤقتة لبيانات Supabase
  const CACHE = {
    loaded: false, faqs: [], utilities: [], pharmacies: [], emergency: [],
    villages: [], bakeries: [], lostfound: [], news: [], markers: [], settings: {}
  };

  async function ensureDataLoaded() {
    if (CACHE.loaded) return;
    const sb = window.portalSupabase;
    if (!sb) { CACHE.loaded = true; return; }
    try {
      const [f, u, p, e, v, b, l, n, m, s] = await Promise.all([
        sb.from("faqs").select("*").eq("is_active", true).order("sort_order"),
        sb.from("utility_schedules").select("*"),
        sb.from("pharmacies").select("*").order("is_on_duty_today", { ascending: false }),
        sb.from("emergency_contacts").select("*").eq("is_active", true).order("sort_order"),
        sb.from("villages_mukhtars").select("*"),
        sb.from("bakeries_transit").select("*"),
        sb.from("lost_found").select("*").eq("status", "open").limit(15),
        sb.from("news_posts").select("id,title,title_en,type,summary,summary_en,published_at").order("published_at", { ascending: false }).limit(10),
        sb.from("map_markers").select("*").eq("is_active", true),
        sb.from("site_settings").select("key,value")
      ]);
      CACHE.faqs = f.data || [];
      CACHE.utilities = u.data || [];
      CACHE.pharmacies = p.data || [];
      CACHE.emergency = e.data || [];
      CACHE.villages = v.data || [];
      CACHE.bakeries = b.data || [];
      CACHE.lostfound = l.data || [];
      CACHE.news = n.data || [];
      CACHE.markers = m.data || [];
      (s.data || []).forEach((r) => (CACHE.settings[r.key] = r.value));
      CACHE.loaded = true;
    } catch (err) {
      console.warn("Assistant cache load error:", err);
    }
  }

  // قاعدة الأسئلة البديهية والتفاعلية (سهلة التوسيع مستقبلاً)
  const BUILT_IN_INTENTS = [
    {
      test: /(السلام عليكم|مرحبا|اهلا|اهلين|هلا|صباح الخير|صباح النور|مساء الخير|مساء النور|هاي|هلو|^hi$|^hello$|good morning|good evening)/,
      reply: () => ({
        text: tr(
          "وعليكم السلام وأهلاً بك في بوابة منطقة السفيرة الرقمية! كيف أقدر أساعدك اليوم؟ اسألني عن الكهرباء والمياه، الصيدلية المناوبة، الدوائر، الشكاوى، أو أي استفسار ببالك.",
          "Welcome to the Al-Safira Digital Portal! How can I assist you today?"
        )
      })
    },
    {
      test: /(كيفك|شلونك|اخبارك|شخبارك|كيف حالك|كيف الحال|طمنا|تمام|منيح|how are you)/,
      reply: () => ({
        text: tr(
          "بخير والحمد لله، وجاهز لخدمتك على مدار الساعة! أخبرني بما تبحث عنه في منطقة السفيرة.",
          "I am doing great and available 24/7 to help Al-Safira residents! What can I look up for you?"
        )
      })
    },
    {
      test: /(من انت|مين انت|شو اسمك|ما اسمك|عرفني عن نفسك|انسان ولا|روبوت|ذكاء اصطناعي|بوت|who are you|your name)/,
      reply: () => ({
        text: tr(
          "أنا المساعد الذكي الرسمي لبوابة منطقة السفيرة الرقمية. أقرأ مباشرة من قاعدة البيانات الرسمية للبوابة لأعطيك إجابات فورية عن الخدمات، الجداول، المعاملات، والأخبار.",
          "I am the official Smart Assistant for the Al-Safira District Digital Portal, connected directly to official live schedules and guides."
        )
      })
    },
    {
      test: /(مين عمل الموقع|مين صمم|مين برمج|المطور|صاحب الموقع|who made|developer)/,
      reply: () => ({
        text: tr(
          "تم تطوير البوابة الرقمية لخدمة أهالي منطقة السفيرة وربطهم مباشرةً بالدوائر الخدمية وغرفة العمليات.",
          "This digital portal was developed to serve Al-Safira residents and connect them directly with public services and operations."
        ),
        link: { url: ROOT + "about.html", label: tr("عن البوابة والمنطقة", "About the Portal") }
      })
    },
    {
      test: /(شو بتقدر تعمل|ماذا تفعل|كيف بتساعدني|ساعدني|مساعده|خدماتك|شو في بالموقع|what can you do|help)/,
      reply: () => ({
        html: tr(
          "أستطيع مساعدتك فوراً في:<br>• جداول <strong>الكهرباء والمياه</strong> حسب الحي أو القرية<br>• <strong>الصيدلية المناوبة</strong> اليوم وأرقام <strong>الطوارئ</strong><br>• <strong>تقديم شكوى</strong> أو <strong>تتبّع طلبك</strong> وتقييمه<br>• أوراق <strong>السجل المدني والبلدية والبريد</strong> ومعرفة إن كانت مفتوحة الآن<br>• <strong>المفقودات</strong>، <strong>الأفران والمواصلات</strong>، <strong>القرى والمخاتير</strong>، وآخر <strong>الأخبار</strong>.",
          "I can help you with:<br>• <strong>Electricity & Water</strong> schedules<br>• <strong>On-duty pharmacies</strong> & <strong>Emergency</strong> numbers<br>• Submitting & tracking <strong>complaints</strong><br>• <strong>Public offices</strong> hours & documents<br>• <strong>Lost & Found, Bakeries, Transit, Villages</strong> & latest <strong>News</strong>."
        ),
        link: { url: ROOT + "services.html", label: tr("كل الخدمات الإلكترونية", "All E-Services") }
      })
    },
    {
      test: /(شكرا|مشكور|يعطيك العافيه|يسلمو|جزاك الله|بارك الله|ممنون|كفو|ممتاز|احسنت|thanks|thank you)/,
      reply: () => ({ text: tr("على الرحب والسعة! يسعدني دائماً خدمتك في بوابة منطقة السفيرة.", "You are very welcome! Always happy to help.") })
    },
    {
      test: /(مع السلامه|وداعا|باي|تصبح على خير|الله معك|bye|goodbye)/,
      reply: () => ({ text: tr("في أمان الله، أنا موجود هنا متى ما احتجت أي معلومة أو خدمة.", "Goodbye! Come back anytime you need help.") })
    },
    {
      test: /(حكمه|مثل|نصيحه|شعر|بيت شعر|زهقان|ملل|quote|wisdom)/,
      reply: () => ({ text: WISDOMS[Math.floor(Math.random() * WISDOMS.length)] })
    },
    {
      test: /(كم الساعه|قديش الساعه|الساعه كم|الوقت الان|شو اليوم|التاريخ اليوم|اي يوم|شو التاريخ|what time|today date)/,
      reply: () => {
        const now = new Date();
        const loc = isEn() ? "en-US" : "ar-SY";
        const t = now.toLocaleTimeString(loc, { hour: "2-digit", minute: "2-digit" });
        const d = now.toLocaleDateString(loc, { weekday: "long", year: "numeric", month: "long", day: "numeric" });
        return {
          html: tr(`التاريخ اليوم: <strong>${esc(d)}</strong><br>الوقت الآن: <strong>${esc(t)}</strong>.`, `Today: <strong>${esc(d)}</strong><br>Current time: <strong>${esc(t)}</strong>.`),
          link: { url: ROOT + "calendar.html", label: tr("التقويم الهجري وأوقات الصلاة", "Calendar & Prayer Times") }
        };
      }
    },
    {
      test: /(فاتح|مفتوح|مغلق|مسكر|في دوام|دوام الدوائر|اي ساعه بيفتح|اي ساعه بيسكر|عطله|الجمعه|السبت|open now|working hours)/,
      reply: () => ({
        html: getOfficeStatusLive(),
        link: { url: ROOT + "offices.html", label: tr("جدول دوام الدوائر الخدمية", "Offices & Working Hours") }
      })
    },
    {
      test: /(مجاني|ببلاش|في رسوم|مصاري|كلفه|سعر|اشتراك|free|cost|fees)/,
      reply: () => ({
        text: tr("جميع خدمات البوابة الرقمية (تقديم الشكاوى، التتبّع، الجداول، والإشعارات) مجانية 100% بالكامل. أما رسوم المعاملات الرسمية الورقية فتُدفع أصولاً داخل الدائرة المختصة فقط.", "All digital portal services are 100% free. Official paperwork fees apply only inside the respective government office.")
      })
    },
    {
      test: /(سري|خصوصيه|حدا بيشوف|اسمي بيظهر|امان|بياناتي|privacy|anonymous|secret)/,
      reply: () => ({
        text: tr("بياناتك ورقم هاتفك سرّية ومحمية تماماً؛ لا يراها أي زائر، وتُستخدم فقط من قِبل الموظف المختص لمتابعة شكواك، ولا يمكن تتبّع الطلب إلا بالرقم المرجعي وآخر رقمين من هاتفك.", "Your data and phone number are strictly confidential and accessible only to authorized staff."),
        link: { url: ROOT + "privacy.html", label: tr("سياسة الخصوصية", "Privacy Policy") }
      })
    },
    {
      test: /(نسيت الرقم|ضاع الرقم|ضيعت الكود|نسيت الكود|فقدت المرجع|forgot code|lost ref)/,
      reply: () => ({
        text: tr("إذا نسيت الرقم المرجعي (الذي يبدأ بـ SF للشكاوى أو PR للمقترحات)، راجع لقطة الشاشة التي حفظتها أو تواصل مع مكتب العمليات عبر أرقام الطوارئ أو واتساب الإدارة مع رقم هاتفك وتاريخ التقديم لاسترجاعه.", "If you lost your SF/PR reference code, contact the operations desk with your phone number and submission date to retrieve it."),
        link: { url: ROOT + "emergency.html", label: tr("التواصل مع العمليات", "Contact Operations") }
      })
    },
    {
      test: /(كم بدها الشكوى|ايمتى بتردوا|تأخرتوا|مده الرد|كم يوم|how long|response time)/,
      reply: () => ({
        text: tr("تُراجع الشكاوى الخطيرة والمستعجلة فوراً في غرفة العمليات، بينما تُعالج الشكاوى العادية ويظهر رد الإدارة خلال 24 إلى 72 ساعة عمل عادةً عبر صفحة تتبّع الطلب.", "Urgent reports are reviewed immediately; standard complaints are typically updated within 24–72 business hours."),
        link: { url: ROOT + "track.html", label: tr("تحقّق من حالة طلبك", "Track Your Request") }
      })
    },
    {
      test: /(تقييم|نجوم|اقيم|رايي بالخدمه|rate|stars|feedback)/,
      reply: () => ({
        text: tr("عند إغلاق شكواك بحالة «تم الحل»، افتح صفحة «تتبّع طلبك» وأدخل الرقم المرجعي وآخر رقمين من هاتفك، وستظهر لك نجوم التقييم (1 إلى 5) لإرسال رأيك.", "Once your complaint is resolved, open Track Request with your code and last 2 phone digits to submit a 1–5 star rating."),
        link: { url: ROOT + "track.html", label: tr("صفحة التتبّع والت
