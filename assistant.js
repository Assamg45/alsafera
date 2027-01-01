// ============================================================
// المساعد الذكي المحلي - بوابة منطقة السفيرة الرقمية (بدون API)
// يبحث في الأسئلة الشائعة وجداول الكهرباء والمياه والصيدليات والطوارئ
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

  // حساب المسار الجذري تلقائياً ليعمل من الصفحة الرئيسية والصفحات الفرعية
  const getRoot = () => {
    const sc = document.querySelector('script[src*="assistant.js"], script[src*="portal-supabase.js"]');
    if (sc) {
      const src = sc.getAttribute("src") || "";
      return src.replace(/(assistant|portal-supabase)\.js.*$/, "");
    }
    return "./";
  };
  const ROOT = getRoot();

  // تطبيع النص العربي (توحيد الهمزات والتاء والياء وحذف التشكيل و"ال" التعريف)
  const STOP_WORDS = new Set([
    "في", "من", "على", "الى", "عن", "مع", "هل", "ما", "كيف", "وين", "اين", "متى",
    "ايمتى", "شو", "بدي", "اريد", "ممكن", "لو", "سمحت", "منطقة", "السفيره", "سفيره",
    "اليوم", "الان", "هلق", "عن", "هي", "هو", "عن", "the", "is", "are", "how", "what", "where", "when", "in", "of", "to"
  ]);

  function normalize(text) {
    return String(text || "")
      .toLowerCase()
      .replace(/[\u064B-\u065F\u0670]/g, "") // حذف التشكيل
      .replace(/[أإآ]/g, "ا")
      .replace(/ة/g, "ه")
      .replace(/ى/g, "ي")
      .replace(/ؤ/g, "و")
      .replace(/ئ/g, "ي")
      .replace(/[^\u0600-\u06FFa-z0-9\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function tokenize(text) {
    return normalize(text)
      .split(" ")
      .map((w) => (w.length > 3 && w.startsWith("ال") ? w.slice(2) : w))
      .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
  }

  // حساب درجة التشابه بين سؤال المواطن وأي نص مخزّن
  function scoreMatch(queryTokens, targetText) {
    if (!queryTokens.length) return 0;
    const normTarget = normalize(targetText);
    const targetTokens = new Set(tokenize(targetText));
    let score = 0;
    for (const qt of queryTokens) {
      if (targetTokens.has(qt)) {
        score += 3;
      } else if (normTarget.includes(qt)) {
        score += 1.8;
      } else {
        for (const tt of targetTokens) {
          if (qt.length >= 3 && (tt.startsWith(qt) || qt.startsWith(tt))) {
            score += 1.2;
            break;
          }
        }
      }
    }
    return score / queryTokens.length;
  }

  // ذاكرة مؤقتة لبيانات Supabase أثناء الجلسة
  const CACHE = { loaded: false, faqs: [], utilities: [], pharmacies: [], emergency: [], villages: [], bakeries: [], lostfound: [] };

  async function ensureDataLoaded() {
    if (CACHE.loaded) return;
    const sb = window.portalSupabase;
    if (!sb) { CACHE.loaded = true; return; }
    try {
      const [f, u, p, e, v, b, l] = await Promise.all([
        sb.from("faqs").select("*").eq("is_active", true).order("sort_order"),
        sb.from("utility_schedules").select("*"),
        sb.from("pharmacies").select("*").order("is_on_duty_today", { ascending: false }),
        sb.from("emergency_contacts").select("*").eq("is_active", true).order("sort_order"),
        sb.from("villages_mukhtars").select("*"),
        sb.from("bakeries_transit").select("*"),
        sb.from("lost_found").select("*").eq("status", "open").limit(15)
      ]);
      CACHE.faqs = f.data || [];
      CACHE.utilities = u.data || [];
      CACHE.pharmacies = p.data || [];
      CACHE.emergency = e.data || [];
      CACHE.villages = v.data || [];
      CACHE.bakeries = b.data || [];
      CACHE.lostfound = l.data || [];
      CACHE.loaded = true;
    } catch (err) {
      console.warn("Assistant cache load error:", err);
    }
  }

  // محرك الإجابة الذكي المحلي
  async function generateAnswer(rawQuestion) {
    await ensureDataLoaded();
    const qNorm = normalize(rawQuestion);
    const qTokens = tokenize(rawQuestion);

    // 1. التحيات والشكر
    if (/^(مرحبا|اهلا|السلام عليكم|مساء الخير|صباح الخير|هاي|هلو|hi|hello)/.test(qNorm)) {
      return {
        text: tr(
          "أهلاً بك في بوابة منطقة السفيرة الرقمية! يمكنك سؤالي عن الكهرباء والمياه، الصيدلية المناوبة، أرقام الطوارئ، تقديم أو تتبّع شكوى، الأفران والمواصلات، المفقودات، أو أي معاملة رسمية.",
          "Welcome to Al-Safira Digital Portal! Ask me about electricity/water schedules, on-duty pharmacies, emergency contacts, complaints, bakeries/transit, or official services."
        )
      };
    }
    if (/^(شكرا|مشكور|يعطيك العافيه|يسلمو|thanks|thank you)/.test(qNorm)) {
      return { text: tr("على الرحب والسعة! نحن دائماً في خدمة أهالي منطقة السفيرة.", "You're welcome! Always happy to help Al-Safira residents.") };
    }

    // 2. أسئلة الكهرباء والمياه (من جدول utility_schedules مباشرةً)
    if (/(كهربا|تقنين|تغذيه|مياه|ميه|مي |ضخ|power|electric|water)/.test(qNorm)) {
      const wantElec = /(كهربا|تقنين|تغذيه|power|electric)/.test(qNorm);
      const wantWater = /(مياه|ميه|ضخ|water)/.test(qNorm);
      let pool = CACHE.utilities.filter((u) => {
        if (wantElec && !wantWater) return u.utility_type === "electricity";
        if (wantWater && !wantElec) return u.utility_type === "water";
        return true;
      });
      // البحث عن اسم حي أو قرية محددة داخل السؤال
      const areaMatches = pool.filter((u) => scoreMatch(qTokens, `${u.area_name} ${u.area_name_en}`) >= 0.7);
      const shown = (areaMatches.length ? areaMatches : pool).slice(0, 4);
      if (shown.length) {
        const lines = shown.map((u) => `• <strong>${esc(tr(u.area_name, u.area_name_en))}</strong>: ${esc(tr(u.schedule_text, u.schedule_text_en))}`);
        return {
          html: `${tr("إليك أحدث جداول التغذية المسجّلة:", "Here are the latest schedules:")}<br>${lines.join("<br>")}`,
          link: { url: ROOT + "utilities.html", label: tr("فتح صفحة الكهرباء والمياه كاملة", "Open Full Power & Water Page") }
        };
      }
      return {
        text: tr("يمكنك الاطلاع على أحدث ساعات الكهرباء والمياه من الصفحة المخصصة.", "Check the dedicated Power & Water page for live schedules."),
        link: { url: ROOT + "utilities.html", label: tr("جدول الكهرباء والمياه", "Power & Water Schedules") }
      };
    }

    // 3. الصيدلية المناوبة (من جدول pharmacies)
    if (/(صيدلي|دوا|مناوب|pharmac)/.test(qNorm)) {
      const todayStr = new Date().toISOString().slice(0, 10);
      const duty = CACHE.pharmacies.filter((p) => p.is_on_duty_today || p.shift_date === todayStr);
      const list = (duty.length ? duty : CACHE.pharmacies).slice(0, 3);
      if (list.length) {
        const lines = list.map((p) => `• <strong>${esc(tr(p.name, p.name_en))}</strong>${p.address ? " — " + esc(tr(p.address, p.address_en)) : ""}${p.phone ? ` (<bdi dir="ltr">${esc(p.phone)}</bdi>)` : ""}`);
        return {
          html: `${tr("الصيدليات المناوبة اليوم في السفيرة:", "Today's on-duty pharmacies in Al-Safira:")}<br>${lines.join("<br>")}`,
          link: { url: ROOT + "pharmacies.html", label: tr("جدول الصيدليات المناوبة", "All Pharmacy Shifts") }
        };
      }
    }

    // 4. أرقام الطوارئ (من جدول emergency_contacts)
    if (/(طواري|اسعاف|اطفا|دفاع مدني|شرطه|امن|حريق|مشفى|emergency|ambulance|fire)/.test(qNorm)) {
      const list = CACHE.emergency.slice(0, 5);
      if (list.length) {
        const lines = list.map((e) => `• <strong>${esc(tr(e.title, e.title_en))}</strong>: <a href="tel:${esc(e.phone)}" dir="ltr" style="color:#054239;font-weight:700">${esc(e.phone)}</a>`);
        return {
          html: `${tr("أرقام الطوارئ المباشرة في منطقة السفيرة:", "Al-Safira Emergency Numbers:")}<br>${lines.join("<br>")}`,
          link: { url: ROOT + "emergency.html", label: tr("كل أرقام الطوارئ", "All Emergency Contacts") }
        };
      }
    }

    // 5. المفقودات والوثائق (من جدول lost_found)
    if (/(مفقود|ضايع|موجود|هويه ضايعه|جواز ضايع|lost|found)/.test(qNorm)) {
      const list = CACHE.lostfound.slice(0, 3);
      const extra = list.length
        ? "<br>" + list.map((x) => `• <strong>${esc(tr(x.title, x.title_en))}</strong> (${esc(x.location || "السفيرة")})`).join("<br>")
        : "";
      return {
        html: `${tr("يمكنك البحث في سجل المفقودات والوثائق الموثّق لدى مديرية أمن السفيرة:", "Check the official Lost & Found registry:")}${extra}`,
        link: { url: ROOT + "lost-found.html", label: tr("فتح دليل المفقودات", "Open Lost & Found") }
      };
    }

    // 6. الأفران والمواصلات (من جدول bakeries_transit)
    if (/(فرن|افران|خبز|كراج|مواصلات|باص|سرفيس|حلب|bakery|transit|bus)/.test(qNorm)) {
      const wantBakery = /(فرن|افران|خبز|bakery)/.test(qNorm);
      const wantTransit = /(كراج|مواصلات|باص|سرفيس|حلب|transit|bus)/.test(qNorm);
      const pool = CACHE.bakeries.filter((x) => (wantBakery && !wantTransit ? x.entry_type === "bakery" : wantTransit && !wantBakery ? x.entry_type === "transit" : true)).slice(0, 4);
      if (pool.length) {
        const lines = pool.map((x) => `• <strong>${esc(tr(x.name, x.name_en))}</strong>: ${esc(x.working_hours)} (${esc(x.location_or_route)})`);
        return {
          html: `${tr("معلومات الأفران والمواصلات:", "Bakeries & Transit info:")}<br>${lines.join("<br>")}`,
          link: { url: ROOT + "bakeries-transit.html", label: tr("دليل الأفران والمواصلات", "Bakeries & Transit Page") }
        };
      }
    }

    // 7. القرى والمخاتير (من جدول villages_mukhtars)
    if (/(قريه|قرى|مختار|مخاتير|ناحيه|تل عرن|تل حاصل|خناصر|بنان|حاجب|village|mukhtar)/.test(qNorm)) {
      const matched = CACHE.villages.filter((v) => scoreMatch(qTokens, `${v.village_name} ${v.village_name_en} ${v.subdistrict}`) >= 0.7);
      const list = (matched.length ? matched : CACHE.villages).slice(0, 4);
      if (list.length) {
        const lines = list.map((v) => `• <strong>${esc(tr(v.village_name, v.village_name_en))}</strong> (${esc(v.subdistrict)}) — ${esc(v.mukhtar_name || "—")}${v.phone ? ` · <bdi dir="ltr">${esc(v.phone)}</bdi>` : ""}`);
        return {
          html: `${tr("دليل القرى والمخاتير في منطقة السفيرة:", "Al-Safira Villages & Mukhtars:")}<br>${lines.join("<br>")}`,
          link: { url: ROOT + "villages.html", label: tr("عرض كامل دليل القرى", "View Villages Directory") }
        };
      }
    }

    // 8. البحث الذكي في جدول الأسئلة الشائعة (faqs) الذي يديره المشرف من admin.html
    let bestFaq = null;
    let bestScore = 0;
    for (const f of CACHE.faqs) {
      const combined = `${f.category} ${f.question_ar} ${f.answer_ar} ${f.question_en} ${f.answer_en}`;
      const qScore = scoreMatch(qTokens, `${f.question_ar} ${f.question_en} ${f.category}`) * 1.3;
      const aScore = scoreMatch(qTokens, combined);
      const sc = Math.max(qScore, aScore);
      if (sc > bestScore) {
        bestScore = sc;
        bestFaq = f;
      }
    }
    if (bestFaq && bestScore >= 1.1) {
      return {
        html: `<strong>${esc(tr(bestFaq.question_ar, bestFaq.question_en))}</strong><br>${esc(tr(bestFaq.answer_ar, bestFaq.answer_en))}`,
        link: { url: ROOT + "faq.html", label: tr("كل الأسئلة الشائعة", "All FAQs") }
      };
    }

    // 9. اختصارات الخدمات الأساسية (شكوى، تتبّع، بناء، دوام، صلاة)
    if (/(شكوى|بلاغ|عطل|مشكله|complaint|report)/.test(qNorm)) {
      return {
        text: tr("يمكنك تقديم شكوى إلكترونية وتحديد موقع العطل مباشرة على خريطة السفيرة وإرفاق صورة لتحصل على رقم مرجعي (SF) للمتابعة.", "Submit an online complaint with map location and photo to get an SF tracking code."),
        link: { url: ROOT + "complaints/new.html", label: tr("تقديم شكوى الآن", "Submit Complaint") }
      };
    }
    if (/(تتبع|متابعه|رقم مرجعي|حاله|track)/.test(qNorm)) {
      return {
        text: tr("ادخل إلى صفحة تتبّع الطلب وأدخل الرقم المرجعي (SF / PR / EV) مع آخر رقمين من رقم هاتفك لمعرفة الحالة والرد الرسمي.", "Enter your reference code and the last 2 digits of your phone on the Track Request page."),
        link: { url: ROOT + "track.html", label: tr("تتبّع طلبك", "Track Request") }
      };
    }
    if (/(بناء|رخصه|مخطط|عقار|طوابق|ضابطه|plan|build)/.test(qNorm)) {
      return {
        text: tr("تتيح صفحة المخطط التنظيمي حاسبة فورية لمساحة البناء المسموحة ونظام ضابطة البناء، كما تعرض صفحة البلدية أوراق رخصة البناء.", "Use the Building Calculator on the Urban Plan page or check Municipality requirements."),
        link: { url: ROOT + "plan.html", label: tr("المخطط التنظيمي وحاسبة البناء", "Urban Plan & Calculator") }
      };
    }
    if (/(نفوس|سجل مدني|قيد|بيان عائلي|هويه|بريد|بلديه|دوام|دوائر|office|civil|post)/.test(qNorm)) {
      return {
        text: tr("دوام الدوائر الخدمية (السجل المدني، البلدية، البريد) من الأحد إلى الخميس (8:00 ص – 4:00 م). يمكنك الاطلاع على الأوراق المطلوبة لكل معاملة من صفحة الدوائر.", "Public offices operate Sun–Thu (8:00 AM – 4:00 PM). View required documents on the Offices page."),
        link: { url: ROOT + "offices.html", label: tr("الدوائر الخدمية والأوراق المطلوبة", "Public Offices") }
      };
    }
    if (/(صلاه|اذان|تقويم|هجري|رمضان|prayer|calendar)/.test(qNorm)) {
      return {
        text: tr("يمكنك متابعة أوقات الصلاة الدقيقة لمدينة السفيرة والتقويم الهجري والميلادي ومحوّل التاريخ من صفحة التقويم.", "View accurate prayer times for Al-Safira and the Hijri/Gregorian calendar."),
        link: { url: ROOT + "calendar.html", label: tr("التقويم وأوقات الصلاة", "Calendar & Prayer Times") }
      };
    }

    // 10. في حال عدم العثور على إجابة مطابقة
    return {
      html: tr(
        "عذراً، لم أجد إجابة مطابقة تماماً لسؤالك في قاعدة المعلومات الحالية.<br>يمكنك اختيار أحد الخيارات التالية أو مراجعة صفحة الأسئلة الشائعة:",
        "Sorry, I couldn't find an exact answer in the current knowledge base. You can use the links below:"
      ),
      extraLinks: [
        { url: ROOT + "complaints/new.html", label: tr("تقديم شكوى أو استفسار", "Submit Inquiry / Complaint") },
        { url: ROOT + "emergency.html", label: tr("أرقام الطوارئ", "Emergency Numbers") },
        { url: ROOT + "faq.html", label: tr("الأسئلة الشائعة", "Browse FAQs") }
      ]
    };
  }

  // حقن التنسيقات (متوافقة مع هوية منطقة السفيرة #072721 و #B59B6B)
  const style = document.createElement("style");
  style.textContent = `
    #sf-ai-btn{position:fixed;bottom:82px;inset-inline-start:18px;z-index:9990;background:#072721;color:#fff;border:2px solid #B59B6B;border-radius:999px;padding:10px 16px;font:700 13.5px/1.2 inherit;display:flex;align-items:center;gap:8px;cursor:pointer;box-shadow:0 8px 24px rgba(7,39,33,.32);transition:transform .18s}
    #sf-ai-btn:hover{transform:translateY(-2px);background:#054239}
    #sf-ai-box{position:fixed;bottom:138px;inset-inline-start:18px;z-index:9991;width:min(365px,calc(100vw - 28px));height:min(510px,calc(100vh - 170px));background:#f6f5ef;border:1.5px solid #B59B6B;border-radius:18px;box-shadow:0 20px 50px rgba(7,39,33,.3);display:none;flex-direction:column;overflow:hidden}
    #sf-ai-box.is-open{display:flex}
    .sf-ai-hd{background:#072721;color:#fff;padding:12px 14px;display:flex;align-items:center;justify-content:space-between;border-bottom:2px solid #B59B6B}
    .sf-ai-hd strong{font-size:14.5px;display:block}
    .sf-ai-hd small{font-size:11.5px;color:#d8c294}
    .sf-ai-close{background:rgba(255,255,255,.14);border:0;color:#fff;width:30px;height:30px;border-radius:8px;cursor:pointer;font-size:16px}
    .sf-ai-msgs{flex:1;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:10px}
    .sf-msg{max-width:88%;padding:9px 12px;border-radius:13px;font-size:13.2px;line-height:1.55;word-wrap:break-word}
    .sf-msg-bot{align-self:flex-start;background:#fff;color:#161817;border:1px solid #e4dfd2;border-start-start-radius:4px}
    .sf-msg-usr{align-self:flex-end;background:#054239;color:#fff;border-start-end-radius:4px}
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
    @media(min-width:900px){#sf-ai-btn{bottom:24px}#sf-ai-box{bottom:82px}}
  `;
  document.head.appendChild(style);

  // بناء الواجهة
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

  function renderChips() {
    const items = isEn()
      ? ["Electricity & Water", "On-Duty Pharmacy", "Emergency Numbers", "Submit Complaint", "Lost & Found", "Bakeries & Transit"]
      : ["جدول الكهرباء والمياه", "الصيدلية المناوبة اليوم", "أرقام الطوارئ", "كيف أقدم شكوى؟", "المفقودات", "الأفران والمواصلات"];
    chipsBox.innerHTML = items.map((q) => `<button type="button" class="sf-ai-chip">${esc(q)}</button>`).join("");
    chipsBox.querySelectorAll(".sf-ai-chip").forEach((c) => c.addEventListener("click", () => handleSend(c.textContent)));
  }

  function addMessage(sender, content, isHtml, links) {
    const div = document.createElement("div");
    div.className = "sf-msg " + (sender === "user" ? "sf-msg-usr" : "sf-msg-bot");
    if (isHtml) div.innerHTML = content;
    else div.textContent = content;
    if (links && links.length) {
      const lwrap = document.createElement("div");
      lwrap.className = "sf-ai-links";
      lwrap.innerHTML = links.map((l) => `<a class="sf-ai-link" href="${esc(l.url)}">${esc(l.label)} ↗</a>`).join("");
      div.appendChild(lwrap);
    }
    msgs.appendChild(div);
    msgs.scrollTop = msgs.scrollHeight;
  }

  async function handleSend(text) {
    const q = String(text || "").trim();
    if (!q) return;
    addMessage("user", q, false);
    input.value = "";
    const ans = await generateAnswer(q);
    const links = ans.extraLinks || (ans.link ? [ans.link] : []);
    addMessage("bot", ans.html || ans.text, !!ans.html, links);
  }

  btn.addEventListener("click", () => {
    const open = box.classList.toggle("is-open");
    if (open) {
      ensureDataLoaded();
      if (!msgs.children.length) {
        addMessage("bot", tr("مرحباً بك! أنا المساعد الذكي لبوابة منطقة السفيرة. اختر من الأزرار أدناه أو اكتب سؤالك مباشرة:", "Hello! I'm the Al-Safira Portal Assistant. Pick a quick topic below or ask your question:"), false);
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
    document.getElementById("sf-ai-send").textContent = tr("إرسال", "Send");
    renderChips();
  });
})();
