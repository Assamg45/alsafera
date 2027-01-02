// ============================================================
// المساعد الذكي الشامل - بوابة منطقة السفيرة الرقمية (بدون API)
// محصّن أمنياً + أعمدة محددة فقط + نصيحة اليوم + 4 أرقام للتتبّع
// + تفكير (1 ثانية لكل 10 أحرف) + كتابة حرفاً بحرف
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
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  const safeTel = (phone) =>
    String(phone ?? "")
      .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
      .replace(/[^0-9+]/g, "");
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

  function getOfficeStatusLive() {
    const now = new Date();
    const day = now.getDay();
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
    "قال المتنبي: «إذا غامَرتَ في شَرَفٍ مَرومٍ، فَلا تَقنَع بِما دونَ النُجومِ».",
    "«خير الناس أنفعهم للناس» — خدمة المجتمع تبدأ بمبادرة صادقة.",
    "«من جدّ وجد، ومن زرع حصد، ومن سار على الدرب وصل»."
  ];

  const DAILY_TIPS = [
    { ar: "💡 نصيحة تقنية: التقط لقطة شاشة للرقم المرجعي فور إرسال أي شكوى، لتتمكن من تتبع الرد وتقييم الخدمة بسهولة.", en: "💡 Tech Tip: Screenshot your reference code right after submitting a complaint to easily track updates." },
    { ar: "⚡ نصيحة كهربائية: افصل الأجهزة الحساسة عند انقطاع الكهرباء أو استخدم جهاز تأخير زمني لحمايتها عند عودة التيار.", en: "⚡ Power Tip: Use delay protectors or unplug sensitive devices during outages to prevent surge damage." },
    { ar: "💧 نصيحة مائية: نظّف خزان مياه الشرب كل 4 إلى 6 أشهر وأحكم إغلاق غطائه لمنع الغبار والطحالب.", en: "💧 Water Tip: Clean your water tank every 4–6 months and keep its lid tightly sealed." },
    { ar: "🪪 نصيحة للوثائق: احتفظ بصور واضحة لهويتك ودفتر العائلة والوثائق الرسمية في مجلد آمن على هاتفك لتسهيل استخراج بدل الضائع عند الحاجة.", en: "🪪 Document Tip: Keep clear digital copies of your ID and Family Book in a secure folder on your phone." },
    { ar: "🔒 نصيحة أمان رقمي: لا تشارك أبداً رمز التحقق (OTP) أو كلمة سرك مع أي شخص؛ الجهات الرسمية لا تطلبها مطلقاً.", en: "🔒 Security Tip: Never share SMS OTP codes or passwords; official offices will never ask for them." },
    { ar: "📢 نصيحة ضد الشائعات: قبل إعادة إرسال أي خبر عاجل على واتساب، تحقّق منه خلال ثوانٍ في «المركز الإعلامي» بالبوابة.", en: "📢 Fact-Check Tip: Before forwarding urgent WhatsApp rumors, verify them in the portal Media Center." },
    { ar: "🔥 نصيحة سلامة: عند شم رائحة غاز، لا تضغط أي مفتاح كهرباء؛ افتح النوافذ وأغلق الأسطوانة فوراً.", en: "🔥 Safety Tip: If you smell gas, never touch light switches; open windows and shut the valve immediately." },
    { ar: "💊 نصيحة صحية: اتصل بالصيدلية المناوبة من دليل البوابة قبل الخروج ليلاً للتأكد من توفر الدواء المطلوب.", en: "💊 Health Tip: Call the on-duty pharmacy from the portal before heading out at night to confirm stock." },
    { ar: "📍 نصيحة للشكاوى: تفعيل الموقع (GPS) وإرفاق صورة نهارية واضحة يختصر وقت وصول ورشة الصيانة إلى النصف.", en: "📍 Complaint Tip: Pinning your GPS location and attaching a clear photo cuts repair response time in half." },
    { ar: "☀️ نصيحة طاقة شمسية: ضع البطاريات في مكان جيد التهوية بعيداً عن الشمس والمواد القابلة للاشتعال، وتفقّد الأقطاب شهرياً.", en: "☀️ Solar Tip: Keep batteries ventilated, shaded, and away from flammable items, and inspect terminals monthly." },
    { ar: "🌿 نصيحة بيئية: إلقاء القمامة في أكياس مغلقة داخل الحاويات وعدم حرق البلاستيك يحمي صحة أطفال الحي.", en: "🌿 Eco Tip: Bag trash tightly in designated bins and avoid burning plastic to protect neighborhood air." },
    { ar: "❄️ نصيحة شتوية: غلّف أنابيب المياه المكشوفة على السطح قبل ليالي الصقيع لحمايتها من التجمّد والانفجار.", en: "❄️ Winter Tip: Insulate exposed rooftop water pipes before freezing nights to prevent bursts." },
    { ar: "📱 نصيحة للبوابة: ثبّت البوابة على شاشة هاتفك الرئيسية لتعمل كتطبيق وتفتح أرقام الطوارئ حتى عند انقطاع الإنترنت.", en: "📱 App Tip: Install the portal on your home screen so emergency numbers remain accessible offline." },
    { ar: "🛒 نصيحة للمستهلك: تحقّق دائماً من تاريخ الانتهاء وسلامة المعلّبات، وبلّغ فوراً عن أي مخالفة تموينية عبر البوابة.", en: "🛒 Consumer Tip: Always check expiry dates and report expired goods through the Complaints page." },
    { ar: "🚗 نصيحة مرورية: خفّف السرعة قرب المدارس والأحياء السكنية، وتفحّص إضاءة المركبة قبل القيادة ليلاً.", en: "🚗 Road Tip: Slow down near schools and residential areas, and inspect headlights before night driving." }
  ];

  // ذاكرة مؤقتة بأعمدة محددة فقط (البند #17)
  const CACHE = {
    loaded: false, faqs: [], utilities: [], pharmacies: [], emergency: [],
    villages: [], bakeries: [], lostfound: [], news: [], markers: []
  };

  async function ensureDataLoaded() {
    if (CACHE.loaded) return;
    const sb = window.portalSupabase;
    if (!sb) { CACHE.loaded = true; return; }
    try {
      const [f, u, p, e, v, b, l, n, m] = await Promise.all([
        sb.from("faqs").select("category,question_ar,answer_ar,question_en,answer_en").eq("is_active", true).order("sort_order"),
        sb.from("utility_schedules").select("utility_type,area_name,area_name_en,schedule_text,schedule_text_en"),
        sb.from("pharmacies").select("name,name_en,address,address_en,phone,is_on_duty_today,shift_date").order("is_on_duty_today", { ascending: false }),
        sb.from("emergency_contacts").select("title,title_en,phone").eq("is_active", true).order("sort_order"),
        sb.from("villages_mukhtars").select("village_name,village_name_en,subdistrict,mukhtar_name,phone"),
        sb.from("bakeries_transit").select("entry_type,name,name_en,working_hours,location_or_route"),
        sb.from("lost_found").select("title,title_en,location").eq("status", "open").limit(15),
        sb.from("news_posts").select("id,title,title_en,summary,summary_en,published_at").order("published_at", { ascending: false }).limit(10),
        sb.from("map_markers").select("name,name_en,category,description,lat,lng").eq("is_active", true)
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
      CACHE.loaded = true;
    } catch (_) {
      CACHE.loaded = true;
    }
  }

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
      test: /(نصيحه|نصائح|ارشاد|توعيه|نصيحه اليوم|عطيني نصيحه|tip|advice)/,
      reply: () => {
        const pick = DAILY_TIPS[Math.floor(Math.random() * DAILY_TIPS.length)];
        return { text: tr(pick.ar, pick.en) };
      }
    },
    {
      test: /(حكمه|مثل|شعر|بيت شعر|زهقان|ملل|quote|wisdom)/,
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
        text: tr("بياناتك ورقم هاتفك سرّية ومحمية تماماً؛ لا يراها أي زائر، وتُستخدم فقط من قِبل الموظف المختص لمتابعة شكواك، ولا يمكن تتبّع الطلب إلا بالرقم المرجعي وآخر 4 أرقام من هاتفك.", "Your data and phone number are strictly confidential and accessible only to authorized staff; tracking requires your reference code and the last 4 phone digits."),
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
        text: tr("عند إغلاق شكواك بحالة «تم الحل»، افتح صفحة «تتبّع طلبك» وأدخل الرقم المرجعي وآخر 4 أرقام من هاتفك، وستظهر لك نجوم التقييم (1 إلى 5) لإرسال أو تعديل رأيك.", "Once your complaint is resolved, open Track Request with your code and last 4 phone digits to submit or update a 1–5 star rating."),
        link: { url: ROOT + "track.html", label: tr("صفحة التتبّع والتقييم", "Track & Rate") }
      })
    },
    {
      test: /(اشعار|اشعارات|تنبيه|ما وصلني|ما عم يوصل|فعل الاشعار|notification|push|alert)/,
      reply: () => ({
        text: tr("لتفعيل الإشعارات: افتح الموقع من متصفح عادي (وليس التصفح الخفي) واضغط «سماح» عند ظهور نافذة الاشتراك. على آيفون يجب تثبيت التطبيق على الشاشة الرئيسية أولاً ثم التفعيل من داخله، وتأكّد من إيقاف وضع عدم الإزعاج.", "To enable push notifications, open the portal in a normal browser window and tap Allow (on iPhone, install to Home Screen first). Ensure Do Not Disturb is off.")
      })
    },
    {
      test: /(بدون نت|بدون انترنت|اوفلاين|انقطع النت|offline|no internet)/,
      reply: () => ({
        text: tr("نعم، تدعم البوابة العمل دون إنترنت (Offline PWA): بعد زيارتها أول مرة تبقى الصفحات الأساسية كأرقام الطوارئ والدوائر والتقويم وآخر الجداول المحفوظة متاحة حتى عند انقطاع الشبكة.", "Yes! Essential pages (Emergency, Offices, Calendar, and cached schedules) work offline via PWA after your first visit.")
      })
    },
    {
      test: /(تطبيق|برنامج|تثبيت|تنزيل|اندرويد|ايفون|apk|app|install|download)/,
      reply: () => ({
        text: tr("لتثبيت البوابة كتطبيق على هاتفك: في أندرويد (Chrome) اضغط القائمة (⋮) ثم «تثبيت التطبيق»، وفي آيفون (Safari) اضغط زر المشاركة ثم «إضافة إلى الشاشة الرئيسية».", "Install as an app: Chrome Android -> Menu -> Install App; Safari iPhone -> Share -> Add to Home Screen."),
        link: { url: ROOT + "android.html", label: tr("خطوات تثبيت التطبيق", "App Install Guide") }
      })
    },
    {
      test: /(انجليزي|انكليزي|تغيير اللغه|عربي|ترجمه|english|language)/,
      reply: () => ({
        text: tr("اضغط على زر «EN» في أعلى الصفحة للتبديل الفوري إلى اللغة الإنجليزية (مع قلب الاتجاه إلى LTR)، واضغط «العربية» للعودة.", "Click the EN / العربية button in the top header to switch languages immediately.")
      })
    },
    {
      test: /(وظيف|وظائف|شغل|فرص عمل|توظيف|تطوع|تقديم طلب عمل|job|career|volunteer)/,
      reply: () => ({
        text: tr("تُعلن جميع مسابقات التوظيف وفرص التطوع الرسمية في منطقة السفيرة عبر قسم «المركز الإعلامي» فور صدورها. ننصحك بتفعيل الإشعارات لتصلك فوراً.", "Official job openings and volunteer opportunities are announced in the Media Center as soon as they open."),
        link: { url: ROOT + "news.html", label: tr("متابعة المركز الإعلامي", "Media Center") }
      })
    },
    {
      test: /(لوحه الاداره|داشبورد|تسجيل دخول|ادمن|موظف|admin|dashboard|login)/,
      reply: () => ({
        text: tr("لوحة الإدارة والعمليات مخصّصة فقط لموظفي ومدراء منطقة السفيرة المخوّلين بحسابات رسمية. أما المواطن فلا يحتاج إلى أي تسجيل دخول لاستخدام جميع خدمات البوابة.", "The Admin Dashboard is restricted to authorized staff. Citizens do not need an account to use any portal service.")
      })
    },
    {
      test: /(هويه|بطاقه شخصيه|بدل ضائع|ولاده|مولود|زواج|طلاق|وفاه|دفتر عائله|اخراج قيد|بيان عائلي|نفوس|سجل مدني|civil registry|id card|birth|marriage)/,
      reply: () => ({
        text: tr("تضم صفحة «السجل المدني» قائمة كاملة بالأوراق المطلوبة ومدة الإنجاز لـ 8 معاملات (إخراج القيد، البيان العائلي، الهوية، دفتر العائلة، الولادة، الزواج، الطلاق، والوفاة) مع أوقات الدوام الرسمي.", "Check the Civil Registry page for required documents and processing times for all 8 civil transactions."),
        link: { url: ROOT + "offices/civil-registry.html", label: tr("فتح صفحة السجل المدني", "Open Civil Registry") }
      })
    },
    {
      test: /(بريد|سيريتل|بايميرا|صراف|فواتير|حواله|pos|paymera|post office)/,
      reply: () => ({
        text: tr("يقدّم مكتب بريد السفيرة خدمات تسديد فواتير سيريتل، الصراف العقاري (POS)، وخدمة المدفوعات الإلكترونية (PAYMERA) خلال أوقات الدوام الرسمي.", "Al-Safira Post Office offers Syriatel bill payments, Real Estate Bank POS, and PAYMERA e-payments."),
        link: { url: ROOT + "offices/post.html", label: tr("خدمات مكتب البريد", "Post Office Services") }
      })
    },
    {
      test: /(رخصه بناء|ترميم|رخصه محل|افاده سكن|مخطط تنظيمي|حاسبه البناء|طوابق|ضابطه البناء|عقار|مخالفه|municipality|permit|urban plan|build)/,
      reply: () => ({
        text: tr("يمكنك حساب المساحة المسموح ببنائها عبر «حاسبة البناء» في صفحة المخطط التنظيمي، والاطلاع على أوراق رخص البناء والترميم والمحلات في صفحة بلدية السفيرة.", "Estimate allowed area with the Building Calculator on the Urban Plan page, or check permit documents on the Municipality page."),
        extraLinks: [
          { url: ROOT + "plan.html", label: tr("المخطط التنظيمي والحاسبة", "Urban Plan & Calculator") },
          { url: ROOT + "offices/municipality.html", label: tr("خدمات بلدية السفيرة", "Municipality Services") }
        ]
      })
    },
    {
      test: /(زباله|قمامه|نظافه|حفره|زفت|طريق|اناره|لمبه|شارع|صرف صحي|مجاري|تسريب|garbage|streetlight|pothole|sewage)/,
      reply: () => ({
        text: tr("للإبلاغ عن أعطال النظافة أو الإنارة أو الطرق أو الصرف الصحي، أرسل شكوى وحدّد موقع العطل مباشرة على الخريطة مع صورة إن أمكن ليتم توجيه الورشة المختصة فوراً.", "Report cleaning, lighting, road, or sewage issues via the Complaints form with a map pin and optional photo."),
        link: { url: ROOT + "complaints/new.html", label: tr("الإبلاغ عن العطل الآن", "Report Issue Now") }
      })
    },
    {
      test: /(عن السفيره|اين تقع السفيره|وين السفيره|معلومات عن السفيره|نواحي السفيره|سكان السفيره|about safira|where is safira)/,
      reply: () => ({
        text: tr("منطقة السفيرة هي إحدى المناطق الإدارية في ريف حلب الجنوبي الشرقي في سوريا، وتضم مركز مدينة السفيرة وعدة نواحٍ وبلدات منها خناصر وبنان الحص والحاجب وتل عرن وتل حاصل.", "Al-Safira District is located in southeastern Aleppo Governorate, Syria, covering Al-Safira city and subdistricts including Khanasir, Banan al-Hoss, and Al-Hajib."),
        link: { url: ROOT + "about.html", label: tr("المزيد عن منطقة السفيرة", "About Al-Safira") }
      })
    },
    {
      test: /(مدير المنطقه|حجز موعد|لقاء|مقابله|تواصل|واتساب الاداره|فيسبوك|مكتب المدير|meeting|director|contact)/,
      reply: () => ({
        text: tr("يمكنك حجز لقاء مع مدير منطقة السفيرة أو مراسلة الإدارة مباشرة عبر واتساب من صفحة اللقاءات والتواصل.", "Book a meeting with the Al-Safira District Director directly from the Meetings page."),
        link: { url: ROOT + "meetings.html", label: tr("حجز لقاء / تواصل معنا", "Book a Meeting") }
      })
    },
    {
      test: /(اقترح|مقترح|مشروع|فعاليه|مبادره|نشاط|proposal|project|event)/,
      reply: () => ({
        text: tr("نرحّب بجميع المبادرات والأفكار الخدمية والثقافية! أرسل مقترحك من الروابط أدناه واحصل على رقم مرجعي للمتابعة.", "We welcome community ideas! Submit a project or cultural event proposal below."),
        extraLinks: [
          { url: ROOT + "proposals/project/new.html", label: tr("اقترح مشروعاً", "Propose a Project") },
          { url: ROOT + "proposals/event/new.html", label: tr("اقترح فعالية", "Propose an Event") }
        ]
      })
    },
    {
      test: /(صلاه|اذان|فجر|ظهر|عصر|مغرب|عشاء|تقويم|هجري|رمضان|امساكيه|عيد|prayer|calendar|ramadan)/,
      reply: () => ({
        text: tr("تجد أوقات الصلاة الدقيقة المحسوبة لإحداثيات مدينة السفيرة، والتقويم الهجري والميلادي، ومحوّل التاريخ، وإمساكية رمضان داخل صفحة التقويم.", "View accurate Al-Safira prayer times, Hijri/Gregorian calendar, and date converter on the Calendar page."),
        link: { url: ROOT + "calendar.html", label: tr("التقويم وأوقات الصلاة", "Calendar & Prayer Times") }
      })
    }
  ];

  async function generateAnswer(rawQuestion) {
    await ensureDataLoaded();
    const qNorm = normalize(rawQuestion);
    const qTokens = tokenize(rawQuestion);

    // 1. عمليات حسابية بسيطة
    const mathMatch = qNorm.match(/(\d+(?:\.\d+)?)\s*([+\-*/×÷])\s*(\d+(?:\.\d+)?)/);
    if (mathMatch) {
      const a = parseFloat(mathMatch[1]), op = mathMatch[2], b = parseFloat(mathMatch[3]);
      let res = null;
      if (op === "+") res = a + b;
      else if (op === "-") res = a - b;
      else if (op === "*" || op === "×") res = a * b;
      else if ((op === "/" || op === "÷") && b !== 0) res = +(a / b).toFixed(4);
      if (res !== null) return { text: tr(`الناتج هو: ${res}`, `The result is: ${res}`) };
    }

    // 2. البيانات الحيّة المباشرة من Supabase
    if (/(كهربا|تقنين|تغذيه|ضو|امبير|مياه|ميه|مي |ضخ|حنفيه|power|electric|water)/.test(qNorm)) {
      const wantElec = /(كهربا|تقنين|تغذيه|ضو|امبير|power|electric)/.test(qNorm);
      const wantWater = /(مياه|ميه|مي |ضخ|حنفيه|water)/.test(qNorm);
      const pool = CACHE.utilities.filter((u) => (wantElec && !wantWater ? u.utility_type === "electricity" : wantWater && !wantElec ? u.utility_type === "water" : true));
      const areaMatches = pool.filter((u) => scoreMatch(qTokens, `${u.area_name} ${u.area_name_en}`) >= 0.7);
      const shown = (areaMatches.length ? areaMatches : pool).slice(0, 4);
      if (shown.length) {
        const lines = shown.map((u) => `• <strong>${esc(tr(u.area_name, u.area_name_en))}</strong>: ${esc(tr(u.schedule_text, u.schedule_text_en))}`);
        return {
          html: `${tr("أحدث جداول التغذية المسجّلة:", "Latest live schedules:")}<br>${lines.join("<br>")}`,
          link: { url: ROOT + "utilities.html", label: tr("فتح جدول الكهرباء والمياه كاملاً", "Full Power & Water Page") }
        };
      }
    }

    if (/(صيدلي|دوا|مناوب|pharmac)/.test(qNorm)) {
      const todayStr = new Date().toISOString().slice(0, 10);
      const duty = CACHE.pharmacies.filter((p) => p.is_on_duty_today || p.shift_date === todayStr);
      const list = (duty.length ? duty : CACHE.pharmacies).slice(0, 3);
      if (list.length) {
        const lines = list.map((p) => `• <strong>${esc(tr(p.name, p.name_en))}</strong>${p.address ? " — " + esc(tr(p.address, p.address_en)) : ""}${p.phone ? ` (<bdi dir="ltr">${esc(p.phone)}</bdi>)` : ""}`);
        return {
          html: `${tr("الصيدليات المناوبة اليوم:", "Today's on-duty pharmacies:")}<br>${lines.join("<br>")}`,
          link: { url: ROOT + "pharmacies.html", label: tr("جدول الصيدليات المناوبة", "All Pharmacy Shifts") }
        };
      }
    }

    if (/(طواري|اسعاف|اطفا|دفاع مدني|شرطه|امن|حريق|مشفى|رقم الطواري|emergency|ambulance|fire|police)/.test(qNorm)) {
      const list = CACHE.emergency.slice(0, 5);
      if (list.length) {
        const lines = list.map((e) => {
          const tel = safeTel(e.phone);
          const phoneHtml = tel
            ? `<a href="tel:${encodeURIComponent(tel)}" dir="ltr" style="color:#054239;font-weight:700">${esc(e.phone)}</a>`
            : `<bdi dir="ltr">${esc(e.phone)}</bdi>`;
          return `• <strong>${esc(tr(e.title, e.title_en))}</strong>: ${phoneHtml}`;
        });
        return {
          html: `${tr("أرقام الطوارئ المباشرة في منطقة السفيرة:", "Al-Safira Emergency Numbers:")}<br>${lines.join("<br>")}`,
          link: { url: ROOT + "emergency.html", label: tr("كل أرقام الطوارئ", "All Emergency Contacts") }
        };
      }
    }

    if (/(مفقود|ضايع|ضاع|لقيت|موجود|هويه ضايعه|جواز ضايع|lost|found)/.test(qNorm)) {
      const list = CACHE.lostfound.slice(0, 3);
      const extra = list.length ? "<br>" + list.map((x) => `• <strong>${esc(tr(x.title, x.title_en))}</strong> (${esc(x.location || "السفيرة")})`).join("<br>") : "";
      return {
        html: `${tr("يمكنك البحث في سجل المفقودات والوثائق لدى مديرية أمن السفيرة، أو تسليم ما وجدته لمكتب المفقودات:", "Check the official Lost & Found registry:")}${extra}`,
        link: { url: ROOT + "lost-found.html", label: tr("فتح دليل المفقودات", "Open Lost & Found") }
      };
    }

    if (/(فرن|افران|خبز|ربطه|كراج|مواصلات|باص|سرفيس|حلب|bakery|transit|bus)/.test(qNorm)) {
      const wantBakery = /(فرن|افران|خبز|ربطه|bakery)/.test(qNorm);
      const wantTransit = /(كراج|مواصلات|باص|سرفيس|حلب|transit|bus)/.test(qNorm);
      const pool = CACHE.bakeries.filter((x) => (wantBakery && !wantTransit ? x.entry_type === "bakery" : wantTransit && !wantBakery ? x.entry_type === "transit" : true)).slice(0, 4);
      if (pool.length) {
        const lines = pool.map((x) => `• <strong>${esc(tr(x.name, x.name_en))}</strong>: ${esc(x.working_hours)} (${esc(x.location_or_route)})`);
        return {
          html: `${tr("معلومات الأفران والمواصلات:", "Bakeries & Transit:")}<br>${lines.join("<br>")}`,
          link: { url: ROOT + "bakeries-transit.html", label: tr("دليل الأفران والمواصلات", "Bakeries & Transit Page") }
        };
      }
    }

    if (/(قريه|قرى|مختار|مخاتير|ناحيه|تل عرن|تل حاصل|خناصر|بنان|حاجب|village|mukhtar)/.test(qNorm)) {
      const matched = CACHE.villages.filter((v) => scoreMatch(qTokens, `${v.village_name} ${v.village_name_en} ${v.subdistrict}`) >= 0.7);
      const list = (matched.length ? matched : CACHE.villages).slice(0, 4);
      if (list.length) {
        const lines = list.map((v) => `• <strong>${esc(tr(v.village_name, v.village_name_en))}</strong> (${esc(v.subdistrict)}) — ${esc(v.mukhtar_name || "—")}${v.phone ? ` · <bdi dir="ltr">${esc(v.phone)}</bdi>` : ""}`);
        return {
          html: `${tr("دليل القرى والمخاتير:", "Villages & Mukhtars:")}<br>${lines.join("<br>")}`,
          link: { url: ROOT + "villages.html", label: tr("دليل القرى كاملاً", "Villages Directory") }
        };
      }
    }

    if (/(اخبار|خبر|تعميم|جديد|اعلان|قرار|news|circular|announcement)/.test(qNorm)) {
      const list = CACHE.news.slice(0, 3);
      if (list.length) {
        const lines = list.map((p) => `• <a href="${ROOT}post.html?id=${encodeURIComponent(p.id)}" style="color:#054239;font-weight:700;text-decoration:underline">${esc(tr(p.title, p.title_en))}</a> (${esc(p.published_at || "")})`);
        return {
          html: `${tr("أحدث الأخبار والتعميمات الرسمية:", "Latest official news & circulars:")}<br>${lines.join("<br>")}`,
          link: { url: ROOT + "news.html", label: tr("المركز الإعلامي", "Media Center") }
        };
      }
    }

    if (/(خريطه|مكان|موقع|عنوان|وين صاير|اتجاهات|map|location|where)/.test(qNorm)) {
      const matched = CACHE.markers
        .filter((m) => Number.isFinite(Number(m.lat)) && Number.isFinite(Number(m.lng)) && scoreMatch(qTokens, `${m.name} ${m.name_en} ${m.category} ${m.description}`) >= 0.8)
        .slice(0, 3);
      if (matched.length) {
        const lines = matched.map((m) => `• <strong>${esc(tr(m.name, m.name_en))}</strong> (${esc(m.category)}) — <a href="https://www.google.com/maps/dir/?api=1&destination=${Number(m.lat)},${Number(m.lng)}" target="_blank" rel="noopener noreferrer" style="color:#054239;font-weight:700;text-decoration:underline">${tr("الاتجاهات ↗", "Directions ↗")}</a>`);
        return {
          html: `${tr("المواقع المطابقة على خريطة السفيرة:", "Matching map locations:")}<br>${lines.join("<br>")}`,
          link: { url: ROOT + "index.html#site-map-title", label: tr("خريطة السفيرة التفاعلية", "Interactive Map") }
        };
      }
    }

    // 3. البحث في الأسئلة الشائعة (faqs) عند التطابق العالي
    let bestFaq = null, bestFaqScore = 0;
    for (const f of CACHE.faqs) {
      const combined = `${f.category} ${f.question_ar} ${f.answer_ar} ${f.question_en} ${f.answer_en}`;
      const sc = Math.max(scoreMatch(qTokens, `${f.question_ar} ${f.question_en} ${f.category}`) * 1.4, scoreMatch(qTokens, combined));
      if (sc > bestFaqScore) { bestFaqScore = sc; bestFaq = f; }
    }
    if (bestFaq && bestFaqScore >= 1.8) {
      return {
        html: `<strong>${esc(tr(bestFaq.question_ar, bestFaq.question_en))}</strong><br>${esc(tr(bestFaq.answer_ar, bestFaq.answer_en))}`,
        link: { url: ROOT + "faq.html", label: tr("كل الأسئلة الشائعة", "All FAQs") }
      };
    }

    // 4. فحص الأسئلة البديهية والنصائح
    for (const item of BUILT_IN_INTENTS) {
      if (item.test.test(qNorm)) return item.reply();
    }

    // 5. تطابق متوسط مع الأسئلة الشائعة أو الأخبار
    if (bestFaq && bestFaqScore >= 0.9) {
      return {
        html: `<strong>${esc(tr(bestFaq.question_ar, bestFaq.question_en))}</strong><br>${esc(tr(bestFaq.answer_ar, bestFaq.answer_en))}`,
        link: { url: ROOT + "faq.html", label: tr("كل الأسئلة الشائعة", "All FAQs") }
      };
    }

    let bestNews = null, bestNewsScore = 0;
    for (const p of CACHE.news) {
      const sc = scoreMatch(qTokens, `${p.title} ${p.title_en} ${p.summary} ${p.summary_en}`);
      if (sc > bestNewsScore) { bestNewsScore = sc; bestNews = p; }
    }
    if (bestNews && bestNewsScore >= 1.0) {
      return {
        html: `<strong>${esc(tr(bestNews.title, bestNews.title_en))}</strong><br>${esc(tr(bestNews.summary, bestNews.summary_en))}`,
        link: { url: `${ROOT}post.html?id=${encodeURIComponent(bestNews.id)}`, label: tr("قراءة الخبر كاملاً", "Read Full Post") }
      };
    }

    // 6. اختصارات الشكاوى والتتبّع العامة
    if (/(شكوى|بلاغ|عطل|مشكله|اشتكي|complaint|report)/.test(qNorm)) {
      return {
        text: tr("يمكنك إرسال شكوى مع تحديد الموقع على الخريطة وصورة لتحصل فوراً على رقم مرجعي (SF) للمتابعة.", "Submit a geolocated complaint with an optional photo to get an SF tracking code."),
        link: { url: ROOT + "complaints/new.html", label: tr("تقديم شكوى الآن", "Submit Complaint") }
      };
    }
    if (/(تتبع|متابعه|رقم مرجعي|حاله الطلب|وين صارت شكواي|track)/.test(qNorm)) {
      return {
        text: tr("ادخل الرقم المرجعي وآخر 4 أرقام من هاتفك في صفحة التتبّع لمعرفة حالة طلبك والرد الرسمي.", "Enter your reference code and last 4 phone digits on the Track Request page."),
        link: { url: ROOT + "track.html", label: tr("تتبّع طلبك", "Track Request") }
      };
    }

    // 7. في حال عدم وجود مطابقة
    return {
      html: tr(
        "لم أجد إجابة دقيقة لهذا السؤال حالياً، لكن يمكنك البحث في البوابة أو تجربة أحد المواضيع الشائعة أدناه:",
        "I could not find an exact match yet. Try searching the portal or use the quick links below:"
      ),
      extraLinks: [
        { url: ROOT + "search.html?q=" + encodeURIComponent(rawQuestion), label: tr("بحث في البوابة", "Search Portal") },
        { url: ROOT + "faq.html", label: tr("الأسئلة الشائعة", "Browse FAQs") },
        { url: ROOT + "complaints/new.html", label: tr("تقديم استفسار / شكوى", "Submit Inquiry") }
      ]
    };
  }

  async function typeHtmlNodes(sourceNode, targetParent, speedMs, scrollEl) {
    for (const child of Array.from(sourceNode.childNodes)) {
      if (child.nodeType === Node.TEXT_NODE) {
        const txtNode = document.createTextNode("");
        targetParent.appendChild(txtNode);
        for (const ch of Array.from(child.nodeValue || "")) {
          txtNode.nodeValue += ch;
          scrollEl.scrollTop = scrollEl.scrollHeight;
          await sleep(speedMs);
        }
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        const clone = child.cloneNode(false);
        targetParent.appendChild(clone);
        if (child.tagName === "BR") {
          scrollEl.scrollTop = scrollEl.scrollHeight;
          await sleep(speedMs * 2);
        } else {
          await typeHtmlNodes(child, clone, speedMs, scrollEl);
        }
      }
    }
  }

  const style = document.createElement("style");
  style.textContent = `
    #sf-ai-btn{position:fixed;bottom:82px;inset-inline-start:18px;z-index:9990;background:#072721;color:#fff;border:2px solid #B59B6B;border-radius:999px;padding:10px 16px;font:700 13.5px/1.2 inherit;display:flex;align-items:center;gap:8px;cursor:pointer;box-shadow:0 8px 24px rgba(7,39,33,.32);transition:transform .18s}
    #sf-ai-btn:hover{transform:translateY(-2px);background:#054239}
    #sf-ai-box{position:fixed;bottom:138px;inset-inline-start:18px;z-index:9991;width:min(370px,calc(100vw - 28px));height:min(520px,calc(100vh - 170px));background:#f6f5ef;border:1.5px solid #B59B6B;border-radius:18px;box-shadow:0 20px 50px rgba(7,39,33,.3);display:none;flex-direction:column;overflow:hidden}
    #sf-ai-box.is-open{display:flex}
    .sf-ai-hd{background:#072721;color:#fff;padding:12px 14px;display:flex;align-items:center;justify-content:space-between;border-bottom:2px solid #B59B6B}
    .sf-ai-hd strong{font-size:14.5px;display:block}
    .sf-ai-hd small{font-size:11.5px;color:#d8c294}
    .sf-ai-close{background:rgba(255,255,255,.14);border:0;color:#fff;width:30px;height:30px;border-radius:8px;cursor:pointer;font-size:16px}
    .sf-ai-msgs{flex:1;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:10px}
    .sf-msg{max-width:88%;padding:9px 12px;border-radius:13px;font-size:13.2px;line-height:1.6;word-wrap:break-word}
    .sf-msg-bot{align-self:flex-start;background:#fff;color:#161817;border:1px solid #e4dfd2;border-start-start-radius:4px}
    .sf-msg-usr{align-self:flex-end;background:#054239;color:#fff;border-start-end-radius:4px}
    .sf-msg.is-typing .sf-msg-body::after{content:"▍";display:inline-block;margin-inline-start:2px;color:#B59B6B;animation:sfBlink .7s infinite}
    .sf-thinking{display:inline-flex;align-items:center;gap:6px;color:#555;font-size:12.5px}
    .sf-dots{display:inline-flex;gap:4px}
    .sf-dots span{width:6px;height:6px;border-radius:50%;background:#B59B6B;animation:sfBounce 1.1s infinite ease-in-out}
    .sf-dots span:nth-child(2){animation-delay:.18s}
    .sf-dots span:nth-child(3){animation-delay:.36s}
    @keyframes sfBounce{0%,80%,100%{transform:translateY(0);opacity:.4}40%{transform:translateY(-5px);opacity:1}}
    @keyframes sfBlink{0%,50%{opacity:1}51%,100%{opacity:0}}
    .sf-ai-links{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
    .sf-ai-link{display:inline-block;background:#f5efe2;color:#072721;border:1px solid #B59B6B;padding:4px 10px;border-radius:8px;font-size:12px;font-weight:700;text-decoration:none}
    .sf-ai-link:hover{background:#B59B6B}
    .sf-ai-chips{padding:6px 10px;display:flex;gap:6px;overflow-x:auto;background:#fff;border-top:1px solid #e4dfd2;scrollbar-width:none}
    .sf-ai-chip{flex:0 0 auto;background:#f6f5ef;border:1px solid #d8cfb9;color:#072721;border-radius:999px;padding:4px 10px;font-size:12px;font-weight:600;cursor:pointer}
    .sf-ai-chip:hover{background:#e7f1ef;border-color:#054239}
    .sf-ai-form{display:flex;gap:6px;padding:9px 10px;background:#fff;border-top:1px solid #e4dfd2}
    .sf-ai-form input{flex:1;border:1.5px solid #d8cfb9;border-radius:10px;padding:7px 11px;font:inherit;font-size:13.2px;outline:none}
    .sf-ai-form input:focus{border-color:#054239}
    .sf-ai-form button{background:#072721;color:#fff;border:0;border-radius:10px;padding:0 14px;font:700 13px inherit;cursor:pointer}
    .sf-ai-form button:disabled{opacity:.55;cursor:not-allowed}
    @media(min-width:900px){#sf-ai-btn{bottom:24px}#sf-ai-box{bottom:82px}}
  `;
  document.head.appendChild(style);

  const root = document.createElement("div");
  root.id = "sf-ai-root";
  root.innerHTML = `
    <button type="button" id="sf-ai-btn" aria-label="المساعد الذكي">
      <span>💬</span><span id="sf-ai-btn-lbl">${tr("المساعد الذكي", "Smart Assistant")}</span>
    </button>
    <section id="sf-ai-box" aria-label="محادثة المساعد الذكي">
      <div class="sf-ai-hd">
        <div>
          <strong id="sf-ai-title">${tr("مساعد بوابة منطقة السفيرة", "Al-Safira Smart Assistant")}</strong>
          <small id="sf-ai-sub">${tr("إجابات فورية من البيانات الرسمية", "Instant answers from official data")}</small>
        </div>
        <button type="button" class="sf-ai-close" id="sf-ai-close" aria-label="إغلاق">✕</button>
      </div>
      <div class="sf-ai-msgs" id="sf-ai-msgs"></div>
      <div class="sf-ai-chips" id="sf-ai-chips"></div>
      <form class="sf-ai-form" id="sf-ai-form">
        <input type="text" id="sf-ai-in" autocomplete="off" placeholder="${tr("اكتب سؤالك هنا…", "Type your question…")}">
        <button type="submit" id="sf-ai-send">${tr("إرسال", "Send")}</button>
      </form>
    </section>
  `;
  document.body.appendChild(root);

  const btn = document.getElementById("sf-ai-btn");
  const box = document.getElementById("sf-ai-box");
  const msgs = document.getElementById("sf-ai-msgs");
  const chipsBox = document.getElementById("sf-ai-chips");
  const form = document.getElementById("sf-ai-form");
  const input = document.getElementById("sf-ai-in");
  const sendBtn = document.getElementById("sf-ai-send");
  let isBusy = false;

  function renderChips() {
    const items = isEn()
      ? ["Tip of the Day", "Are offices open now?", "Electricity & Water", "On-Duty Pharmacy", "Emergency Numbers", "Submit Complaint"]
      : ["نصيحة اليوم", "الدوائر مفتوحة الآن؟", "جدول الكهرباء والمياه", "الصيدلية المناوبة اليوم", "أرقام الطوارئ", "كيف أقدم شكوى؟"];
    chipsBox.innerHTML = items.map((q) => `<button type="button" class="sf-ai-chip">${esc(q)}</button>`).join("");
    chipsBox.querySelectorAll(".sf-ai-chip").forEach((c) => c.addEventListener("click", () => handleSend(c.textContent)));
  }

  function addStaticMessage(sender, text) {
    const div = document.createElement("div");
    div.className = "sf-msg " + (sender === "user" ? "sf-msg-usr" : "sf-msg-bot");
    div.textContent = text;
    msgs.appendChild(div);
    msgs.scrollTop = msgs.scrollHeight;
    return div;
  }

  async function handleSend(text) {
    const q = String(text || "").trim();
    if (!q || isBusy) return;
    isBusy = true;
    sendBtn.disabled = true;

    addStaticMessage("user", q);
    input.value = "";

    const thinkMs = Math.max(1000, Math.round((q.length / 10) * 1000));
    const botDiv = document.createElement("div");
    botDiv.className = "sf-msg sf-msg-bot";
    botDiv.innerHTML = `<span class="sf-thinking">${tr("جارٍ التفكير", "Thinking")}<span class="sf-dots"><span></span><span></span><span></span></span></span>`;
    msgs.appendChild(botDiv);
    msgs.scrollTop = msgs.scrollHeight;

    const [ans] = await Promise.all([generateAnswer(q), sleep(thinkMs)]);

    const temp = document.createElement("div");
    if (ans.html) temp.innerHTML = ans.html;
    else temp.textContent = ans.text || "";

    botDiv.innerHTML = `<span class="sf-msg-body"></span>`;
    botDiv.classList.add("is-typing");
    await typeHtmlNodes(temp, botDiv.querySelector(".sf-msg-body"), 22, msgs);
    botDiv.classList.remove("is-typing");

    const links = ans.extraLinks || (ans.link ? [ans.link] : []);
    if (links.length) {
      const lwrap = document.createElement("div");
      lwrap.className = "sf-ai-links";
      lwrap.innerHTML = links.map((l) => `<a class="sf-ai-link" href="${esc(l.url)}">${esc(l.label)} ↗</a>`).join("");
      botDiv.appendChild(lwrap);
      msgs.scrollTop = msgs.scrollHeight;
    }

    isBusy = false;
    sendBtn.disabled = false;
    input.focus();
  }

  btn.addEventListener("click", () => {
    const open = box.classList.toggle("is-open");
    if (open) {
      ensureDataLoaded();
      if (!msgs.children.length) {
        addStaticMessage("bot", tr("مرحباً بك! أنا المساعد الذكي لبوابة منطقة السفيرة. اسألني أي سؤال أو اختر من الأزرار أدناه:", "Hello! I am the Al-Safira Portal Assistant. Ask me anything or pick a topic below:"));
      }
      input.focus();
    }
  });
  document.getElementById("sf-ai-close").addEventListener("click", () => box.classList.remove("is-open"));
  form.addEventListener("submit", (e) => { e.preventDefault(); handleSend(input.value); });

  renderChips();
  window.addEventListener("portal:langchange", () => {
    document.getElementById("sf-ai-btn-lbl").textContent = tr("المساعد الذكي", "Smart Assistant");
    document.getElementById("sf-ai-title").textContent = tr("مساعد بوابة منطقة السفيرة", "Al-Safira Smart Assistant");
    document.getElementById("sf-ai-sub").textContent = tr("إجابات فورية من البيانات الرسمية", "Instant answers from official data");
    input.placeholder = tr("اكتب سؤالك هنا…", "Type your question…");
    sendBtn.textContent = tr("إرسال", "Send");
    renderChips();
  });
})();
