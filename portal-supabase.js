(function () {
  const cfg = window.PORTAL_CONFIG || {};
  const isConfigured =
    cfg.SUPABASE_URL &&
    cfg.SUPABASE_ANON_KEY &&
    !cfg.SUPABASE_URL.includes("YOUR-NEW-PROJECT-REF") &&
    !cfg.SUPABASE_ANON_KEY.includes("YOUR-NEW-SUPABASE-ANON");

  let sb = null;
  if (isConfigured && window.supabase && typeof window.supabase.createClient === "function") {
    try {
      sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
      window.portalSupabase = sb;
    } catch (e) {
      console.warn("Supabase init error");
    }
  }

  // ----------------------------------------------------------
  // Security & Sanitization Helpers (XSS / URL / Digits / Errors)
  // ----------------------------------------------------------
  const esc = (s) =>
    String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

  const toLatinDigits = (s) =>
    String(s ?? "")
      .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
      .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06F0));

  const cleanPhone = (p) => toLatinDigits(p).replace(/[^\d+]/g, "");
  const waDigits = (p) => toLatinDigits(p).replace(/\D/g, "");
  const isEn = () => (window.PORTAL_I18N ? window.PORTAL_I18N.getLang() === "en" : false);
  const tr = (ar, en) => (isEn() && en ? en : ar);

  const safeColor = (col) =>
    /^#[0-9a-fA-F]{3,8}$/.test(String(col || "").trim()) ? String(col).trim() : "#072721";

  const safeHttpUrl = (u) => {
    const s = String(u || "").trim();
    if (!s) return "";
    if (/^(javascript|data|vbscript|file):/i.test(s)) return "";
    if (/^https?:\/\//i.test(s) || /^(\/|\.\/|\.\.\/)/.test(s)) return s;
    if (/^[a-zA-Z0-9._/\-?=&%#]+$/.test(s)) return s;
    return "";
  };

  function resolveAssetUrl(raw) {
    const clean = safeHttpUrl(raw);
    if (!clean) return "";
    if (/^https?:\/\//i.test(clean) || clean.startsWith("/") || clean.startsWith("./") || clean.startsWith("../")) {
      return clean;
    }
    return ROOT + clean;
  }

  function friendlyError(err, fallbackAr, fallbackEn) {
    if (err) console.warn("[Portal Error]", err);
    const msg = String(err?.message || "").toLowerCase();
    if (msg.includes("payload too large") || msg.includes("exceeded the maximum") || msg.includes("5mb")) {
      return tr("حجم الصورة يتجاوز الحد المسموح (5 ميغابايت).", "Image exceeds the 5MB limit.");
    }
    if (msg.includes("mime") || msg.includes("unsupported file")) {
      return tr("نوع الملف غير مدعوم. يُسمح فقط بصور JPG أو PNG أو WEBP.", "Unsupported file type. Only JPG, PNG, or WEBP images are allowed.");
    }
    if (msg.includes("network") || msg.includes("fetch")) {
      return tr("تعذّر الاتصال بالخادم. تحقّق من اتصال الإنترنت وأعد المحاولة.", "Network error. Please check your internet connection and try again.");
    }
    return tr(
      fallbackAr || "تعذّر إتمام الطلب حالياً. يرجى المحاولة مجدداً بعد قليل.",
      fallbackEn || "Could not complete your request right now. Please try again shortly."
    );
  }

  const ALLOWED_COMPLAINT_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);
  const MAX_COMPLAINT_BYTES = 5 * 1024 * 1024; // 5 MB

  const TYPE_LABELS = {
    circular: ["تعميم", "Circular"],
    news: ["خبر", "News"],
    article: ["مقال", "Article"],
  };
  const STATUS_META = {
    new: { ar: "تم الاستلام", en: "Received", cls: "st-soon", step: 1 },
    in_review: { ar: "قيد المراجعة", en: "Under Review", cls: "st-soon", step: 1 },
    in_progress: { ar: "قيد المعالجة", en: "In Progress", cls: "st-open", step: 2 },
    resolved: { ar: "تم الحل والإغلاق", en: "Resolved", cls: "st-open", step: 3 },
    rejected: { ar: "معتذر عنه / مغلق", en: "Closed", cls: "st-closed", step: 3 },
  };

  function getRootPrefix() {
    const scripts = document.querySelectorAll('script[src*="portal-supabase.js"]');
    if (scripts.length) {
      const src = scripts[scripts.length - 1].getAttribute("src") || "";
      return src.replace("portal-supabase.js", "");
    }
    return "";
  }
  const ROOT = getRootPrefix();

  // Register Offline Service Worker (PWA)
  if ("serviceWorker" in navigator && window.isSecureContext) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register(ROOT + "sw.js").catch(() => {});
    });
  }

  const FALLBACK_MARKERS = [
    { name: "مديرية أمن السفيرة — العمليات", name_en: "Al-Safira Security Directorate", category: "أمن وطوارئ", lat: 36.0778, lng: 37.3728, color: "#072721", phone: "", description: "مركز عمليات مديرية أمن السفيرة" },
    { name: "مبنى إدارة منطقة السفيرة", name_en: "Al-Safira District Administration", category: "دائرة حكومية", lat: 36.0769, lng: 37.3725, color: "#072721", phone: "", description: "الإدارة المحلية لمنطقة السفيرة" },
    { name: "مديرية الشؤون المدنية (النفوس)", name_en: "Civil Registry Office", category: "دائرة حكومية", lat: 36.0785, lng: 37.3708, color: "#072721", phone: "", description: "السجل المدني وإخراجات القيد" },
    { name: "بلدية السفيرة", name_en: "Al-Safira Municipality", category: "دائرة حكومية", lat: 36.0755, lng: 37.3742, color: "#072721", phone: "", description: "رخص البناء والنظافة" },
    { name: "مكتب بريد السفيرة", name_en: "Al-Safira Post Office", category: "خدمة عامة", lat: 36.0760, lng: 37.3712, color: "#B59B6B", phone: "", description: "البريد السوري" },
    { name: "المشفى والمركز الصحي في السفيرة", name_en: "Al-Safira Medical Center", category: "مشفى أو مركز صحي", lat: 36.0796, lng: 37.3755, color: "#b42318", phone: "", description: "الخدمات الصحية والطوارئ" },
    { name: "كراج انطلاق السفيرة — حلب", name_en: "Al-Safira Bus Terminal", category: "مواصلات", lat: 36.0740, lng: 37.3695, color: "#1d4ed8", phone: "", description: "النقل العام نحو حلب والريف" }
  ];

  // ----------------------------------------------------------
  // 1. Dynamic Site Settings
  // ----------------------------------------------------------
  async function loadSettings() {
    if (!sb) return;
    const { data, error } = await sb.from("site_settings").select("key,value");
    if (error || !data) return;
    const map = {};
    data.forEach((r) => (map[r.key] = r.value));

    const socialsBox = document.querySelector(".footer .socials");
    if (socialsBox) {
      let html = "";
      const fb = safeHttpUrl(map.facebook_url);
      const tg = safeHttpUrl(map.telegram_url);
      const wa = safeHttpUrl(map.whatsapp_url);
      if (fb) html += `<a href="${esc(fb)}" target="_blank" rel="noopener noreferrer" aria-label="Facebook"><svg class="ico"><use href="#i-facebook"/></svg></a>`;
      if (tg) html += `<a href="${esc(tg)}" target="_blank" rel="noopener noreferrer" aria-label="Telegram"><svg class="ico"><use href="#i-telegram"/></svg></a>`;
      if (wa) html += `<a href="${esc(wa)}" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp"><svg class="ico"><use href="#i-whatsapp"/></svg></a>`;
      if (html) socialsBox.innerHTML = html;
    }

    if (map.director_name) {
      const el = document.querySelector("[data-director-name]");
      if (el) el.textContent = map.director_name;
    }
    if (map.director_role) {
      const el = document.querySelector("[data-director-role]");
      if (el) el.textContent = map.director_role;
    }
    if (map.director_photo) {
      const photoUrl = resolveAssetUrl(map.director_photo);
      const img = document.querySelector("[data-director-photo]");
      if (img && photoUrl) img.src = photoUrl;
    }
    if (map.ops_phone) {
      const digits = waDigits(map.ops_phone);
      if (digits.length >= 7) {
        document.querySelectorAll("[data-ops-wa]").forEach((a) => {
          const msg = a.dataset.waMsg || "مرحباً، أريد التواصل مع إدارة منطقة السفيرة.";
          a.href = `https://wa.me/${encodeURIComponent(digits)}?text=${encodeURIComponent(msg)}`;
        });
      }
    }
    if (map.plan_pdf_url) {
      const pdfUrl = safeHttpUrl(map.plan_pdf_url);
      if (pdfUrl) {
        document.querySelectorAll("[data-plan-pdf]").forEach((a) => {
          a.href = pdfUrl;
          a.hidden = false;
        });
      }
    }
    if (map.plan_img_url) {
      const planImg = resolveAssetUrl(map.plan_img_url);
      const img = document.querySelector("[data-plan-img]");
      if (img && planImg) {
        img.src = planImg;
        img.closest("section")?.removeAttribute("hidden");
      }
    }
  }

  // ----------------------------------------------------------
  // 2. Dynamic Emergency Contacts
  // ----------------------------------------------------------
  function renderSosCard(item) {
    const tel = cleanPhone(item.phone);
    const wa = waDigits(item.phone);
    const title = tr(item.title, item.title_en);
    return `<div class="sos">
      <span class="ic"><svg class="ico" aria-hidden="true"><use href="#i-phone"/></svg></span>
      <div class="txt">
        <strong>${esc(title)}</strong>
        <span class="num">${esc(item.phone)}</span>
      </div>
      <div class="sos-actions">
        ${tel ? `<a class="btn btn-call" href="tel:${encodeURIComponent(tel)}"><svg class="ico ico-sm"><use href="#i-phone"/></svg> ${tr("اتصال", "Call")}</a>` : ""}
        ${item.has_whatsapp !== false && wa.length >= 8 ? `<a class="btn btn-whatsapp" href="https://wa.me/${encodeURIComponent(wa)}" target="_blank" rel="noopener noreferrer"><svg class="ico ico-sm"><use href="#i-whatsapp"/></svg> ${tr("واتساب", "WhatsApp")}</a>` : ""}
      </div>
    </div>`;
  }

  async function loadEmergency() {
    const grids = document.querySelectorAll("[data-sb-emergency]");
    if (!grids.length || !sb) return;
    const { data, error } = await sb
      .from("emergency_contacts")
      .select("id,title,title_en,phone,has_whatsapp,sort_order")
      .eq("is_active", true)
      .order("sort_order", { ascending: true })
      .order("id", { ascending: true });
    if (error || !data || !data.length) return;
    const html = data.map(renderSosCard).join("");
    grids.forEach((g) => (g.innerHTML = html));
  }

  // ----------------------------------------------------------
  // 3. Dynamic News & Circulars (Bilingual AR/EN)
  // ----------------------------------------------------------
  function renderNewsCard(p, headingTag) {
    const tag = headingTag === "h2" ? "h2" : "h3";
    const tLabel = TYPE_LABELS[p.type] ? (isEn() ? TYPE_LABELS[p.type][1] : TYPE_LABELS[p.type][0]) : tr("خبر", "News");
    const title = tr(p.title, p.title_en);
    const summary = tr(p.summary || (p.body || "").slice(0, 150), p.summary_en || (p.body_en || "").slice(0, 150));
    const imgUrl = resolveAssetUrl(p.image_url);
    const thumbHtml = imgUrl
      ? `<div class="thumb"><img class="pic-whole" src="${esc(imgUrl)}" alt="${esc(title)}" loading="lazy" style="object-fit:cover;width:100%;height:100%"></div>`
      : `<div class="thumb is-empty"><img class="thumb-emblem" src="${esc(ROOT)}brand/safira-logo.png" alt="Al-Safira" style="width:96px;border-radius:14px"></div>`;
    return `<a class="card" href="${esc(ROOT)}post.html?id=${encodeURIComponent(p.id)}">
      ${thumbHtml}
      <div class="body">
        <div class="date">
          <span class="tag">${esc(tLabel)}</span>
          ${p.is_pinned ? `<span class="tag">${tr("مثبّت", "Pinned")}</span>` : ""}
          <time datetime="${esc(p.published_at || "")}"><bdi>${esc(p.published_at || "")}</bdi></time>
        </div>
        <${tag}>${esc(title)}</${tag}>
        <p>${esc(summary)}</p>
        <span class="go">${tr("اقرأ المزيد", "Read More")} <svg class="ico"><use href="#i-arrow"/></svg></span>
      </div>
    </a>`;
  }

  async function loadNews() {
    if (!sb) return;
    const homeBox = document.querySelector("[data-sb-news-home]");
    const listBox = document.querySelector("[data-sb-news-list]");
    const notifList = document.querySelector("[data-sb-notif-list]");
    const noticeBar = document.querySelector("[data-sb-notice]");
    const postView = document.querySelector("[data-sb-post-view]");

    if (postView) {
      const rawId = (new URLSearchParams(location.search).get("id") || "").trim();
      if (!/^\d+$/.test(rawId)) {
        postView.innerHTML = `<p class="empty">${tr("لم يُحدَّد خبر صالح لعرضه.", "No valid post specified.")} <a href="news.html" style="text-decoration:underline">${tr("العودة للمركز الإعلامي", "Back to Media Center")}</a></p>`;
        return;
      }
      const { data, error } = await sb
        .from("news_posts")
        .select("id,title,title_en,type,summary,summary_en,body,body_en,image_url,published_at")
        .eq("id", Number(rawId))
        .maybeSingle();
      if (error || !data) {
        postView.innerHTML = `<p class="empty">${tr("المنشور غير موجود.", "Post not found.")}</p>`;
        return;
      }
      const title = tr(data.title, data.title_en);
      const bodyTxt = tr(data.body || data.summary, data.body_en || data.summary_en);
      const tLabel = TYPE_LABELS[data.type] ? (isEn() ? TYPE_LABELS[data.type][1] : TYPE_LABELS[data.type][0]) : "";
      document.title = `${title} | ${tr("منطقة السفيرة", "Al-Safira")}`;
      const h1 = document.querySelector("[data-post-title]");
      if (h1) h1.textContent = title;
      const meta = document.querySelector("[data-post-meta]");
      if (meta) meta.textContent = `${tLabel} · ${data.published_at || ""}`;
      const bodyParas = (bodyTxt || "").split(/\n+/).filter(Boolean).map((line) => `<p>${esc(line)}</p>`).join("");
      const coverUrl = resolveAssetUrl(data.image_url);
      const cover = coverUrl ? `<div class="cover"><img class="pic-whole" src="${esc(coverUrl)}" alt="${esc(title)}" style="max-height:540px;object-fit:contain;margin:0 auto"></div>` : "";
      postView.innerHTML = `${cover}<div class="prose">${bodyParas}</div><p class="mt-7"><a class="btn btn-outline" href="news.html">${tr("العودة إلى المركز الإعلامي", "Back to Media Center")}</a></p>`;
      return;
    }

    if (!homeBox && !listBox && !notifList && !noticeBar) return;
    const { data, error } = await sb
      .from("news_posts")
      .select("id,title,title_en,type,summary,summary_en,body,body_en,image_url,published_at,is_pinned")
      .order("is_pinned", { ascending: false })
      .order("published_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(30);
    if (error || !data) return;

    if (homeBox) {
      homeBox.innerHTML = data.length
        ? data.slice(0, 3).map((p) => renderNewsCard(p, "h3")).join("")
        : `<p class="empty">${tr("لا توجد تعميمات أو أخبار منشورة حالياً.", "No posts published yet.")}</p>`;
    }

    if (listBox) {
      const renderFiltered = (typeFilter) => {
        const items = typeFilter ? data.filter((p) => p.type === typeFilter) : data;
        listBox.innerHTML = items.length
          ? items.map((p) => renderNewsCard(p, "h2")).join("")
          : `<p class="empty">${tr("لا توجد منشورات في هذا التصنيف حالياً.", "No posts in this category.")}</p>`;
      };
      const initialType = new URLSearchParams(location.search).get("type") || "";
      renderFiltered(initialType);
      document.querySelectorAll("[data-news-filter]").forEach((btn) => {
        if ((btn.dataset.newsFilter || "") === initialType) btn.setAttribute("aria-current", "page");
        else btn.removeAttribute("aria-current");
        btn.onclick = (e) => {
          e.preventDefault();
          const t = btn.dataset.newsFilter || "";
          document.querySelectorAll("[data-news-filter]").forEach((b) => b.removeAttribute("aria-current"));
          btn.setAttribute("aria-current", "page");
          renderFiltered(t);
        };
      });
    }

    const pinned = data.find((p) => p.is_pinned && p.type === "circular") || data.find((p) => p.is_pinned);
    if (noticeBar && pinned) {
      const pEl = noticeBar.querySelector("p");
      const aEl = noticeBar.querySelector("a.notice-btn");
      if (pEl) pEl.textContent = `${tr(pinned.title, pinned.title_en)}: ${tr(pinned.summary, pinned.summary_en)}`;
      if (aEl) aEl.href = `${ROOT}post.html?id=${encodeURIComponent(pinned.id)}`;
      const dismissKey = `notice:sf-${pinned.id}`;
      try { if (!localStorage.getItem(dismissKey)) noticeBar.hidden = false; } catch { noticeBar.hidden = false; }
      noticeBar.querySelector("button")?.addEventListener("click", () => {
        noticeBar.remove();
        try { localStorage.setItem(dismissKey, "1"); } catch {}
      });
    }

    if (notifList && data.length) {
      notifList.innerHTML = data.slice(0, 4).map((p) => {
        const tLabel = TYPE_LABELS[p.type] ? (isEn() ? TYPE_LABELS[p.type][1] : TYPE_LABELS[p.type][0]) : "";
        return `<a class="notif-item" href="${esc(ROOT)}post.html?id=${encodeURIComponent(p.id)}">
          <span class="notif-ic"><svg class="ico ico-sm"><use href="#i-bell"/></svg></span>
          <span><b>${esc(tr(p.title, p.title_en))}</b><small>${esc(tLabel)} · ${esc(p.published_at || "")}</small></span>
        </a>`;
      }).join("");
    }
  }

  // ----------------------------------------------------------
  // 4. Dynamic Pharmacies
  // ----------------------------------------------------------
  async function loadPharmacies() {
    const homeTile = document.querySelector("[data-sb-pharmacy-home]");
    const todayList = document.querySelector("[data-sb-pharmacies-today]");
    const schedBody = document.querySelector("[data-sb-pharmacies-schedule]");
    if ((!homeTile && !todayList && !schedBody) || !sb) return;

    const { data, error } = await sb
      .from("pharmacies")
      .select("id,name,name_en,address,address_en,phone,shift_date,shift_hours,notes,is_on_duty_today")
      .order("is_on_duty_today", { ascending: false })
      .order("shift_date", { ascending: true });
    if (error || !data || !data.length) return;

    const todayStr = new Date().toISOString().slice(0, 10);
    let todayItems = data.filter((p) => p.is_on_duty_today || p.shift_date === todayStr);
    if (!todayItems.length) todayItems = [data[0]];

    if (homeTile) {
      const first = todayItems[0];
      const others = todayItems.length > 1 ? `<br>${tr(`و${todayItems.length - 1} غيرها مناوبة أيضاً`, `+ ${todayItems.length - 1} more on duty`)}` : "";
      const tel = cleanPhone(first.phone), wa = waDigits(first.phone);
      homeTile.innerHTML = `
        <div class="row">
          <h2><svg class="ico"><use href="#i-plus"/></svg> ${tr("الصيدلية المناوبة اليوم", "Today's On-Duty Pharmacy")}</h2>
          <span class="status st-open">${esc(first.shift_hours || tr("مناوبة اليوم", "On Duty"))}</span>
        </div>
        <span class="meta"><strong>${esc(tr(first.name, first.name_en))}</strong>${first.address ? ` · ${esc(tr(first.address, first.address_en))}` : ""}${others}</span>
        <div class="row-actions">
          <a class="btn btn-ghost btn-sm" href="${esc(ROOT)}pharmacies.html">${tr("كل المناوبات", "All Shifts")}</a>
          ${tel ? `<a class="btn btn-call" href="tel:${encodeURIComponent(tel)}"><svg class="ico ico-sm"><use href="#i-phone"/></svg> ${tr("اتصال", "Call")}</a>` : ""}
          ${wa.length >= 8 ? `<a class="btn btn-outline btn-sm" href="https://wa.me/${encodeURIComponent(wa)}" target="_blank" rel="noopener noreferrer"><svg class="ico ico-sm ico-wa"><use href="#i-whatsapp"/></svg> ${tr("واتساب", "WhatsApp")}</a>` : ""}
        </div>`;
    }

    if (todayList) {
      todayList.innerHTML = todayItems.map((p) => {
        const tel = cleanPhone(p.phone), wa = waDigits(p.phone);
        return `<div class="ph is-now">
          <div class="row">
            <strong>${esc(tr(p.name, p.name_en))}</strong>
            <span class="status st-open">${esc(p.shift_hours || tr("مناوبة اليوم", "On Duty"))}</span>
          </div>
          ${p.address ? `<span class="meta">${esc(tr(p.address, p.address_en))}</span>` : ""}
          ${p.notes ? `<span class="meta">${esc(p.notes)}</span>` : ""}
          <div class="row-actions">
            ${tel ? `<a class="btn btn-call" href="tel:${encodeURIComponent(tel)}"><svg class="ico ico-sm"><use href="#i-phone"/></svg> ${tr("اتصال", "Call")}</a>` : ""}
            ${wa.length >= 8 ? `<a class="btn btn-outline btn-sm" href="https://wa.me/${encodeURIComponent(wa)}" target="_blank" rel="noopener noreferrer"><svg class="ico ico-sm ico-wa"><use href="#i-whatsapp"/></svg> ${tr("واتساب", "WhatsApp")}</a>` : ""}
          </div>
        </div>`;
      }).join("");
    }

    if (schedBody) {
      const grouped = {};
      data.forEach((p) => {
        const d = p.shift_date || todayStr;
        if (!grouped[d]) grouped[d] = [];
        grouped[d].push(p);
      });
      schedBody.innerHTML = Object.keys(grouped).sort().map((d) => {
        const itemsHtml = grouped[d].map((p, idx) => `
          <div class="${idx > 0 ? "mt-2" : ""}">
            <strong>${esc(tr(p.name, p.name_en))}</strong>
            <span class="when">${esc(p.shift_hours || "")}${p.address ? ` — ${esc(tr(p.address, p.address_en))}` : ""}</span>
          </div>`).join("");
        return `<tr class="${d === todayStr ? "is-today" : ""}">
          <th scope="row">${d === todayStr ? tr("اليوم", "Today") : tr("مناوبة", "Shift")}<span class="when"><bdi>${esc(d)}</bdi></span></th>
          <td>${itemsHtml}</td>
        </tr>`;
      }).join("");
    }
  }

  // ----------------------------------------------------------
  // 5. Citizen Service Pages (5 Dynamic Modules)
  // ----------------------------------------------------------
  async function loadUtilitiesPage() {
    const grid = document.getElementById("sb-utilities-list");
    if (!grid) return;
    let items = [
      { area_name: "مركز مدينة السفيرة — الحي الشمالي", area_name_en: "Al-Safira Center - North", utility_type: "electricity", schedule_text: "التغذية: 12:00 ظهراً – 4:00 عصراً / 10:00 مساءً – 2:00 فجراً", schedule_text_en: "Power ON: 12:00 PM – 4:00 PM / 10:00 PM – 2:00 AM", status_label: "مستقر", notes: "جدول تجريبي" },
      { area_name: "مركز مدينة السفيرة (كافة الأحياء)", area_name_en: "Al-Safira City Center", utility_type: "water", schedule_text: "الضخ: السبت، الاثنين، الأربعاء صباحاً", schedule_text_en: "Pumping: Sat, Mon, Wed Mornings", status_label: "منتظم", notes: "" }
    ];
    if (sb) {
      const { data } = await sb
        .from("utility_schedules")
        .select("id,area_name,area_name_en,utility_type,schedule_text,schedule_text_en,status_label,notes")
        .order("utility_type")
        .order("id");
      if (data && data.length) items = data;
    }
    const searchEl = document.getElementById("util-search");
    let curType = "";
    const render = () => {
      const q = (searchEl?.value || "").trim().toLowerCase();
      const filtered = items.filter((x) => {
        if (curType && x.utility_type !== curType) return false;
        if (!q) return true;
        return `${x.area_name} ${x.area_name_en} ${x.schedule_text} ${x.notes}`.toLowerCase().includes(q);
      });
      if (!filtered.length) {
        grid.innerHTML = `<p class="empty">${tr("لا توجد نتائج مطابقة لبحثك.", "No matching areas found.")}</p>`;
        return;
      }
      grid.innerHTML = filtered.map((u) => {
        const isElec = u.utility_type === "electricity";
        const badge = isElec ? tr("كهرباء", "Electricity") : tr("مياه", "Water");
        return `<div class="panel-box" style="display:grid;gap:8px;border-inline-start:4px solid ${isElec ? "#B59B6B" : "#054239"}">
          <div class="row">
            <strong style="font-size:17px;color:#072721">${esc(tr(u.area_name, u.area_name_en))}</strong>
            <span class="tag">${badge}</span>
          </div>
          <p style="font-size:15px;font-weight:600;color:#161616">${esc(tr(u.schedule_text, u.schedule_text_en))}</p>
          <div class="row">
            <span class="status st-open">${esc(u.status_label || tr("مستقر", "Active"))}</span>
            ${u.notes ? `<span class="meta">${esc(u.notes)}</span>` : ""}
          </div>
        </div>`;
      }).join("");
    };
    searchEl?.addEventListener("input", render);
    document.querySelectorAll("[data-util-filter]").forEach((btn) => {
      btn.onclick = (e) => {
        e.preventDefault();
        curType = btn.dataset.utilFilter || "";
        document.querySelectorAll("[data-util-filter]").forEach((b) => b.removeAttribute("aria-current"));
        btn.setAttribute("aria-current", "page");
        render();
      };
    });
    render();
  }

  async function loadLostFoundPage() {
    const grid = document.getElementById("sb-lostfound-list");
    if (!grid) return;
    let items = [
      { item_type: "found", title: "بطاقة شخصية ووثائق ثبوتية (نموذج إرشادي)", title_en: "National ID & Official Documents (Sample)", category: "وثائق رسمية", location: "السوق الرئيسي — السفيرة", item_date: new Date().toISOString().slice(0, 10), description: "تم العثور على حافظة وثائق وتسليمها أمانة لدى مكتب المفقودات.", contact_info: "مديرية أمن السفيرة — مكتب المفقودات", status: "open" }
    ];
    if (sb) {
      const { data } = await sb
        .from("lost_found")
        .select("id,item_type,title,title_en,category,location,item_date,description,contact_info,status,image_url")
        .order("created_at", { ascending: false });
      if (data && data.length) items = data;
    }
    const searchEl = document.getElementById("lf-search");
    let curType = "";
    const render = () => {
      const q = (searchEl?.value || "").trim().toLowerCase();
      const filtered = items.filter((x) => {
        if (curType && x.item_type !== curType) return false;
        if (!q) return true;
        return `${x.title} ${x.title_en} ${x.category} ${x.location} ${x.description}`.toLowerCase().includes(q);
      });
      if (!filtered.length) {
        grid.innerHTML = `<p class="empty">${tr("لا توجد مفقودات أو موجودات مطابقة حالياً.", "No matching items found.")}</p>`;
        return;
      }
      grid.innerHTML = filtered.map((it) => {
        const isFound = it.item_type === "found";
        const isOpen = it.status === "open";
        const imgUrl = resolveAssetUrl(it.image_url);
        return `<div class="card">
          ${imgUrl ? `<div class="thumb"><img src="${esc(imgUrl)}" alt="${esc(it.title)}" loading="lazy" style="object-fit:cover;width:100%;height:100%"></div>` : ""}
          <div class="body">
            <div class="date">
              <span class="tag">${isFound ? tr("موجود (تم العثور عليه)", "Found") : tr("مفقود", "Lost")}</span>
              <span class="status ${isOpen ? "st-open" : "st-closed"}">${isOpen ? tr("متاح للاستلام", "Available") : tr("تم التسليم", "Claimed")}</span>
              <time>${esc(it.item_date || "")}</time>
            </div>
            <h3>${esc(tr(it.title, it.title_en))}</h3>
            <p>${esc(it.description)}</p>
            <div class="meta"><strong>${tr("المكان:", "Location:")}</strong> ${esc(it.location || "—")}</div>
            <div class="meta"><strong>${tr("الاستلام / التواصل:", "Contact:")}</strong> ${esc(it.contact_info || "—")}</div>
          </div>
        </div>`;
      }).join("");
    };
    searchEl?.addEventListener("input", render);
    document.querySelectorAll("[data-lf-filter]").forEach((btn) => {
      btn.onclick = (e) => {
        e.preventDefault();
        curType = btn.dataset.lfFilter || "";
        document.querySelectorAll("[data-lf-filter]").forEach((b) => b.removeAttribute("aria-current"));
        btn.setAttribute("aria-current", "page");
        render();
      };
    });
    render();
  }

  async function loadVillagesPage() {
    const tb = document.getElementById("sb-villages-body");
    if (!tb) return;
    let items = [
      { village_name: "مدينة السفيرة (المركز)", village_name_en: "Al-Safira City", subdistrict: "ناحية مركز السفيرة", mukhtar_name: "يُحدّث من الداشبورد", phone: "", nearest_center: "مجمع الدوائر — السفيرة" },
      { village_name: "تل عرن", village_name_en: "Tell Aran", subdistrict: "ناحية مركز السفيرة", mukhtar_name: "يُحدّث من الداشبورد", phone: "", nearest_center: "مركز السفيرة" },
      { village_name: "تل حاصل", village_name_en: "Tell Hasil", subdistrict: "ناحية مركز السفيرة", mukhtar_name: "يُحدّث من الداشبورد", phone: "", nearest_center: "مركز السفيرة" },
      { village_name: "ناحية خناصر", village_name_en: "Khanasir", subdistrict: "ناحية خناصر", mukhtar_name: "يُحدّث من الداشبورد", phone: "", nearest_center: "مركز ناحية خناصر" }
    ];
    if (sb) {
      const { data } = await sb
        .from("villages_mukhtars")
        .select("id,village_name,village_name_en,subdistrict,mukhtar_name,phone,nearest_center")
        .order("subdistrict")
        .order("village_name");
      if (data && data.length) items = data;
    }
    const searchEl = document.getElementById("vil-search");
    const render = () => {
      const q = (searchEl?.value || "").trim().toLowerCase();
      const filtered = items.filter((v) => !q || `${v.village_name} ${v.village_name_en} ${v.subdistrict} ${v.mukhtar_name} ${v.nearest_center}`.toLowerCase().includes(q));
      if (!filtered.length) {
        tb.innerHTML = `<tr><td colspan="5">${tr("لا توجد قرى مطابقة للبحث.", "No matching villages found.")}</td></tr>`;
        return;
      }
      tb.innerHTML = filtered.map((v) => {
        const tel = cleanPhone(v.phone);
        return `<tr>
          <td><strong>${esc(tr(v.village_name, v.village_name_en))}</strong></td>
          <td>${esc(v.subdistrict)}</td>
          <td>${esc(v.mukhtar_name || "—")}</td>
          <td dir="ltr">${tel ? `<a href="tel:${encodeURIComponent(tel)}" style="color:#054239;font-weight:700">${esc(v.phone)}</a>` : "—"}</td>
          <td>${esc(v.nearest_center || "—")}</td>
        </tr>`;
      }).join("");
    };
    searchEl?.addEventListener("input", render);
    render();
  }

  async function loadBakeriesTransitPage() {
    const bList = document.getElementById("sb-bakeries-list");
    const tList = document.getElementById("sb-transit-list");
    if (!bList && !tList) return;
    let items = [
      { entry_type: "bakery", name: "الفرن الآلي الرئيسي — السفيرة", name_en: "Main Automated Bakery", location_or_route: "الحي الغربي — قرب الساحة العامة", working_hours: "يومياً 6:00 ص – 4:00 ع", status_label: "يعمل", fare_or_notes: "توزيع يومي" },
      { entry_type: "transit", name: "خط السفيرة ↔ مدينة حلب", name_en: "Al-Safira ↔ Aleppo Line", location_or_route: "كراج السفيرة ← دوار الجزماتي / هنانو", working_hours: "كل 15 دقيقة (6:00 ص – 7:00 م)", status_label: "يعمل", fare_or_notes: "نقل عام منتظم" }
    ];
    if (sb) {
      const { data } = await sb
        .from("bakeries_transit")
        .select("id,entry_type,name,name_en,location_or_route,working_hours,status_label,fare_or_notes,phone")
        .order("id");
      if (data && data.length) items = data;
    }
    const card = (x) => {
      const tel = cleanPhone(x.phone);
      return `<div class="ph is-now">
        <div class="row">
          <strong>${esc(tr(x.name, x.name_en))}</strong>
          <span class="status st-open">${esc(x.status_label || tr("يعمل", "Open"))}</span>
        </div>
        <span class="meta"><strong>${x.entry_type === "bakery" ? tr("الموقع:", "Location:") : tr("خط السير:", "Route:")}</strong> ${esc(x.location_or_route)}</span>
        <span class="meta"><strong>${tr("المواعيد:", "Hours:")}</strong> ${esc(x.working_hours)}</span>
        ${x.fare_or_notes ? `<span class="meta">${esc(x.fare_or_notes)}</span>` : ""}
        ${tel ? `<div class="row-actions"><a class="btn btn-call btn-sm" href="tel:${encodeURIComponent(tel)}">${tr("اتصال", "Call")}</a></div>` : ""}
      </div>`;
    };
    const bakeries = items.filter((x) => x.entry_type === "bakery");
    const transit = items.filter((x) => x.entry_type === "transit");
    if (bList) bList.innerHTML = bakeries.length ? bakeries.map(card).join("") : `<p class="empty">${tr("لا توجد أفران مسجلة.", "No bakeries listed.")}</p>`;
    if (tList) tList.innerHTML = transit.length ? transit.map(card).join("") : `<p class="empty">${tr("لا توجد خطوط مواصلات مسجلة.", "No transit lines listed.")}</p>`;
  }

  async function loadFaqPage() {
    const box = document.getElementById("sb-faq-list");
    if (!box) return;
    let items = [
      { category: "الشكاوى والتتبّع", question_ar: "كيف أتابع حالة شكواي بعد إرسالها؟", answer_ar: "بعد إرسال الشكوى يظهر لك رقم مرجعي يبدأ بـ SF؛ احتفظ به واستعلم مع آخر 4 أرقام من هاتفك في صفحة تتبّع طلبك.", question_en: "How do I track my complaint?", answer_en: "Use your SF reference code and the last 4 digits of your phone number on the Track Request page." }
    ];
    if (sb) {
      const { data } = await sb
        .from("faqs")
        .select("id,category,question_ar,answer_ar,question_en,answer_en,sort_order")
        .eq("is_active", true)
        .order("sort_order")
        .order("id");
      if (data && data.length) items = data;
    }
    const searchEl = document.getElementById("faq-search");
    const render = () => {
      const q = (searchEl?.value || "").trim().toLowerCase();
      const filtered = items.filter((f) => !q || `${f.category} ${f.question_ar} ${f.answer_ar} ${f.question_en} ${f.answer_en}`.toLowerCase().includes(q));
      if (!filtered.length) {
        box.innerHTML = `<p class="empty">${tr("لا توجد أسئلة مطابقة لبحثك.", "No matching questions.")}</p>`;
        return;
      }
      box.innerHTML = filtered.map((f, idx) => `
        <details class="office-svc" ${idx === 0 ? "open" : ""}>
          <summary>
            <span class="num">${idx + 1}</span>
            <strong>${esc(tr(f.question_ar, f.question_en))}</strong>
            <svg class="ico ico-sm chev"><use href="#i-arrow"/></svg>
          </summary>
          <div class="office-svc-body">
            <span class="tag" style="justify-self:start">${esc(f.category)}</span>
            <p>${esc(tr(f.answer_ar, f.answer_en))}</p>
          </div>
        </details>`).join("");
    };
    searchEl?.addEventListener("input", render);
    render();
  }

  // ----------------------------------------------------------
  // 6. Interactive Leaflet Map on Home Page (Al-Safira)
  // ----------------------------------------------------------
  async function initPortalMap() {
    const box = document.getElementById("safira-map");
    if (!box || typeof window.L === "undefined") return;
    if (box._leaflet_id) return;

    let markers = FALLBACK_MARKERS;
    if (sb) {
      const { data, error } = await sb
        .from("map_markers")
        .select("id,name,name_en,category,lat,lng,color,phone,description")
        .eq("is_active", true)
        .order("id");
      if (!error && data && data.length) markers = data;
    }

    box.innerHTML = "";
    const center = cfg.MAP_CENTER || [36.0769, 37.3725];
    const zoom = cfg.MAP_ZOOM || 14;
    const map = L.map(box, { scrollWheelZoom: false }).setView(center, zoom);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "&copy; OpenStreetMap", maxZoom: 19 }).addTo(map);

    const legendMap = new Map();
    const bounds = [];
    markers.forEach((m) => {
      const lat = Number(m.lat), lng = Number(m.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) return;
      const color = safeColor(m.color);
      if (m.category && !legendMap.has(m.category)) legendMap.set(m.category, color);
      const icon = L.divIcon({
        className: "sf-pin-wrap",
        html: `<div style="width:18px;height:18px;border-radius:50%;background:${color};border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.35);"></div>`,
        iconSize: [18, 18], iconAnchor: [9, 9]
      });
      const tel = cleanPhone(m.phone);
      const dirUrl = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
      const popupHtml = `<div style="min-width:190px;text-align:${isEn() ? "left" : "right"};direction:${isEn() ? "ltr" : "rtl"}">
        <div class="map-cat">${esc(m.category || "")}</div>
        <strong style="font-size:15px;color:#072721;display:block;margin:2px 0 4px">${esc(tr(m.name, m.name_en))}</strong>
        ${m.description ? `<p style="font-size:13px;color:#444;margin:4px 0">${esc(m.description)}</p>` : ""}
        <div class="map-actions">
          <a class="btn btn-primary btn-sm" href="${dirUrl}" target="_blank" rel="noopener noreferrer">${tr("الاتجاهات", "Directions")}</a>
          ${tel ? `<a class="btn btn-call btn-sm" href="tel:${encodeURIComponent(tel)}">${tr("اتصال", "Call")}</a>` : ""}
        </div>
      </div>`;
      L.marker([lat, lng], { icon }).addTo(map).bindPopup(popupHtml, { className: "map-popup" });
      bounds.push([lat, lng]);
    });
    if (bounds.length > 1) map.fitBounds(bounds, { padding: [36, 36], maxZoom: 15 });

    const legendEl = document.getElementById("safira-map-legend");
    if (legendEl && legendMap.size) {
      legendEl.innerHTML = [...legendMap.entries()].map(([cat, col]) => `<li><span style="background:${safeColor(col)}"></span>${esc(cat)}</li>`).join("");
    }
  }

  // ----------------------------------------------------------
  // 7. Complaint Form + Interactive Leaflet Pin Picker + Private Storage
  // ----------------------------------------------------------
  function initComplaintMapPicker() {
    const el = document.getElementById("complaint-map-picker");
    if (!el || typeof window.L === "undefined" || el._leaflet_id) return;
    const center = cfg.MAP_CENTER || [36.0769, 37.3725];
    const latIn = document.querySelector("form[data-sb-form='complaint'] [name='latitude']");
    const lngIn = document.querySelector("form[data-sb-form='complaint'] [name='longitude']");
    const statusEl = document.getElementById("complaint-pin-status");

    const map = L.map(el).setView(center, 14);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "&copy; OpenStreetMap", maxZoom: 19 }).addTo(map);
    let pin = null;
    const setPin = (lat, lng) => {
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
      if (!pin) {
        pin = L.marker([lat, lng], { draggable: true }).addTo(map);
        pin.on("dragend", () => {
          const p = pin.getLatLng();
          setPin(p.lat, p.lng);
        });
      } else {
        pin.setLatLng([lat, lng]);
      }
      if (latIn) latIn.value = lat.toFixed(6);
      if (lngIn) lngIn.value = lng.toFixed(6);
      if (statusEl) statusEl.textContent = `${tr("الموقع المحدّد:", "Pinned:")} ${lat.toFixed(5)}, ${lng.toFixed(5)}`;
    };
    map.on("click", (e) => setPin(e.latlng.lat, e.latlng.lng));

    document.querySelector("[data-geo-button]")?.addEventListener("click", () => {
      setTimeout(() => {
        if (latIn?.value && lngIn?.value) {
          const la = Number(latIn.value), ln = Number(lngIn.value);
          if (Number.isFinite(la) && Number.isFinite(ln)) {
            setPin(la, ln);
            map.setView([la, ln], 16);
          }
        }
      }, 1800);
    });
  }

  function generateRef(prefix) {
    let randNum;
    if (window.crypto && typeof window.crypto.getRandomValues === "function") {
      const buf = new Uint32Array(1);
      window.crypto.getRandomValues(buf);
      randNum = 100000 + (buf[0] % 900000);
    } else {
      randNum = Math.floor(100000 + Math.random() * 900000);
    }
    return `${prefix}-${new Date().getFullYear()}-${String(randNum)}`;
  }

  function checkSubmitCooldown(key, seconds) {
    try {
      const last = Number(localStorage.getItem(key) || "0");
      if (last && Date.now() - last < seconds * 1000) return false;
      return true;
    } catch {
      return true;
    }
  }
  function markSubmitted(key) {
    try { localStorage.setItem(key, String(Date.now())); } catch {}
  }

  function showFormSuccess(form, refCode, typeLabel) {
    const box = document.createElement("div");
    box.className = "panel-box done-card";
    box.style.margin = "0 auto";
    box.innerHTML = `
      <div class="done-icon"><svg class="ico"><use href="#i-track"/></svg></div>
      <h2 style="text-align:center;font-size:22px;margin-bottom:8px">${esc(tr("تم استلام " + typeLabel + " بنجاح", "Submitted Successfully"))}</h2>
      <p style="text-align:center" class="meta">${tr("احتفظ بالرقم المرجعي أدناه لمتابعة حالة طلبك مع آخر 4 أرقام من هاتفك:", "Keep this reference code to track your request with the last 4 digits of your phone:")}</p>
      <div style="text-align:center;margin:16px 0">
        <div class="reference">
          <strong dir="ltr">${esc(refCode)}</strong>
          <button type="button" class="btn btn-outline btn-sm" id="copy-ref-btn">${tr("نسخ", "Copy")}</button>
        </div>
      </div>
      <div class="row-actions" style="justify-content:center">
        <a class="btn btn-primary" href="${esc(ROOT)}track.html?ref=${encodeURIComponent(refCode)}">${tr("تتبّع الطلب الآن", "Track Request Now")}</a>
        <a class="btn btn-ghost" href="${esc(ROOT)}index.html">${tr("العودة للرئيسية", "Back to Home")}</a>
      </div>`;
    form.replaceWith(box);
    box.querySelector("#copy-ref-btn")?.addEventListener("click", () => {
      navigator.clipboard?.writeText(refCode);
      box.querySelector("#copy-ref-btn").textContent = tr("تم النسخ ✓", "Copied ✓");
    });
  }

  function showFormError(form, msg) {
    form.querySelectorAll(".sb-form-err").forEach((e) => e.remove());
    const p = document.createElement("p");
    p.className = "form-alert sb-form-err";
    p.setAttribute("role", "alert");
    p.textContent = msg;
    form.prepend(p);
    p.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function setupComplaintForm() {
    const form = document.querySelector("form[data-sb-form='complaint']");
    if (!form) return;
    initComplaintMapPicker();
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      form.querySelectorAll(".sb-form-err").forEach((x) => x.remove());

      // Honeypot anti-bot check
      const hp = form.querySelector("[name='website']")?.value.trim() || "";
      if (hp) return;

      if (!checkSubmitCooldown("sf:last_complaint", 15)) {
        return showFormError(form, tr("يرجى الانتظار قليلاً قبل إرسال شكوى جديدة.", "Please wait a few seconds before submitting another complaint."));
      }

      const desc = (form.querySelector("[name='description']")?.value || "").trim().slice(0, 3500);
      const phone = toLatinDigits(form.querySelector("[name='phone']")?.value || "").trim().slice(0, 30);
      const consent = form.querySelector("[name='consent']")?.checked;
      if (desc.length < 10) return showFormError(form, tr("يرجى كتابة وصف واضح للمشكلة (10 أحرف على الأقل).", "Please describe the issue (at least 10 characters)."));
      if (!phone || phone.replace(/\D/g, "").length < 7) return showFormError(form, tr("يرجى إدخال رقم هاتف صحيح.", "Please enter a valid phone number."));
      if (!consent) return showFormError(form, tr("يرجى الموافقة للمتابعة.", "Please agree to the consent checkbox."));
      if (!sb) return showFormError(form, tr("الخدمة غير متصلة حالياً. يرجى المحاولة لاحقاً.", "Service is currently unavailable. Please try again later."));

      const deptSel = form.querySelector("[name='department_id']");
      const department = (deptSel && deptSel.value ? deptSel.options[deptSel.selectedIndex].text : "غير محدد").slice(0, 100);
      const urgRaw = form.querySelector("[name='urgency']:checked")?.value || "normal";
      const urgency = ["normal", "urgent", "critical"].includes(urgRaw) ? urgRaw : "normal";
      const address = (form.querySelector("[name='address']")?.value || "").trim().slice(0, 200);
      const latRaw = form.querySelector("[name='latitude']")?.value;
      const lngRaw = form.querySelector("[name='longitude']")?.value;
      const latNum = latRaw !== "" && latRaw !== undefined ? Number(latRaw) : null;
      const lngNum = lngRaw !== "" && lngRaw !== undefined ? Number(lngRaw) : null;
      const validGeo =
        latNum !== null && lngNum !== null &&
        Number.isFinite(latNum) && Number.isFinite(lngNum) &&
        latNum >= -90 && latNum <= 90 && lngNum >= -180 && lngNum <= 180;
      const citizen_name = (form.querySelector("[name='name']")?.value || "").trim().slice(0, 120);
      const file = form.querySelector("input[type='file']")?.files?.[0];

      if (file) {
        if (!ALLOWED_COMPLAINT_MIMES.has(file.type)) {
          return showFormError(form, tr("نوع الملف غير مدعوم. يُسمح فقط بصور JPG أو PNG أو WEBP.", "Unsupported image type. Only JPG, PNG, or WEBP are allowed."));
        }
        if (file.size > MAX_COMPLAINT_BYTES) {
          return showFormError(form, tr("حجم الصورة يتجاوز الحد المسموح (5 ميغابايت).", "Image exceeds the 5MB limit."));
        }
      }

      const refCode = generateRef("SF");
      const btn = form.querySelector("button[type='submit']");
      const origTxt = btn?.textContent || "";
      if (btn) { btn.disabled = true; btn.textContent = tr("جارٍ الإرسال…", "Submitting…"); }
      try {
        let imageUrl = "";
        if (file) {
          const extMap = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
          const ext = extMap[file.type] || "jpg";
          const path = `${refCode}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
          const { error: upErr } = await sb.storage
            .from("complaint-attachments")
            .upload(path, file, { upsert: false, contentType: file.type });
          if (upErr) throw upErr;
          imageUrl = `private:complaint-attachments/${path}`;
        }
        const { error: insErr } = await sb.from("complaints").insert({
          ref_code: refCode,
          description: desc,
          department,
          urgency,
          address,
          latitude: validGeo ? latNum : null,
          longitude: validGeo ? lngNum : null,
          image_url: imageUrl,
          citizen_name,
          phone
        });
        if (insErr) throw insErr;
        markSubmitted("sf:last_complaint");
        try { localStorage.removeItem("draft:complaint"); } catch {}
        showFormSuccess(form, refCode, "شكواك");
      } catch (err) {
        showFormError(form, friendlyError(err, "تعذّر حفظ الشكوى حالياً. يرجى المحاولة مجدداً.", "Could not submit your complaint. Please try again."));
        if (btn) { btn.disabled = false; btn.textContent = origTxt; }
      }
    });
  }

  function setupProposalForm() {
    const form = document.querySelector("form[data-sb-form='proposal']");
    if (!form) return;
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      form.querySelectorAll(".sb-form-err").forEach((x) => x.remove());

      const hp = form.querySelector("[name='website']")?.value.trim() || "";
      if (hp) return;

      if (!checkSubmitCooldown("sf:last_proposal", 15)) {
        return showFormError(form, tr("يرجى الانتظار قليلاً قبل إرسال مقترح جديد.", "Please wait a few seconds before submitting another proposal."));
      }

      const pTypeRaw = form.dataset.proposalType || "project";
      const pType = pTypeRaw === "event" ? "event" : "project";
      const title = (form.querySelector("[name='title']")?.value || "").trim().slice(0, 240);
      const desc = (form.querySelector("[name='description']")?.value || "").trim().slice(0, 3500);
      const citizen_name = (form.querySelector("[name='name']")?.value || "").trim().slice(0, 120);
      const phone = toLatinDigits(form.querySelector("[name='phone']")?.value || "").trim().slice(0, 30);
      const consent = form.querySelector("[name='consent']")?.checked;
      if (title.length < 4 || desc.length < 15 || !citizen_name || phone.replace(/\D/g, "").length < 7 || !consent) {
        return showFormError(form, tr("يرجى تعبئة كافة الحقول المطلوبة بشكل صحيح.", "Please fill all required fields properly."));
      }
      if (!sb) return showFormError(form, tr("الخدمة غير متصلة حالياً. يرجى المحاولة لاحقاً.", "Service is currently unavailable."));
      const refCode = generateRef(pType === "event" ? "EV" : "PR");
      const btn = form.querySelector("button[type='submit']");
      const origTxt = btn?.textContent || "";
      if (btn) { btn.disabled = true; btn.textContent = tr("جارٍ الإرسال…", "Submitting…"); }
      try {
        const { error } = await sb.from("proposals").insert({
          ref_code: refCode,
          proposal_type: pType,
          title,
          description: desc,
          proposed_date: (form.querySelector("[name='proposed_date']")?.value || "").slice(0, 40),
          location: (form.querySelector("[name='location']")?.value || "").trim().slice(0, 200),
          district: (form.querySelector("[name='district']")?.value || "").trim().slice(0, 120),
          citizen_name,
          phone
        });
        if (error) throw error;
        markSubmitted("sf:last_proposal");
        showFormSuccess(form, refCode, "مقترحك");
      } catch (err) {
        showFormError(form, friendlyError(err, "تعذّر إرسال المقترح حالياً. يرجى المحاولة مجدداً.", "Failed to submit proposal. Please try again."));
        if (btn) { btn.disabled = false; btn.textContent = origTxt; }
      }
    });
  }

  // ----------------------------------------------------------
  // 8. Track Request (Last 4 Digits) + Flexible 1-5 Star Rating
  // ----------------------------------------------------------
  function setupTrackForm() {
    const form = document.querySelector("form[data-sb-form='track']");
    if (!form) return;
    const refInput = form.querySelector("[name='reference']");
    const tailInput = form.querySelector("[name='phone_tail']");
    const urlRef = new URLSearchParams(location.search).get("ref");
    if (urlRef && refInput) refInput.value = urlRef.trim().slice(0, 40);

    let resultBox = document.getElementById("track-result-box");
    if (!resultBox) {
      resultBox = document.createElement("div");
      resultBox.id = "track-result-box";
      resultBox.style.marginTop = "18px";
      form.after(resultBox);
    }

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const ref = (refInput?.value || "").trim().toUpperCase().slice(0, 40);
      const tail = toLatinDigits(tailInput?.value || "").replace(/\D/g, "");
      if (!ref || tail.length < 4) {
        resultBox.innerHTML = `<p class="form-alert">${tr("أدخل الرقم المرجعي وآخر 4 أرقام من رقم الهاتف.", "Enter your reference code and the last 4 digits of your phone.")}</p>`;
        return;
      }
      if (!sb) {
        resultBox.innerHTML = `<p class="form-alert">${tr("الخدمة غير متصلة حالياً. يرجى المحاولة لاحقاً.", "Service is currently unavailable.")}</p>`;
        return;
      }
      const phoneTail4 = tail.slice(-4);
      const btn = form.querySelector("button[type='submit']");
      if (btn) { btn.disabled = true; btn.textContent = tr("جارٍ البحث…", "Checking…"); }
      try {
        const { data, error } = await sb.rpc("track_request", { p_ref_code: ref, p_phone_tail: phoneTail4 });
        if (error) throw error;
        if (!data) {
          resultBox.innerHTML = `<div class="panel-box"><p class="form-alert">${tr("لم يُعثر على طلب مطابق لهذه البيانات. تحقّق من الرقم المرجعي وآخر 4 أرقام من هاتفك.", "No matching request found. Check your reference code and last 4 phone digits.")}</p></div>`;
        } else {
          const st = STATUS_META[data.status] || STATUS_META.new;
          const created = data.created_at ? new Date(data.created_at).toLocaleString(isEn() ? "en-US" : "ar-SY") : "";
          const canRate = data.kind === "complaint" && (data.status === "resolved" || data.status === "rejected");
          const currentRating = Number(data.rating) >= 1 && Number(data.rating) <= 5 ? Number(data.rating) : 0;

          let ratingHtml = "";
          if (canRate) {
            ratingHtml = `<div class="panel-box mt-4" id="rate-service-box" style="background:#f6f5ef">
              <h3>${currentRating ? tr("تقييمك لجودة المعالجة (يمكنك تعديله في أي وقت)", "Your Service Rating (Editable Anytime)") : tr("قيّم جودة معالجة الشكوى", "Rate Service Quality")}</h3>
              <p class="meta">${tr("رأيك يساعدنا على تحسين الخدمات في منطقة السفيرة:", "Your feedback helps improve services in Al-Safira:")}</p>
              <div id="star-picker" style="display:flex;gap:8px;margin:10px 0;font-size:28px;cursor:pointer;color:#B59B6B" role="radiogroup" aria-label="${tr("التقييم بالنجوم", "Star rating")}">
                ${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-star="${n}" aria-label="${n}" style="background:none;border:0;font-size:30px;cursor:pointer;color:${n <= currentRating ? "#B59B6B" : "#cbd5e1"}">★</button>`).join("")}
              </div>
              <input type="text" id="rate-note-in" class="field" maxlength="600" value="${esc(data.rating_note || "")}" placeholder="${tr("ملاحظة اختيارية…", "Optional note…")}" style="margin-bottom:10px">
              <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
                <button type="button" class="btn btn-primary btn-sm" id="rate-submit-btn">${currentRating ? tr("تحديث التقييم", "Update Rating") : tr("إرسال التقييم", "Submit Rating")}</button>
                <span id="rate-status-msg" class="meta" style="color:#054239;font-weight:700">${currentRating ? `${tr("تقييمك المسجّل:", "Saved rating:")} ${currentRating}/5` : ""}</span>
              </div>
            </div>`;
          }

          resultBox.innerHTML = `<div class="panel-box track-result">
            <div class="row">
              <h2 dir="ltr">${esc(data.ref_code)}</h2>
              <span class="status ${st.cls}">${esc(tr(st.ar, st.en))}</span>
            </div>
            <ul class="progress-steps ${data.status === "rejected" ? "is-rejected" : ""}" style="--step:${st.step}">
              <li class="${st.step >= 1 ? (st.step === 1 ? "is-current" : "is-done") : ""}"><span class="dot"></span>${tr("تم الاستلام", "Received")}</li>
              <li class="${st.step >= 2 ? (st.step === 2 ? "is-current" : "is-done") : ""}"><span class="dot"></span>${tr("قيد المعالجة", "In Progress")}</li>
              <li class="${st.step >= 3 ? "is-current" : ""}"><span class="dot"></span>${tr("النتيجة / الرد", "Resolved")}</li>
            </ul>
            <dl class="facts">
              <div><dt>${tr("نوع الطلب", "Type")}</dt><dd>${data.kind === "complaint" ? tr("شكوى", "Complaint") : tr("مقترح", "Proposal")}</dd></div>
              <div><dt>${tr("الجهة / العنوان", "Department / Title")}</dt><dd>${esc(data.title || "—")}</dd></div>
              <div><dt>${tr("تاريخ التقديم", "Submitted")}</dt><dd>${esc(created)}</dd></div>
            </dl>
            <h3>${tr("تفاصيل الطلب", "Details")}</h3>
            <p class="meta">${esc(data.description || "")}</p>
            ${data.admin_reply ? `<h3>${tr("رد الإدارة الرسمية", "Official Reply")}</h3><div class="office-notice" style="margin-top:8px"><p>${esc(data.admin_reply)}</p></div>` : `<p class="meta mt-4">${tr("لم يصدر رد نهائي بعد؛ يرجى المتابعة لاحقاً.", "No official reply yet. Please check back later.")}</p>`}
            ${ratingHtml}
          </div>`;

          // Wire flexible star rating widget (submit & update anytime)
          let selectedStars = currentRating;
          const stars = resultBox.querySelectorAll("[data-star]");
          stars.forEach((b) => {
            b.addEventListener("click", () => {
              selectedStars = Number(b.dataset.star);
              stars.forEach((x) => (x.style.color = Number(x.dataset.star) <= selectedStars ? "#B59B6B" : "#cbd5e1"));
            });
          });
          resultBox.querySelector("#rate-submit-btn")?.addEventListener("click", async () => {
            if (!selectedStars) return alert(tr("اختر عدد النجوم أولاً (من 1 إلى 5).", "Select a star rating first."));
            const rateBtn = resultBox.querySelector("#rate-submit-btn");
            const msgEl = resultBox.querySelector("#rate-status-msg");
            const note = (resultBox.querySelector("#rate-note-in")?.value || "").trim().slice(0, 600);
            if (rateBtn) rateBtn.disabled = true;
            try {
              const { data: ok, error: rErr } = await sb.rpc("rate_complaint", {
                p_ref_code: ref, p_phone_tail: phoneTail4, p_rating: selectedStars, p_note: note
              });
              if (rErr || !ok) throw (rErr || new Error("rating failed"));
              if (msgEl) msgEl.textContent = `${tr("شكراً لتقييمك! تم الحفظ بنجاح ✓", "Thank you! Rating saved ✓")} (${"★".repeat(selectedStars)})`;
              if (rateBtn) rateBtn.textContent = tr("تحديث التقييم", "Update Rating");
            } catch (rErr) {
              alert(friendlyError(rErr, "تعذّر حفظ التقييم حالياً. حاول مجدداً.", "Failed to save rating. Please try again."));
            } finally {
              if (rateBtn) rateBtn.disabled = false;
            }
          });
        }
      } catch (err) {
        resultBox.innerHTML = `<p class="form-alert">${esc(friendlyError(err, "تعذّر الاستعلام عن الطلب حالياً. يرجى المحاولة لاحقاً.", "Could not check request status right now."))}</p>`;
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = tr("اعرض الحالة", "Check Status"); }
      }
    });
  }

  // ----------------------------------------------------------
  // 9. Search Page & Plan Calculator
  // ----------------------------------------------------------
  async function setupSearchPage() {
    const out = document.getElementById("sb-search-results");
    if (!out) return;
    const q = (new URLSearchParams(location.search).get("q") || "").trim().slice(0, 120);
    const input = document.querySelector("main input[name='q']");
    if (input && q) input.value = q;
    if (q.length < 2) return;

    const pages = [
      { title: "تقديم شكوى | Submit Complaint", desc: "أبلغ عن مشكلة وحدد موقعها على خريطة السفيرة", url: "complaints/new.html" },
      { title: "تتبّع طلبك | Track Request", desc: "تحقق من حالة شكواك وتقييم الخدمة", url: "track.html" },
      { title: "جدول تقنين الكهرباء وضخ المياه | Power & Water", desc: "ساعات التغذية والضخ في أحياء وقرى السفيرة", url: "utilities.html" },
      { title: "دليل المفقودات والوثائق | Lost & Found", desc: "الوثائق والمقتنيات التي عُثر عليها لدى مديرية الأمن", url: "lost-found.html" },
      { title: "دليل القرى والمخاتير | Villages & Mukhtars", desc: "السفيرة، تل عرن، تل حاصل، خناصر، بنان الحص", url: "villages.html" },
      { title: "دليل الأفران والمواصلات | Bakeries & Transit", desc: "الأفران التموينية وخطوط السفيرة حلب", url: "bakeries-transit.html" },
      { title: "الأسئلة الشائعة | FAQ", desc: "إرشادات المعاملات والأوراق المطلوبة", url: "faq.html" },
      { title: "أرقام الطوارئ | Emergency", desc: "عمليات مديرية أمن السفيرة والإسعاف والدفاع المدني", url: "emergency.html" },
      { title: "الصيدليات المناوبة | Pharmacies", desc: "الصيدليات المناوبة اليوم وجدول المناوبات", url: "pharmacies.html" },
      { title: "المركز الإعلامي | Media Center", desc: "آخر الأخبار والتعميمات الرسمية لمنطقة السفيرة", url: "news.html" },
      { title: "الدوائر الخدمية | Public Offices", desc: "السجل المدني، بلدية السفيرة، مكتب البريد", url: "offices.html" },
      { title: "المخطط التنظيمي | Urban Plan", desc: "حاسبة البناء وضابطة البناء", url: "plan.html" },
      { title: "التقويم وأوقات الصلاة | Calendar & Prayers", desc: "أوقات الصلاة في السفيرة والتقويم الهجري والميلادي", url: "calendar.html" }
    ];
    const norm = (s) => s.toLowerCase().replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي");
    const nq = norm(q);
    let results = pages.filter((p) => norm(p.title + " " + p.desc).includes(nq));
    if (sb) {
      const { data: posts } = await sb.from("news_posts").select("id,title,title_en,summary,summary_en").limit(40);
      if (posts) {
        posts
          .filter((p) => norm(`${p.title} ${p.title_en} ${p.summary}`).includes(nq))
          .forEach((p) => results.push({ title: tr(p.title, p.title_en), desc: tr(p.summary, p.summary_en), url: `post.html?id=${encodeURIComponent(p.id)}` }));
      }
    }
    out.innerHTML = results.length
      ? `<div class="services">${results.map((r) => `<a class="svc" href="${esc(r.url)}"><h2>${esc(r.title)}</h2><p>${esc(r.desc)}</p><span class="go">${tr("افتح الصفحة", "Open")} <svg class="ico"><use href="#i-arrow"/></svg></span></a>`).join("")}</div>`
      : `<p class="empty">${tr(`لا توجد نتائج مطابقة لـ «${esc(q)}».`, `No results for "${esc(q)}".`)}</p>`;
  }

  function setupPlanCalc() {
    const form = document.querySelector("form[data-plan-calc]");
    const out = document.querySelector("[data-plan-calc-out]");
    if (!form || !out) return;
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const sel = form.querySelector("select[name='type']");
      const area = parseFloat(toLatinDigits(form.querySelector("input[name='area']")?.value || "").replace(",", "."));
      const opt = sel?.options[sel.selectedIndex];
      if (!opt || !opt.value) return (out.innerHTML = `<p class="form-alert">${tr("اختر صفة العقار أولاً.", "Select zone type first.")}</p>`);
      if (!area || area <= 0 || area > 100000) return (out.innerHTML = `<p class="form-alert">${tr("أدخل المساحة بالمتر المربع بشكل صحيح.", "Enter valid area in m².")}</p>`);
      const floors = Number(opt.dataset.floors || 2), cov = Number(opt.dataset.coverage || 50), height = Number(opt.dataset.height || 8);
      const floorArea = (area * cov) / 100, totalArea = floorArea * floors;
      out.innerHTML = `<dl class="calc-result">
        <div class="is-main"><dt>${tr("مجموع البناء المسموح", "Max Total Area")}</dt><dd>${totalArea.toFixed(1)} m²</dd></div>
        <div><dt>${tr("أقصى مساحة للطابق", "Max Floor Area")}</dt><dd>${floorArea.toFixed(1)} m² (${cov}%)</dd></div>
        <div><dt>${tr("عدد الطوابق", "Floors")}</dt><dd>${floors}</dd></div>
        <div><dt>${tr("الارتفاع الأقصى", "Max Height")}</dt><dd>${height} m</dd></div>
      </dl>`;
    });
  }

  function loadAllPublic() {
    loadSettings();
    loadEmergency();
    loadNews();
    loadPharmacies();
    loadUtilitiesPage();
    loadLostFoundPage();
    loadVillagesPage();
    loadBakeriesTransitPage();
    loadFaqPage();
    initPortalMap();
  }

  document.addEventListener("DOMContentLoaded", () => {
    loadAllPublic();
    setupComplaintForm();
    setupProposalForm();
    setupTrackForm();
    setupSearchPage();
    setupPlanCalc();
  });

  // Re-render dynamic lists cleanly on language toggle
  window.addEventListener("portal:langchange", () => {
    loadEmergency();
    loadNews();
    loadPharmacies();
    loadUtilitiesPage();
    loadLostFoundPage();
    loadVillagesPage();
    loadBakeriesTransitPage();
    loadFaqPage();
  });
})();

// تفعيل إشعارات OneSignal لجميع صفحات بوابة منطقة السفيرة
(function () {
  window.OneSignalDeferred = window.OneSignalDeferred || [];
  window.OneSignalDeferred.push(async function (OneSignal) {
    await OneSignal.init({
      appId: "7f3d751f-7b9e-41a4-9940-4e2eb54a228c",
    });
  });
  const s = document.createElement("script");
  s.src = "https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js";
  s.defer = true;
  document.head.appendChild(s);
})();

// تحميل المساعد الذكي المحلي في جميع صفحات البوابة
(function () {
  const sc = document.querySelector('script[src*="portal-supabase.js"]');
  const prefix = sc ? (sc.getAttribute("src") || "").replace("portal-supabase.js", "") : "";
  const a = document.createElement("script");
  a.src = prefix + "assistant.js";
  a.defer = true;
  document.body.appendChild(a);
})();
