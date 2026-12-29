/**
 * 奈米香蕉本事大｜Nano Banana 3 全功能實戰互動手冊
 * ㄚ亮笑長練功坊製作
 */
(function () {
  "use strict";

  const DATA = window.COURSE_DATA;
  const STORAGE_KEYS = {
    SETTINGS: "nb3_settings_v1",
    PROGRESS: "nb3_progress_v1",
    THEME: "nb3_theme_v1",
    PROMPT_INPUTS: "nb3_prompt_inputs_v1"
  };

  // ---------------------------------------------------------------------------
  // State Management
  // ---------------------------------------------------------------------------
  const state = {
    route: "home",
    sectionAnchor: null,
    settings: loadJSON(STORAGE_KEYS.SETTINGS, {
      styleName: "",
      artStyleId: "",
      customArtStyle: "",
      persona: ""
    }),
    progress: loadJSON(STORAGE_KEYS.PROGRESS, {
      units: {},
      checks: {}
    }),
    promptInputs: loadJSON(STORAGE_KEYS.PROMPT_INPUTS, {}),
    customOverrides: {}, // per-prompt free-edit text in session
    navGroupOpen: {} // collapsible sidebar groups state
  };

  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? Object.assign({}, fallback, JSON.parse(raw)) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage quota / private mode errors
    }
  }

  // ---------------------------------------------------------------------------
  // DOM References
  // ---------------------------------------------------------------------------
  const el = {
    sidebar: document.getElementById("sidebar"),
    sidebarBackdrop: document.getElementById("sidebar-backdrop"),
    mobileMenuBtn: document.getElementById("mobile-menu-btn"),
    sidebarNav: document.getElementById("sidebar-nav"),
    pageContainer: document.getElementById("page-container"),
    mainContent: document.getElementById("main-content"),
    searchInput: document.getElementById("global-search"),
    searchClearBtn: document.getElementById("search-clear-btn"),
    searchResults: document.getElementById("search-results"),
    openSettingsBtn: document.getElementById("open-settings-btn"),
    settingsTriggerSummary: document.getElementById("settings-trigger-summary"),
    settingsTriggerPill: document.getElementById("settings-trigger-pill"),
    settingsDialog: document.getElementById("settings-dialog"),
    settingsCloseBtn: document.getElementById("settings-close-btn"),
    settingsDoneBtn: document.getElementById("settings-done-btn"),
    settingStyleName: document.getElementById("setting-style-name"),
    settingStyleError: document.getElementById("setting-style-error"),
    settingArtStyle: document.getElementById("setting-art-style"),
    settingCustomArtStyle: document.getElementById("setting-custom-art-style"),
    settingPersona: document.getElementById("setting-persona"),
    resetSettingsBtn: document.getElementById("reset-settings-btn"),
    settingsStatus: document.getElementById("settings-status"),
    lightbox: document.getElementById("image-lightbox"),
    lightboxImg: document.getElementById("lightbox-img"),
    lightboxCaption: document.getElementById("lightbox-caption"),
    lightboxCloseBtn: document.getElementById("lightbox-close-btn"),
    toast: document.getElementById("toast")
  };

  // ---------------------------------------------------------------------------
  // Utilities
  // ---------------------------------------------------------------------------
  function escapeHTML(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  let toastTimer = null;
  function showToast(message) {
    el.toast.textContent = message;
    el.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.toast.hidden = true;
    }, 2400);
  }

  async function copyToClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // Fallback below
      }
    }
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    document.body.removeChild(ta);
    return ok;
  }

  function isValidStyleName(raw) {
    const trimmed = (raw || "").trim();
    if (!trimmed) return true;
    const bare = trimmed.startsWith("@") ? trimmed.slice(1) : trimmed;
    return /^[A-Za-z0-9_-]+$/.test(bare);
  }

  function formatStyleHandle(raw) {
    const trimmed = (raw || "").trim();
    if (!trimmed || !isValidStyleName(trimmed)) return "";
    return trimmed.startsWith("@") ? trimmed : "@" + trimmed;
  }

  function getSelectedArtStyle() {
    if (state.settings.artStyleId === "__custom__") {
      const custom = (state.settings.customArtStyle || "").trim();
      return custom ? { id: "__custom__", name: custom, prompt: custom, isCustom: true } : null;
    }
    if (!state.settings.artStyleId) return null;
    return DATA.artStyles.find((s) => s.id === state.settings.artStyleId) || null;
  }

  // ---------------------------------------------------------------------------
  // Theme Handling
  // ---------------------------------------------------------------------------
  function initTheme() {
    let saved = null;
    try {
      saved = localStorage.getItem(STORAGE_KEYS.THEME);
    } catch {
      saved = null;
    }
    const preferred =
      saved ||
      (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light");
    document.documentElement.setAttribute("data-theme", preferred);

    document.querySelectorAll(".theme-toggle-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const current = document.documentElement.getAttribute("data-theme");
        const next = current === "dark" ? "light" : "dark";
        document.documentElement.setAttribute("data-theme", next);
        try {
          localStorage.setItem(STORAGE_KEYS.THEME, next);
        } catch {
          // ignore
        }
        showToast(next === "dark" ? "已切換為深色護眼模式" : "已切換為溫暖淺色模式");
      });
    });
  }

  // ---------------------------------------------------------------------------
  // Personal Settings Modal (Plan A)
  // ---------------------------------------------------------------------------
  function openSettingsDialog() {
    if (typeof el.settingsDialog.showModal === "function") {
      el.settingsDialog.showModal();
    } else {
      el.settingsDialog.setAttribute("open", "");
    }
    el.settingArtStyle.focus();
  }

  function closeSettingsDialog() {
    if (typeof el.settingsDialog.close === "function") {
      el.settingsDialog.close();
    } else {
      el.settingsDialog.removeAttribute("open");
    }
  }

  function initSettingsPanel() {
    // Populate art styles dropdown (15 presets + custom option at bottom)
    DATA.artStyles.forEach((style) => {
      const opt = document.createElement("option");
      opt.value = style.id;
      opt.textContent = style.name;
      el.settingArtStyle.appendChild(opt);
    });
    const customOpt = document.createElement("option");
    customOpt.value = "__custom__";
    customOpt.textContent = "✏️ 自訂藝術風格...";
    el.settingArtStyle.appendChild(customOpt);

    // Hydrate values
    if (state.settings.customArtStyle && !state.settings.artStyleId) {
      state.settings.artStyleId = "__custom__";
    }
    el.settingStyleName.value = state.settings.styleName || "";
    el.settingArtStyle.value = state.settings.artStyleId || "";
    el.settingCustomArtStyle.value = state.settings.customArtStyle || "";
    el.settingCustomArtStyle.hidden = el.settingArtStyle.value !== "__custom__";
    el.settingPersona.value = state.settings.persona || "";
    updateSettingsStatus();

    const applySettingsUpdate = () => {
      const rawStyle = el.settingStyleName.value.trim();
      const valid = isValidStyleName(rawStyle);
      el.settingStyleName.classList.toggle("is-invalid", !valid);
      if (!valid) {
        el.settingStyleError.textContent = "⚠️ 樣式名稱僅限英文字母、數字、連字號（-）或底線（_），例如 @aliang-style";
        el.settingStyleError.hidden = false;
      } else {
        el.settingStyleError.hidden = true;
        el.settingStyleError.textContent = "";
      }

      state.settings.styleName = valid ? rawStyle : "";
      state.settings.artStyleId = el.settingArtStyle.value;
      state.settings.customArtStyle =
        el.settingArtStyle.value === "__custom__" ? el.settingCustomArtStyle.value.trim() : "";
      state.settings.persona = el.settingPersona.value.trim();
      saveJSON(STORAGE_KEYS.SETTINGS, state.settings);
      updateSettingsStatus();
      if (state.route === "home") renderHomePage();
      refreshAllVisiblePrompts();
      syncStyleGalleryCards();
    };

    el.settingArtStyle.addEventListener("change", () => {
      const isCustom = el.settingArtStyle.value === "__custom__";
      el.settingCustomArtStyle.hidden = !isCustom;
      if (isCustom) {
        el.settingCustomArtStyle.focus();
      } else {
        el.settingCustomArtStyle.value = "";
      }
      applySettingsUpdate();
    });
    el.settingCustomArtStyle.addEventListener("input", applySettingsUpdate);
    el.settingPersona.addEventListener("input", applySettingsUpdate);
    el.settingStyleName.addEventListener("input", applySettingsUpdate);

    el.openSettingsBtn.addEventListener("click", () => {
      closeMobileSidebar();
      openSettingsDialog();
    });
    el.settingsCloseBtn.addEventListener("click", closeSettingsDialog);
    el.settingsDoneBtn.addEventListener("click", () => {
      if (!isValidStyleName(el.settingStyleName.value)) {
        el.settingStyleName.focus();
        showToast("⚠️ 樣式名稱必須使用英文，請修改後再套用");
        return;
      }
      closeSettingsDialog();
      showToast("✨ 個人專屬設定已套用至全站提示詞！");
    });
    el.settingsDialog.addEventListener("click", (e) => {
      if (e.target === el.settingsDialog) closeSettingsDialog();
    });

    el.resetSettingsBtn.addEventListener("click", () => {
      state.settings = { styleName: "", artStyleId: "", customArtStyle: "", persona: "" };
      el.settingStyleName.value = "";
      el.settingStyleName.classList.remove("is-invalid");
      el.settingStyleError.hidden = true;
      el.settingArtStyle.value = "";
      el.settingCustomArtStyle.value = "";
      el.settingCustomArtStyle.hidden = true;
      el.settingPersona.value = "";
      saveJSON(STORAGE_KEYS.SETTINGS, state.settings);
      updateSettingsStatus();
      if (state.route === "home") renderHomePage();
      refreshAllVisiblePrompts();
      syncStyleGalleryCards();
      showToast("已重設個人專屬設定");
    });
  }

  function updateSettingsStatus() {
    const parts = [];
    const handle = formatStyleHandle(state.settings.styleName);
    const art = getSelectedArtStyle();
    if (handle) parts.push(handle);
    if (art) parts.push(art.name);
    if (state.settings.persona) parts.push("已設角色特徵");

    const configured = parts.length > 0;
    el.settingsStatus.textContent = configured
      ? `✓ 全站即時套用中：${parts.join("・")}`
      : "目前為預設範本（填寫後會自動替換全站提示詞）";

    el.openSettingsBtn.classList.toggle("is-configured", configured);
    el.settingsTriggerSummary.textContent = configured
      ? parts.join("・")
      : "點此設定 @樣式 與常用畫風";
    el.settingsTriggerPill.textContent = configured ? "已套用" : "設定";
  }

  // ---------------------------------------------------------------------------
  // Prompt Processing Engine (Declarative Fields + Smart Default Values)
  // ---------------------------------------------------------------------------
  function getSyncedValue(syncWith) {
    const handle = formatStyleHandle(state.settings.styleName);
    const art = getSelectedArtStyle();
    const persona = (state.settings.persona || "").trim();

    if (syncWith === "style") return handle || "";
    if (syncWith === "artStyle") return art ? art.prompt : "";
    if (syncWith === "persona") return persona || "";
    if (syncWith === "styleOrArt") {
      if (handle) return handle;
      if (art) return art.prompt;
      return "";
    }
    return "";
  }

  function resolvePromptText(promptObj) {
    if (state.customOverrides[promptObj.id] !== undefined) {
      return {
        plainText: state.customOverrides[promptObj.id],
        html: escapeHTML(state.customOverrides[promptObj.id]),
        synced: false,
        fields: []
      };
    }

    const handle = formatStyleHandle(state.settings.styleName);
    let workingText = promptObj.text;
    let synced = false;

    // 1. Replace direct @樣式名稱 / @你的樣式名稱 handles when user configured one
    const atRegex = /@(?:你的IP樣式名稱|你的樣式名稱|樣式名稱)/g;
    const hasAtHandle = atRegex.test(workingText);
    if (handle && hasAtHandle) {
      workingText = workingText.replace(atRegex, handle);
      synced = true;
    }

    // 2. Resolve declarative fields with priority: User manual input > Global setting > Default value
    const fields = promptObj.fields || [];
    const savedMap = state.promptInputs[promptObj.id] || {};
    let plainText = workingText;

    // Build token replacements for both plainText and HTML preview
    const tokenMeta = fields.map((f) => {
      const userVal = (savedMap[f.token] || "").trim();
      const globalVal = f.syncWith ? getSyncedValue(f.syncWith) : "";
      if (globalVal && !userVal) synced = true;

      const resolved = userVal || globalVal || f.defaultValue || f.token;
      const isCustomOrSynced = Boolean(userVal || globalVal);
      return { field: f, resolved, isCustomOrSynced, userVal, globalVal };
    });

    tokenMeta.forEach(({ field, resolved }) => {
      plainText = plainText.split(field.token).join(resolved);
    });

    // Build highlighted HTML using sentinel placeholders to avoid cross-replacement collisions
    let html = escapeHTML(workingText);
    if (handle && hasAtHandle) {
      const escHandle = escapeHTML(handle);
      html = html.split(escHandle).join(`<span class="prompt-var prompt-var--filled">${escHandle}</span>`);
    }

    tokenMeta.forEach(({ field, resolved, isCustomOrSynced }, idx) => {
      const escToken = escapeHTML(field.token);
      const sentinel = `%%NB3_FIELD_${idx}%%`;
      html = html.split(escToken).join(sentinel);
    });

    tokenMeta.forEach(({ resolved, isCustomOrSynced }, idx) => {
      const sentinel = `%%NB3_FIELD_${idx}%%`;
      const cls = isCustomOrSynced ? "prompt-var prompt-var--filled" : "prompt-var";
      html = html.split(sentinel).join(`<span class="${cls}">${escapeHTML(resolved)}</span>`);
    });

    return { plainText, html, synced, fields, tokenMeta };
  }

  // Registry of currently rendered prompt cards for live updates
  let activePromptRegistry = new Map();

  function promptSupportsSettings(promptObj) {
    const t = promptObj.text || "";
    if (promptObj.usesArtStyle || promptObj.usesPersona || promptObj.usesStyleBlock) return true;
    if (/@(?:你的IP樣式名稱|你的樣式名稱|樣式名稱)/.test(t)) return true;
    return (promptObj.fields || []).some((f) => Boolean(f.syncWith));
  }

  function renderPromptCard(promptObj) {
    const pid = promptObj.id;
    activePromptRegistry.set(pid, promptObj);

    const { html, synced, fields } = resolvePromptText(promptObj);
    const savedMap = state.promptInputs[pid] || {};
    const isEditing = state.customOverrides[pid] !== undefined;
    const canConfigure = promptSupportsSettings(promptObj);

    const fieldsHTML =
      !isEditing && fields.length > 0
        ? `<div class="prompt-fields" data-prompt-fields="${pid}">
            <div class="prompt-fields-hint">💡 未填寫的欄位會自動套用預設值，直接按「一鍵複製」即可使用</div>
            <div class="prompt-fields-grid">
              ${fields
                .map((f, idx) => {
                  const val = savedMap[f.token] || "";
                  const syncedVal = f.syncWith ? getSyncedValue(f.syncWith) : "";
                  const effectivePlaceholder = syncedVal
                    ? `已連動專屬設定：${syncedVal.slice(0, 28)}${syncedVal.length > 28 ? "…" : ""}`
                    : `預設：${f.defaultValue}`;
                  const inputId = `${pid}-f-${idx}`;
                  return `
                    <div class="prompt-field-item">
                      <label for="${inputId}">${escapeHTML(f.label)}</label>
                      <input
                        type="text"
                        id="${inputId}"
                        data-prompt-id="${pid}"
                        data-token="${escapeHTML(f.token)}"
                        value="${escapeHTML(val)}"
                        placeholder="${escapeHTML(effectivePlaceholder)}"
                      >
                    </div>`;
                })
                .join("")}
            </div>
          </div>`
        : "";

    return `
      <div class="prompt-card" data-prompt-card="${pid}">
        <div class="prompt-toolbar">
          <div class="prompt-label">
            <span>📋 ${escapeHTML(promptObj.label || "提示詞")}</span>
            ${synced ? `<span class="prompt-synced-tag" data-synced-badge>已套用個人設定</span>` : `<span class="prompt-synced-tag" data-synced-badge hidden>已套用個人設定</span>`}
          </div>
          <div class="prompt-actions">
            ${
              canConfigure
                ? `<button type="button" class="prompt-btn" data-open-settings="true" title="設定 @樣式名稱 與常用畫風">⚙️ 專屬設定</button>`
                : ""
            }
            <button type="button" class="prompt-btn" data-action="toggle-edit" data-prompt-id="${pid}">
              ${isEditing ? "檢視模式" : "自由編輯"}
            </button>
            <button type="button" class="prompt-btn" data-action="reset-prompt" data-prompt-id="${pid}" title="還原預設提示詞">
              還原
            </button>
            <button type="button" class="prompt-btn prompt-btn--copy" data-action="copy-prompt" data-prompt-id="${pid}">
              一鍵複製
            </button>
          </div>
        </div>
        ${fieldsHTML}
        ${
          isEditing
            ? `<textarea class="prompt-textarea" data-prompt-textarea="${pid}">${escapeHTML(state.customOverrides[pid])}</textarea>`
            : `<pre class="prompt-body" data-prompt-body="${pid}">${html}</pre>`
        }
      </div>
    `;
  }

  function refreshAllVisiblePrompts() {
    activePromptRegistry.forEach((promptObj, pid) => {
      const card = document.querySelector(`[data-prompt-card="${pid}"]`);
      if (!card) return;
      // Re-render card smoothly without losing sidebar input focus
      const wrapper = document.createElement("div");
      wrapper.innerHTML = renderPromptCard(promptObj);
      card.replaceWith(wrapper.firstElementChild);
    });
  }

  function updateSinglePromptBody(pid) {
    const promptObj = activePromptRegistry.get(pid);
    if (!promptObj) return;
    const bodyEl = document.querySelector(`[data-prompt-body="${pid}"]`);
    if (!bodyEl) return;
    const { html } = resolvePromptText(promptObj);
    bodyEl.innerHTML = html;
  }

  // ---------------------------------------------------------------------------
  // Progress Tracking
  // ---------------------------------------------------------------------------
  function getProgressStats() {
    const totalUnits = DATA.units.length;
    const doneUnits = DATA.units.filter((u) => state.progress.units[u.id]).length;
    const pct = Math.round((doneUnits / totalUnits) * 100);
    return { totalUnits, doneUnits, pct };
  }

  function updateProgressUI() {
    renderSidebarNav();
  }

  function syncPrepChecklistDOM(checked) {
    const prepUnit = DATA.units.find((u) => u.id === "prep");
    if (!prepUnit) return;
    const allIds = prepUnit.sections.flatMap((s) => (s.checklist || []).map((c) => c.id));
    allIds.forEach((id) => {
      state.progress.checks[id] = checked;
      const chk = document.querySelector(`[data-check-id="${id}"]`);
      if (chk) {
        chk.checked = checked;
        const label = chk.closest(".checklist-item");
        if (label) label.classList.toggle("is-checked", checked);
      }
    });
  }

  function toggleUnitDone(unitId) {
    const nextDone = !state.progress.units[unitId];
    state.progress.units[unitId] = nextDone;
    if (unitId === "prep") {
      syncPrepChecklistDOM(nextDone);
    }
    saveJSON(STORAGE_KEYS.PROGRESS, state.progress);
    updateProgressUI();
    const btn = document.querySelector(`[data-toggle-unit="${unitId}"]`);
    if (btn) {
      btn.classList.toggle("is-done", nextDone);
      btn.innerHTML = nextDone ? "✓ 已完成本單元" : "○ 標記本單元完成";
    }
    showToast(nextDone ? "太棒了！已標記本單元完成 🎉" : "已取消完成標記");
  }

  // ---------------------------------------------------------------------------
  // Sidebar Navigation Rendering (01-10 with Collapsible Subgroups)
  // ---------------------------------------------------------------------------
  function buildNavEntries() {
    const entries = [];
    let topNum = 0;
    let i = 0;

    while (i < DATA.units.length) {
      const u = DATA.units[i];
      if (u.navGroup && DATA.navGroups && DATA.navGroups[u.navGroup]) {
        topNum += 1;
        const gid = u.navGroup;
        const groupMeta = DATA.navGroups[gid];
        const children = [];
        let subIdx = 0;
        while (i < DATA.units.length && DATA.units[i].navGroup === gid) {
          subIdx += 1;
          children.push({
            unit: DATA.units[i],
            subNum: `${topNum}-${subIdx}`
          });
          i += 1;
        }
        entries.push({
          type: "group",
          id: gid,
          num: String(topNum).padStart(2, "0"),
          title: groupMeta.title,
          children
        });
      } else {
        topNum += 1;
        entries.push({
          type: "unit",
          num: String(topNum).padStart(2, "0"),
          unit: u
        });
        i += 1;
      }
    }
    return entries;
  }

  function renderSidebarNav() {
    const homeActive = state.route === "home" ? "is-active" : "";
    const entries = buildNavEntries();

    const itemsHTML = entries
      .map((entry) => {
        if (entry.type === "group") {
          const hasActiveChild = entry.children.some((c) => c.unit.id === state.route);
          const isOpen = !!state.navGroupOpen[entry.id];
          const allDone = entry.children.every((c) => state.progress.units[c.unit.id]);

          const subItemsHTML = entry.children
            .map(({ unit: u, subNum }) => {
              const active = state.route === u.id ? "is-active" : "";
              const done = state.progress.units[u.id];
              return `
                <li>
                  <a href="#${u.id}" class="nav-sublink ${active}" data-nav="${u.id}">
                    <span class="nav-link-left">
                      <span class="nav-subnum">${subNum}</span>
                      <span class="nav-link-text">${escapeHTML(u.shortTitle)}</span>
                    </span>
                    ${done ? `<span class="nav-done-badge" title="已完成">✓</span>` : ""}
                  </a>
                </li>
              `;
            })
            .join("");

          return `
            <li class="nav-group ${isOpen ? "is-open" : ""}">
              <button
                type="button"
                class="nav-group-btn ${hasActiveChild ? "has-active-child" : ""}"
                data-toggle-nav-group="${entry.id}"
                aria-expanded="${isOpen ? "true" : "false"}"
              >
                <span class="nav-link-left">
                  <span class="nav-num">${entry.num}</span>
                  <span class="nav-link-text">${escapeHTML(entry.title)}</span>
                </span>
                <span class="nav-group-right">
                  ${allDone ? `<span class="nav-done-badge" title="全部已完成">✓</span>` : ""}
                  <span class="nav-group-chevron" aria-hidden="true">▾</span>
                </span>
              </button>
              <ul class="nav-sublist" ${isOpen ? "" : "hidden"}>
                ${subItemsHTML}
              </ul>
            </li>
          `;
        }

        const u = entry.unit;
        const active = state.route === u.id ? "is-active" : "";
        const done = state.progress.units[u.id];
        return `
          <li>
            <a href="#${u.id}" class="nav-link ${active}" data-nav="${u.id}">
              <span class="nav-link-left">
                <span class="nav-num">${entry.num}</span>
                <span class="nav-link-text">${escapeHTML(u.shortTitle)}</span>
              </span>
              ${done ? `<span class="nav-done-badge" title="已完成">✓</span>` : ""}
            </a>
          </li>
        `;
      })
      .join("");

    el.sidebarNav.innerHTML = `
      <a href="#home" class="nav-home-link ${homeActive}" data-nav="home">
        <span class="nav-num">00</span>
        <span>課程總覽首頁</span>
      </a>
      <ul class="nav-list">
        ${itemsHTML}
      </ul>
    `;
  }

  // ---------------------------------------------------------------------------
  // Page Renderers
  // ---------------------------------------------------------------------------
  function renderHomePage() {
    activePromptRegistry.clear();
    const { totalUnits, doneUnits, pct } = getProgressStats();
    const totalPrompts = countAllPrompts();
    const handle = formatStyleHandle(state.settings.styleName);

    const roadmapHTML = buildNavEntries()
      .flatMap((entry) =>
        entry.type === "group"
          ? entry.children.map(({ unit: u, subNum }) => ({ u, num: subNum }))
          : [{ u: entry.unit, num: entry.num }]
      )
      .map(({ u, num }) => {
        const isDone = !!state.progress.units[u.id];
        return `
          <a href="#${u.id}" class="roadmap-pill ${isDone ? "is-done" : ""}" data-nav="${u.id}">
            <span class="roadmap-num">${num}</span>
            <span class="roadmap-icon" aria-hidden="true">${u.icon}</span>
            <span class="roadmap-label">${escapeHTML(u.shortTitle)}</span>
            ${isDone ? `<span class="roadmap-check" aria-label="已完成">✓</span>` : ""}
          </a>
        `;
      })
      .join("");

    el.pageContainer.innerHTML = `
      <section class="poster-home" aria-label="課程主視覺封面">
        <div class="poster-card">
          <div class="poster-copy">
            <div class="poster-brand-row">
              <a href="https://52hal.cc/al" class="brand-logo-pill brand-logo-pill--sm" target="_blank" rel="noopener noreferrer" aria-label="前往ㄚ亮笑長練功坊">
                <img src="assets/images/logo.png" alt="ㄚ亮笑長練功坊 Logo">
              </a>
              <a href="https://52hal.cc/al" class="hero-kicker hero-kicker--link" target="_blank" rel="noopener noreferrer">ㄚ亮笑長練功坊製作 ↗</a>
              <span class="hero-sub-badge">Nano Banana 3 全功能實戰</span>
            </div>

            <h1 class="poster-title">${escapeHTML(DATA.meta.title)}</h1>
            <p class="poster-subtitle">打造老師專屬的 AI 視覺素材庫</p>

            <ul class="poster-highlights">
              <li>
                <span class="hl-icon" aria-hidden="true">🧑‍🎨</span>
                <div class="hl-body">
                  <strong>專屬 IP 樣式庫</strong>
                  <span>從自畫像到三視圖，角色跨場景不走鐘</span>
                </div>
              </li>
              <li>
                <span class="hl-icon" aria-hidden="true">🛠️</span>
                <div class="hl-body">
                  <strong>編輯器五大神器</strong>
                  <span>一鍵改字、換風、局部選取、擴圖與擦除</span>
                </div>
              </li>
              <li>
                <span class="hl-icon" aria-hidden="true">🎁</span>
                <div class="hl-body">
                  <strong>八大教學延伸應用</strong>
                  <span>貼圖、Reels、AI Agent、Muse、簡報、漫畫、榮譽卡與海報</span>
                </div>
              </li>
            </ul>

            <div class="hero-actions">
              <a href="#prep" class="btn btn-primary" data-nav="prep">📋 開始課前準備 →</a>
              <a href="${escapeHTML(DATA.meta.slidesUrl)}" class="btn btn-secondary" target="_blank" rel="noopener noreferrer">📊 課程簡報 (PDF) ↗</a>
              <button type="button" class="btn btn-secondary" data-open-settings="true">
                ⚙️ ${handle ? `專屬樣式：${escapeHTML(handle)}` : "設定我的 @樣式"}
              </button>
              <a href="#appendix#appendix-styles" class="btn btn-secondary" data-internal="appendix#appendix-styles">🎨 15 種畫風庫</a>
            </div>

            <div class="poster-meta-bar">
              <span>📚 <strong>${totalUnits}</strong> 章完整實戰</span>
              <span class="meta-dot" aria-hidden="true">•</span>
              <span>📋 <strong>${totalPrompts}</strong> 組可一鍵複製提示詞</span>
              <span class="meta-dot" aria-hidden="true">•</span>
              <span>✅ 研習進度 <strong>${doneUnits}/${totalUnits}（${pct}%）</strong></span>
            </div>
          </div>

          <div class="poster-visual">
            <div class="poster-ip-frame">
              <img src="assets/images/ip-hero.jpg" alt="ㄚ亮笑長專屬個人 IP 全身揮手角色">
            </div>
          </div>
        </div>

        <nav class="poster-roadmap" aria-label="10 單元快速導覽">
          <div class="roadmap-heading">快速跳轉課程單元</div>
          <div class="roadmap-grid">
            ${roadmapHTML}
          </div>
        </nav>
      </section>
    `;
  }

  function countAllPrompts() {
    let count = 0;
    DATA.units.forEach((u) => {
      u.sections.forEach((s) => {
        if (s.prompts) count += s.prompts.length;
        if (s.subsections) {
          s.subsections.forEach((sub) => {
            if (sub.prompt) count += 1;
          });
        }
      });
    });
    return count;
  }

  function renderUnitPage(unit) {
    activePromptRegistry.clear();
    const isDone = !!state.progress.units[unit.id];
    const idx = DATA.units.findIndex((u) => u.id === unit.id);
    const prevUnit = idx > 0 ? DATA.units[idx - 1] : null;
    const nextUnit = idx < DATA.units.length - 1 ? DATA.units[idx + 1] : null;

    const tocHTML =
      unit.sections.length > 1
        ? `<div class="toc-pills" aria-label="本章快速跳轉">
            ${unit.sections
              .map(
                (s) =>
                  `<button type="button" class="toc-pill" data-scroll-to="${s.id}">${escapeHTML(s.title)}</button>`
              )
              .join("")}
          </div>`
        : "";

    const sectionsHTML = unit.sections.map((sec) => renderSection(sec)).join("");

    el.pageContainer.innerHTML = `
      <header class="unit-header">
        <div class="unit-header-top">
          <span class="unit-kicker">${unit.icon} ${escapeHTML(unit.badge)}</span>
          <button type="button" class="unit-complete-toggle ${isDone ? "is-done" : ""}" data-toggle-unit="${unit.id}">
            ${isDone ? "✓ 已完成本單元" : "○ 標記本單元完成"}
          </button>
        </div>
        <h1>${escapeHTML(unit.title)}</h1>
        <p>${escapeHTML(unit.subtitle)}</p>
        ${tocHTML}
      </header>

      ${sectionsHTML}

      <nav class="unit-pager" aria-label="章節上下頁切換">
        ${
          prevUnit
            ? `<a href="#${prevUnit.id}" class="pager-btn" data-nav="${prevUnit.id}">
                <span class="pager-dir">← 上一個單元</span>
                <span class="pager-title">${prevUnit.icon} ${escapeHTML(prevUnit.shortTitle)}</span>
              </a>`
            : `<a href="#home" class="pager-btn" data-nav="home">
                <span class="pager-dir">← 返回</span>
                <span class="pager-title">🏠 課程總覽首頁</span>
              </a>`
        }
        ${
          nextUnit
            ? `<a href="#${nextUnit.id}" class="pager-btn pager-btn--next" data-nav="${nextUnit.id}">
                <span class="pager-dir">下一個單元 →</span>
                <span class="pager-title">${nextUnit.icon} ${escapeHTML(nextUnit.shortTitle)}</span>
              </a>`
            : `<a href="#home" class="pager-btn pager-btn--next" data-nav="home">
                <span class="pager-dir">完成全部章節 →</span>
                <span class="pager-title">🏠 回到課程總覽首頁</span>
              </a>`
        }
      </nav>
    `;
  }

  function renderSection(sec) {
    let body = "";

    if (sec.callout) {
      const cls =
        sec.callout.type === "warning"
          ? "callout--warning"
          : sec.callout.type === "tip"
          ? "callout--tip"
          : "";
      body += `
        <div class="callout ${cls}">
          <div class="callout-title">${escapeHTML(sec.callout.title)}</div>
          <div>${escapeHTML(sec.callout.text)}</div>
        </div>
      `;
    }

    if (sec.links && sec.links.length > 0) {
      body += `<div class="link-row">
        ${sec.links
          .map((lnk) => {
            if (lnk.internalTarget) {
              return `<button type="button" class="link-chip" data-internal="${escapeHTML(lnk.internalTarget)}">${escapeHTML(lnk.label)} →</button>`;
            }
            return `<a href="${escapeHTML(lnk.url)}" class="link-chip" target="_blank" rel="noopener noreferrer">${escapeHTML(lnk.label)} ↗</a>`;
          })
          .join("")}
      </div>`;
    }

    if (sec.checklist && sec.checklist.length > 0) {
      body += `<ul class="checklist">
        ${sec.checklist
          .map((item) => {
            const checked = !!state.progress.checks[item.id];
            return `
              <li>
                <label class="checklist-item ${checked ? "is-checked" : ""}">
                  <input type="checkbox" data-check-id="${item.id}" ${checked ? "checked" : ""}>
                  <span>
                    <span class="checklist-title">${escapeHTML(item.title)}</span>
                    ${item.detail ? `<span class="checklist-detail">${escapeHTML(item.detail)}</span>` : ""}
                  </span>
                </label>
              </li>
            `;
          })
          .join("")}
      </ul>`;
    }

    const renderInlineLinks = (str) =>
      escapeHTML(str).replace(
        /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
        '<a href="$2" target="_blank" rel="noopener noreferrer">$1 ↗</a>'
      );

    if (sec.bullets && sec.bullets.length > 0) {
      body += `<ul class="content-bullets">
        ${sec.bullets.map((b) => `<li>${renderInlineLinks(b)}</li>`).join("")}
      </ul>`;
    }

    if (sec.orderedBullets && sec.orderedBullets.length > 0) {
      body += `<ol class="content-bullets">
        ${sec.orderedBullets.map((b) => `<li>${renderInlineLinks(b)}</li>`).join("")}
      </ol>`;
    }

    if (sec.prompts && sec.prompts.length > 0) {
      body += sec.prompts.map((p) => renderPromptCard(p)).join("");
    }

    if (sec.images && sec.images.length > 0) {
      body += renderImageGrid(sec.images);
    }

    if (sec.videos && sec.videos.length > 0) {
      body += renderVideoGrid(sec.videos);
    }

    if (sec.subsections && sec.subsections.length > 0) {
      body += sec.subsections
        .map((sub) => {
          return `
            <div class="subsection">
              <h3>${escapeHTML(sub.title)}</h3>
              ${sub.note ? `<p class="subsection-note">${escapeHTML(sub.note).replace(/\n/g, "<br>")}</p>` : ""}
              ${sub.prompt ? renderPromptCard(sub.prompt) : ""}
              ${sub.image ? renderImageGrid([sub.image]) : ""}
            </div>
          `;
        })
        .join("");
    }

    if (sec.quotePicker) {
      body += `
        <div class="quote-grid">
          ${DATA.sarcasticQuotes
            .map(
              (q, i) => `
              <button type="button" class="quote-card" data-pick-quote="${escapeHTML(q)}">
                <span class="quote-text">${i + 1}. 「${escapeHTML(q)}」</span>
                <span class="quote-action">⚡ 點擊帶入上方圖卡提示詞並複製</span>
              </button>
            `
            )
            .join("")}
        </div>
      `;
    }

    if (sec.styleGallery) {
      body += `
        <div class="style-gallery" id="style-gallery">
          ${DATA.artStyles
            .map((st, idx) => {
              const isSelected = state.settings.artStyleId === st.id;
              return `
                <article class="style-card ${isSelected ? "is-selected" : ""}" data-style-card="${st.id}">
                  <div>
                    <h3>${idx + 1}. ${escapeHTML(st.name)}</h3>
                    <div class="style-tags">
                      ${st.tags.map((t) => `<span class="style-tag">#${escapeHTML(t)}</span>`).join("")}
                    </div>
                    <p class="style-desc">${escapeHTML(st.prompt)}</p>
                  </div>
                  <div class="style-card-actions">
                    <button type="button" class="btn btn-sm btn-primary" data-copy-style="${st.id}">複製畫風</button>
                    <button type="button" class="btn btn-sm btn-secondary" data-select-style="${st.id}">
                      ${isSelected ? "✓ 目前預設畫風" : "設為側欄預設"}
                    </button>
                  </div>
                </article>
              `;
            })
            .join("")}
        </div>
      `;
    }

    if (sec.afterLinks && sec.afterLinks.links && sec.afterLinks.links.length > 0) {
      body += `
        <div class="after-links-box">
          ${sec.afterLinks.title ? `<h3 class="after-links-title">${escapeHTML(sec.afterLinks.title)}</h3>` : ""}
          <div class="link-row">
            ${sec.afterLinks.links
              .map(
                (lnk) =>
                  `<a href="${escapeHTML(lnk.url)}" class="link-chip" target="_blank" rel="noopener noreferrer">${escapeHTML(lnk.label)} ↗</a>`
              )
              .join("")}
          </div>
        </div>
      `;
    }

    return `
      <section class="section-card" id="${escapeHTML(sec.id)}">
        <h2 class="section-title">${escapeHTML(sec.title)}</h2>
        ${body}
      </section>
    `;
  }

  function renderImageGrid(images) {
    return `
      <div class="image-grid">
        ${images
          .map(
            (img) => `
            <figure class="example-figure">
              <button type="button" class="example-img-btn" data-lightbox-src="${escapeHTML(img.src)}" data-lightbox-caption="${escapeHTML(img.caption)}">
                <img src="${escapeHTML(img.src)}" alt="${escapeHTML(img.caption)}" loading="lazy">
              </button>
              <figcaption>
                <span>${escapeHTML(img.caption)}</span>
                <span aria-hidden="true">🔍</span>
              </figcaption>
            </figure>
          `
          )
          .join("")}
      </div>
    `;
  }

  function renderVideoGrid(videos) {
    return `
      <div class="video-grid">
        ${videos
          .map(
            (vid) => `
            <figure class="video-card">
              <div class="video-frame">
                <video controls playsinline preload="metadata" src="${escapeHTML(vid.src)}"></video>
              </div>
              <figcaption>
                <span>🎬 ${escapeHTML(vid.title)}</span>
              </figcaption>
            </figure>
          `
          )
          .join("")}
      </div>
    `;
  }

  function syncStyleGalleryCards() {
    document.querySelectorAll("[data-style-card]").forEach((card) => {
      const sid = card.getAttribute("data-style-card");
      const isSelected = state.settings.artStyleId === sid;
      card.classList.toggle("is-selected", isSelected);
      const btn = card.querySelector("[data-select-style]");
      if (btn) {
        btn.textContent = isSelected ? "✓ 目前預設畫風" : "設為側欄預設";
      }
    });
  }

  // ---------------------------------------------------------------------------
  // Router
  // ---------------------------------------------------------------------------
  function navigateTo(target, pushHash = true) {
    const [rawUnit, anchor] = target.replace(/^#/, "").split("#");
    const unitId = rawUnit || "home";
    const validUnit = DATA.units.find((u) => u.id === unitId);

    state.route = validUnit ? validUnit.id : "home";
    state.sectionAnchor = anchor || null;

    if (validUnit && validUnit.navGroup) {
      state.navGroupOpen[validUnit.navGroup] = true;
    }

    if (pushHash) {
      const nextHash = state.sectionAnchor ? `#${state.route}#${state.sectionAnchor}` : `#${state.route}`;
      if (location.hash !== nextHash) {
        history.pushState(null, "", nextHash);
      }
    }

    renderSidebarNav();
    if (state.route === "home") {
      renderHomePage();
    } else {
      renderUnitPage(validUnit);
    }

    closeMobileSidebar();

    if (state.sectionAnchor) {
      requestAnimationFrame(() => scrollToSection(state.sectionAnchor));
    } else {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }

  function scrollToSection(sectionId) {
    const target = document.getElementById(sectionId);
    if (!target) return;
    target.scrollIntoView({ behavior: "smooth", block: "start" });
    target.classList.remove("is-highlighted");
    void target.offsetWidth;
    target.classList.add("is-highlighted");
  }

  // ---------------------------------------------------------------------------
  // Global Search
  // ---------------------------------------------------------------------------
  function buildSearchIndex() {
    const items = [];
    DATA.units.forEach((u) => {
      items.push({
        title: `${u.icon} ${u.title}`,
        meta: `章節・${u.badge}`,
        target: u.id,
        haystack: `${u.title} ${u.shortTitle} ${u.subtitle}`.toLowerCase()
      });
      u.sections.forEach((s) => {
        let promptText = "";
        if (s.prompts) promptText += s.prompts.map((p) => `${p.label || ""} ${p.text}`).join(" ");
        if (s.subsections) {
          promptText += s.subsections
            .map((sub) => `${sub.title} ${sub.note || ""} ${sub.prompt ? sub.prompt.text : ""}`)
            .join(" ");
        }
        items.push({
          title: s.title,
          meta: `${u.icon} ${u.shortTitle}`,
          target: `${u.id}#${s.id}`,
          haystack: `${s.title} ${(s.bullets || []).join(" ")} ${promptText}`.toLowerCase()
        });
      });
    });

    DATA.artStyles.forEach((st) => {
      items.push({
        title: `🎨 ${st.name}`,
        meta: "附錄・15 種藝術風格庫",
        target: "appendix#appendix-styles",
        haystack: `${st.name} ${st.tags.join(" ")} ${st.prompt}`.toLowerCase()
      });
    });

    return items;
  }

  function initSearch() {
    const index = buildSearchIndex();

    const runSearch = () => {
      const q = el.searchInput.value.trim().toLowerCase();
      el.searchClearBtn.hidden = !q;
      if (!q) {
        el.searchResults.hidden = true;
        el.searchResults.innerHTML = "";
        return;
      }

      const matches = index.filter((item) => item.haystack.includes(q)).slice(0, 12);
      if (matches.length === 0) {
        el.searchResults.innerHTML = `<div class="search-empty">找不到符合「${escapeHTML(q)}」的講義或提示詞</div>`;
      } else {
        el.searchResults.innerHTML = matches
          .map(
            (m) => `
            <button type="button" class="search-result-item" data-search-target="${escapeHTML(m.target)}">
              <span class="search-result-title">${escapeHTML(m.title)}</span>
              <span class="search-result-meta">${escapeHTML(m.meta)}</span>
            </button>
          `
          )
          .join("");
      }
      el.searchResults.hidden = false;
    };

    el.searchInput.addEventListener("input", runSearch);
    el.searchClearBtn.addEventListener("click", () => {
      el.searchInput.value = "";
      runSearch();
      el.searchInput.focus();
    });

    el.searchResults.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-search-target]");
      if (!btn) return;
      const target = btn.getAttribute("data-search-target");
      el.searchResults.hidden = true;
      navigateTo(target);
    });

    document.addEventListener("click", (e) => {
      if (!e.target.closest(".sidebar-search")) {
        el.searchResults.hidden = true;
      }
    });
  }

  // ---------------------------------------------------------------------------
  // Lightbox Dialog
  // ---------------------------------------------------------------------------
  function openLightbox(src, caption) {
    el.lightboxImg.src = src;
    el.lightboxImg.alt = caption || "範例圖片預覽";
    el.lightboxCaption.textContent = caption || "範例圖片預覽";
    if (typeof el.lightbox.showModal === "function") {
      el.lightbox.showModal();
    } else {
      el.lightbox.setAttribute("open", "");
    }
  }

  function closeLightbox() {
    if (typeof el.lightbox.close === "function") {
      el.lightbox.close();
    } else {
      el.lightbox.removeAttribute("open");
    }
  }

  function initLightbox() {
    el.lightboxCloseBtn.addEventListener("click", closeLightbox);
    el.lightbox.addEventListener("click", (e) => {
      if (e.target === el.lightbox) closeLightbox();
    });
  }

  // ---------------------------------------------------------------------------
  // Mobile Drawer
  // ---------------------------------------------------------------------------
  function openMobileSidebar() {
    el.sidebar.classList.add("is-open");
    el.sidebarBackdrop.hidden = false;
    el.mobileMenuBtn.setAttribute("aria-expanded", "true");
  }

  function closeMobileSidebar() {
    el.sidebar.classList.remove("is-open");
    el.sidebarBackdrop.hidden = true;
    el.mobileMenuBtn.setAttribute("aria-expanded", "false");
  }

  // ---------------------------------------------------------------------------
  // Global Event Delegation
  // ---------------------------------------------------------------------------
  function initEventDelegation() {
    el.mobileMenuBtn.addEventListener("click", () => {
      if (el.sidebar.classList.contains("is-open")) {
        closeMobileSidebar();
      } else {
        openMobileSidebar();
      }
    });
    el.sidebarBackdrop.addEventListener("click", closeMobileSidebar);

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && el.sidebar.classList.contains("is-open")) {
        closeMobileSidebar();
      }
    });

    // Click delegation across the document
    document.addEventListener("click", async (e) => {
      // Toggle collapsible sidebar nav group
      const navGroupBtn = e.target.closest("[data-toggle-nav-group]");
      if (navGroupBtn) {
        const gid = navGroupBtn.getAttribute("data-toggle-nav-group");
        state.navGroupOpen[gid] = !state.navGroupOpen[gid];
        renderSidebarNav();
        return;
      }

      // Internal hash navigation links
      const navEl = e.target.closest("[data-nav]");
      if (navEl) {
        e.preventDefault();
        navigateTo(navEl.getAttribute("data-nav"));
        return;
      }

      // Internal cross-links (unit#section)
      const internalBtn = e.target.closest("[data-internal]");
      if (internalBtn) {
        e.preventDefault();
        navigateTo(internalBtn.getAttribute("data-internal"));
        return;
      }

      // Section TOC pills
      const scrollBtn = e.target.closest("[data-scroll-to]");
      if (scrollBtn) {
        scrollToSection(scrollBtn.getAttribute("data-scroll-to"));
        return;
      }

      // Toggle unit completion
      const toggleUnitBtn = e.target.closest("[data-toggle-unit]");
      if (toggleUnitBtn) {
        toggleUnitDone(toggleUnitBtn.getAttribute("data-toggle-unit"));
        return;
      }

      // Open personal settings modal from any quick button
      if (e.target.closest("[data-open-settings]")) {
        openSettingsDialog();
        return;
      }

      // Prompt card actions
      const actionBtn = e.target.closest("[data-action]");
      if (actionBtn) {
        const action = actionBtn.getAttribute("data-action");
        const pid = actionBtn.getAttribute("data-prompt-id");
        const promptObj = activePromptRegistry.get(pid);
        if (!promptObj) return;

        if (action === "copy-prompt") {
          const { plainText } = resolvePromptText(promptObj);
          const ok = await copyToClipboard(plainText);
          showToast(ok ? "✓ 已複製提示詞！直接貼到 Gemini 使用" : "複製失敗，請手動選取複製");
        } else if (action === "toggle-edit") {
          if (state.customOverrides[pid] !== undefined) {
            delete state.customOverrides[pid];
          } else {
            const { plainText } = resolvePromptText(promptObj);
            state.customOverrides[pid] = plainText;
          }
          const card = document.querySelector(`[data-prompt-card="${pid}"]`);
          if (card) {
            const wrap = document.createElement("div");
            wrap.innerHTML = renderPromptCard(promptObj);
            card.replaceWith(wrap.firstElementChild);
          }
        } else if (action === "reset-prompt") {
          delete state.customOverrides[pid];
          delete state.promptInputs[pid];
          saveJSON(STORAGE_KEYS.PROMPT_INPUTS, state.promptInputs);
          const card = document.querySelector(`[data-prompt-card="${pid}"]`);
          if (card) {
            const wrap = document.createElement("div");
            wrap.innerHTML = renderPromptCard(promptObj);
            card.replaceWith(wrap.firstElementChild);
          }
          showToast("已還原此提示詞的預設內容");
        }
        return;
      }

      // Image Lightbox trigger
      const imgBtn = e.target.closest("[data-lightbox-src]");
      if (imgBtn) {
        openLightbox(
          imgBtn.getAttribute("data-lightbox-src"),
          imgBtn.getAttribute("data-lightbox-caption")
        );
        return;
      }

      // Sarcastic quote quick-pick
      const quoteBtn = e.target.closest("[data-pick-quote]");
      if (quoteBtn) {
        const quote = quoteBtn.getAttribute("data-pick-quote");
        const pid = "p-poster-quote";
        const token = "[填入你的金句]";
        if (!state.promptInputs[pid]) state.promptInputs[pid] = {};
        state.promptInputs[pid][token] = quote;
        delete state.customOverrides[pid];
        saveJSON(STORAGE_KEYS.PROMPT_INPUTS, state.promptInputs);

        // Update input value & body
        const card = document.querySelector(`[data-prompt-card="${pid}"]`);
        const promptObj = activePromptRegistry.get(pid);
        if (card && promptObj) {
          const wrap = document.createElement("div");
          wrap.innerHTML = renderPromptCard(promptObj);
          card.replaceWith(wrap.firstElementChild);
          const { plainText } = resolvePromptText(promptObj);
          await copyToClipboard(plainText);
          showToast(`已帶入「${quote.slice(0, 12)}…」並複製完整提示詞！`);
        }
        return;
      }

      // Art style copy / set default
      const copyStyleBtn = e.target.closest("[data-copy-style]");
      if (copyStyleBtn) {
        const st = DATA.artStyles.find((s) => s.id === copyStyleBtn.getAttribute("data-copy-style"));
        if (st) {
          await copyToClipboard(st.prompt);
          showToast(`✓ 已複製畫風「${st.name}」`);
        }
        return;
      }

      const selectStyleBtn = e.target.closest("[data-select-style]");
      if (selectStyleBtn) {
        const sid = selectStyleBtn.getAttribute("data-select-style");
        const st = DATA.artStyles.find((s) => s.id === sid);
        if (st) {
          state.settings.artStyleId = sid;
          state.settings.customArtStyle = "";
          el.settingArtStyle.value = sid;
          el.settingCustomArtStyle.value = "";
          el.settingCustomArtStyle.hidden = true;
          saveJSON(STORAGE_KEYS.SETTINGS, state.settings);
          updateSettingsStatus();
          syncStyleGalleryCards();
          showToast(`✨ 已將「${st.name}」設為全站常用畫風`);
        }
      }
    });

    // Input delegation for inline prompt fields & free-edit textarea
    document.addEventListener("input", (e) => {
      const fieldInput = e.target.closest("[data-prompt-id][data-token]");
      if (fieldInput) {
        const pid = fieldInput.getAttribute("data-prompt-id");
        const token = fieldInput.getAttribute("data-token");
        if (!state.promptInputs[pid]) state.promptInputs[pid] = {};
        state.promptInputs[pid][token] = fieldInput.value;
        saveJSON(STORAGE_KEYS.PROMPT_INPUTS, state.promptInputs);
        updateSinglePromptBody(pid);
        return;
      }

      const ta = e.target.closest("[data-prompt-textarea]");
      if (ta) {
        const pid = ta.getAttribute("data-prompt-textarea");
        state.customOverrides[pid] = ta.value;
      }
    });

    // Checkbox delegation for prep checklist
    document.addEventListener("change", (e) => {
      const chk = e.target.closest("[data-check-id]");
      if (!chk) return;
      const cid = chk.getAttribute("data-check-id");
      state.progress.checks[cid] = chk.checked;
      saveJSON(STORAGE_KEYS.PROGRESS, state.progress);
      const label = chk.closest(".checklist-item");
      if (label) label.classList.toggle("is-checked", chk.checked);

      // Two-way sync prep unit completion with all prep checklist items
      const prepUnit = DATA.units.find((u) => u.id === "prep");
      if (prepUnit) {
        const allIds = prepUnit.sections.flatMap((s) => (s.checklist || []).map((c) => c.id));
        const allDone = allIds.length > 0 && allIds.every((id) => state.progress.checks[id]);
        if (allDone !== !!state.progress.units.prep) {
          state.progress.units.prep = allDone;
          saveJSON(STORAGE_KEYS.PROGRESS, state.progress);
          updateProgressUI();
          const btn = document.querySelector('[data-toggle-unit="prep"]');
          if (btn) {
            btn.classList.toggle("is-done", allDone);
            btn.innerHTML = allDone ? "✓ 已完成本單元" : "○ 標記本單元完成";
          }
          if (allDone) {
            showToast("🎉 課前準備全部完成！已自動標記本單元完成");
          }
        }
      }
    });

    window.addEventListener("hashchange", () => {
      navigateTo(location.hash || "home", false);
    });
  }

  // ---------------------------------------------------------------------------
  // Bootstrap
  // ---------------------------------------------------------------------------
  function init() {
    initTheme();
    initSettingsPanel();
    initSearch();
    initLightbox();
    initEventDelegation();
    updateProgressUI();
    navigateTo(location.hash || "home", false);
  }

  init();
})();
