(function () {
  "use strict";

  const data = window.PAN_DATA || { categories: [], resources: [], lastUpdated: "" };
  const categories = data.categories || [];
  const resources = data.resources || [];
  const categoryById = new Map(categories.map((category) => [category.id, category]));
  const resourceById = new Map(resources.map((resource) => [resource.id, resource]));
  const favoriteKey = "shadowloop-pan-favorites-v1";
  const themeKey = "shadowloop-pan-theme-v1";
  const viewKey = "shadowloop-pan-view-v1";
  const analyticsBase = "https://shadowloop.us.ci";

  const elements = {
    categoryNav: document.querySelector("#categoryNav"),
    mobileCategories: document.querySelector("#mobileCategories"),
    tagCloud: document.querySelector("#tagCloud"),
    clearTagsButton: document.querySelector("#clearTagsButton"),
    searchInput: document.querySelector("#searchInput"),
    favoritesButton: document.querySelector("#favoritesButton"),
    themeButton: document.querySelector("#themeButton"),
    sortSelect: document.querySelector("#sortSelect"),
    gridViewButton: document.querySelector("#gridViewButton"),
    listViewButton: document.querySelector("#listViewButton"),
    resourceGrid: document.querySelector("#resourceGrid"),
    emptyState: document.querySelector("#emptyState"),
    resetFiltersButton: document.querySelector("#resetFiltersButton"),
    activeFilters: document.querySelector("#activeFilters"),
    totalCount: document.querySelector("#totalCount"),
    availableCount: document.querySelector("#availableCount"),
    lastUpdated: document.querySelector("#lastUpdated"),
    todayVisits: document.querySelector("#todayVisits"),
    todayUniqueIps: document.querySelector("#todayUniqueIps"),
    resourceDialog: document.querySelector("#resourceDialog"),
    closeDialogButton: document.querySelector("#closeDialogButton"),
    dialogContent: document.querySelector("#dialogContent")
  };

  const state = {
    category: "all",
    tag: "",
    query: "",
    favoritesOnly: false,
    sort: "recommended",
    view: readStorage(viewKey, "grid")
  };

  const favorites = new Set(readStorage(favoriteKey, []));
  let toastTimer = 0;

  function readStorage(key, fallback) {
    try {
      const value = localStorage.getItem(key);
      return value ? JSON.parse(value) : fallback;
    } catch (_error) {
      return fallback;
    }
  }

  function writeStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (_error) {
      // Storage can be unavailable in private browsing; the current session still works.
    }
  }

  function renderPanStats(payload) {
    elements.todayVisits.textContent = String(payload.today?.pageviews ?? "--");
    elements.todayUniqueIps.textContent = String(payload.today?.unique_ips ?? "--");
  }

  function loadPanStats() {
    const callbackName = `__panStats_${Date.now()}_${Math.floor(Math.random() * 100000)}`;
    const script = document.createElement("script");
    let timeout = 0;

    function cleanup() {
      window.clearTimeout(timeout);
      delete window[callbackName];
      script.remove();
    }

    window[callbackName] = (payload) => {
      renderPanStats(payload || {});
      cleanup();
    };
    script.onerror = () => {
      elements.todayVisits.textContent = "--";
      elements.todayUniqueIps.textContent = "--";
      cleanup();
    };
    timeout = window.setTimeout(script.onerror, 12000);

    const url = new URL(`${analyticsBase}/pan/stats.js`);
    url.searchParams.set("callback", callbackName);
    url.searchParams.set("_", String(Date.now()));
    script.src = url.href;
    document.head.appendChild(script);
  }

  function trackPanVisit() {
    try {
      const pixel = new Image(1, 1);
      pixel.onload = loadPanStats;
      pixel.onerror = () => {
        elements.todayVisits.textContent = "--";
        elements.todayUniqueIps.textContent = "--";
      };
      const url = new URL(`${analyticsBase}/pan/visit.gif`);
      url.searchParams.set("path", location.pathname);
      url.searchParams.set("_", String(Date.now()));
      pixel.src = url.href;
    } catch (_error) {
      elements.todayVisits.textContent = "--";
      elements.todayUniqueIps.textContent = "--";
    }
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function safeUrl(value) {
    try {
      const url = new URL(value);
      return ["http:", "https:"].includes(url.protocol) ? url.href : "";
    } catch (_error) {
      return "";
    }
  }

  function normalize(value) {
    return String(value || "").trim().toLocaleLowerCase("zh-CN");
  }

  function formatDate(value) {
    if (!value) return "--";
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    return match ? `${match[1]}.${match[2]}.${match[3]}` : value;
  }

  function icon(name, size) {
    const style = size ? ` style="width:${Number(size)}px;height:${Number(size)}px"` : "";
    return `<i data-lucide="${escapeHtml(name)}"${style} aria-hidden="true"></i>`;
  }

  function refreshIcons() {
    if (window.lucide && typeof window.lucide.createIcons === "function") {
      window.lucide.createIcons();
    }
  }

  function categoryFor(resource) {
    return categoryById.get(resource.category) || { name: "其他", icon: "folder", color: "#65737c" };
  }

  function categoryCount(categoryId) {
    if (categoryId === "all") return resources.length;
    return resources.filter((resource) => resource.category === categoryId).length;
  }

  function buildNavigation() {
    const allCategories = [{ id: "all", name: "全部资源", icon: "layout-grid", color: "var(--accent)" }, ...categories];
    elements.categoryNav.innerHTML = allCategories.map((category) => `
      <button class="category-button ${state.category === category.id ? "is-active" : ""}"
        type="button" data-category="${escapeHtml(category.id)}"
        style="--category-color:${escapeHtml(category.color)}"
        aria-pressed="${state.category === category.id}">
        <span class="category-icon">${icon(category.icon)}</span>
        <strong>${escapeHtml(category.name)}</strong>
        <span>${categoryCount(category.id)}</span>
      </button>
    `).join("");

    elements.mobileCategories.innerHTML = allCategories.map((category) => `
      <button class="mobile-category ${state.category === category.id ? "is-active" : ""}"
        type="button" data-category="${escapeHtml(category.id)}"
        aria-pressed="${state.category === category.id}">
        ${icon(category.icon, 14)}
        <span>${escapeHtml(category.name)}</span>
      </button>
    `).join("");
    refreshIcons();
  }

  function buildTagCloud() {
    const counts = new Map();
    resources.forEach((resource) => {
      (resource.tags || []).forEach((tag) => counts.set(tag, (counts.get(tag) || 0) + 1));
    });
    const tags = [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "zh-CN"))
      .slice(0, 18);

    elements.tagCloud.innerHTML = tags.map(([tag, count]) => `
      <button class="tag-button ${state.tag === tag ? "is-active" : ""}" type="button"
        data-tag="${escapeHtml(tag)}" aria-pressed="${state.tag === tag}">
        ${escapeHtml(tag)} · ${count}
      </button>
    `).join("");
  }

  function matchesFilters(resource) {
    if (state.category !== "all" && resource.category !== state.category) return false;
    if (state.tag && !(resource.tags || []).includes(state.tag)) return false;
    if (state.favoritesOnly && !favorites.has(resource.id)) return false;
    if (!state.query) return true;

    const haystack = normalize([
      resource.title,
      resource.description,
      resource.videoTitle,
      resource.platform,
      resource.level,
      resource.format,
      ...(resource.tags || [])
    ].join(" "));
    return normalize(state.query).split(/\s+/).every((part) => haystack.includes(part));
  }

  function getVisibleResources() {
    const list = resources.filter(matchesFilters);
    return list.sort((a, b) => {
      if (state.sort === "title") return a.title.localeCompare(b.title, "zh-CN");
      if (state.sort === "updated") return String(b.updated).localeCompare(String(a.updated));
      return Number(b.pinnedOrder || 0) - Number(a.pinnedOrder || 0) ||
        Number(Boolean(b.featured)) - Number(Boolean(a.featured)) ||
        String(b.updated).localeCompare(String(a.updated));
    });
  }

  function resourceCard(resource) {
    const category = categoryFor(resource);
    const isFavorite = favorites.has(resource.id);
    const url = safeUrl(resource.url);
    const recommendation = resource.featured
      ? `<span class="mini-tag is-recommended">${icon("pin", 12)}首页推荐</span>`
      : "";
    const action = url
      ? `<a class="primary-button" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${icon("external-link", 15)}保存到云盘</a>`
      : `<span class="pending-label">${icon("link-2-off", 15)}链接待补充</span>`;

    return `
      <article class="resource-card ${url ? "" : "is-pending"}" data-resource-id="${escapeHtml(resource.id)}" style="--card-accent:${escapeHtml(category.color)}">
        <div class="card-head">
          <span class="resource-type">${icon(category.icon, 15)}<span>${escapeHtml(category.name)}</span></span>
          <div class="card-head-actions">
            ${recommendation}
            <button class="favorite-button ${isFavorite ? "is-active" : ""}" type="button"
              data-action="favorite" data-id="${escapeHtml(resource.id)}"
              aria-label="${isFavorite ? "取消收藏" : "收藏"} ${escapeHtml(resource.title)}"
              aria-pressed="${isFavorite}">
              ${icon("bookmark", 16)}
            </button>
          </div>
        </div>
        <h2>${escapeHtml(resource.title)}</h2>
        <p class="resource-description">${escapeHtml(resource.description)}</p>
        <div class="card-meta">
          <span>${icon("hard-drive", 13)}${escapeHtml(resource.platform)}</span>
          <span>${icon("calendar-days", 13)}${escapeHtml(formatDate(resource.updated))}</span>
        </div>
        <div class="card-actions">
          ${action}
          <button class="secondary-button" type="button" data-action="details" data-id="${escapeHtml(resource.id)}">
            ${icon("info", 15)}详情
          </button>
        </div>
      </article>
    `;
  }

  function renderActiveFilters() {
    const filters = [];
    if (state.category !== "all") {
      filters.push({ label: categoryFor({ category: state.category }).name || "分类", key: "category" });
    }
    if (state.tag) filters.push({ label: state.tag, key: "tag" });
    if (state.query) filters.push({ label: `搜索：${state.query}`, key: "query" });
    if (state.favoritesOnly) filters.push({ label: "只看收藏", key: "favorites" });

    elements.activeFilters.innerHTML = filters.map((filter) => `
      <span class="filter-pill">
        ${escapeHtml(filter.label)}
        <button type="button" data-remove-filter="${filter.key}" aria-label="移除筛选：${escapeHtml(filter.label)}">${icon("x", 12)}</button>
      </span>
    `).join("");
  }

  function render() {
    const visible = getVisibleResources();
    elements.resourceGrid.classList.toggle("is-list", state.view === "list");
    elements.resourceGrid.innerHTML = visible.map(resourceCard).join("");
    elements.emptyState.hidden = visible.length !== 0;
    elements.resourceGrid.hidden = visible.length === 0;
    document.querySelector("#totalCount").textContent = String(resources.length);
    document.querySelector("#availableCount").textContent = String(visible.length);
    elements.lastUpdated.textContent = formatDate(data.lastUpdated);
    elements.favoritesButton.setAttribute("aria-pressed", String(state.favoritesOnly));
    elements.gridViewButton.classList.toggle("is-active", state.view === "grid");
    elements.listViewButton.classList.toggle("is-active", state.view === "list");
    elements.gridViewButton.setAttribute("aria-pressed", String(state.view === "grid"));
    elements.listViewButton.setAttribute("aria-pressed", String(state.view === "list"));
    renderActiveFilters();
    refreshIcons();
  }

  function showToast(message) {
    let toast = document.querySelector(".toast");
    if (!toast) {
      toast = document.createElement("div");
      toast.className = "toast";
      toast.setAttribute("role", "status");
      document.body.appendChild(toast);
    }
    window.clearTimeout(toastTimer);
    toast.textContent = message;
    toast.classList.add("is-visible");
    toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 2200);
  }

  function toggleFavorite(id) {
    const resource = resourceById.get(id);
    if (!resource) return;
    if (favorites.has(id)) {
      favorites.delete(id);
      showToast("已取消收藏");
    } else {
      favorites.add(id);
      showToast("已加入收藏");
    }
    writeStorage(favoriteKey, [...favorites]);
    render();
  }

  async function copyLink(id) {
    const resource = resourceById.get(id);
    const url = safeUrl(resource && resource.url);
    if (!url) {
      showToast("这条资源还没有填写云盘链接");
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      showToast("云盘链接已复制");
    } catch (_error) {
      showToast("复制失败，请打开详情后手动复制");
    }
  }

  function openDetails(id) {
    const resource = resourceById.get(id);
    if (!resource) return;
    const category = categoryFor(resource);
    const url = safeUrl(resource.url);
    const videoUrl = safeUrl(resource.videoUrl);
    const videoTitle = resource.videoTitle || "在 B 站查看对应视频";
    const isFavorite = favorites.has(resource.id);
    const videoCard = videoUrl ? `
          <div class="dialog-link-card">
            <small>B站对应视频</small>
            <strong>${escapeHtml(videoTitle)}</strong>
            <a href="${escapeHtml(videoUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(videoUrl)}</a>
          </div>` : "";
    elements.dialogContent.innerHTML = `
      <div class="dialog-hero" style="--card-accent:${escapeHtml(category.color)}">
        <span class="dialog-category">${icon(category.icon, 15)}${escapeHtml(category.name)}</span>
        <h2>${escapeHtml(resource.title)}</h2>
        <p>${escapeHtml(resource.description)}</p>
      </div>
      <div class="dialog-body">
        <div class="dialog-link-list">
          <div class="dialog-link-card">
            <small>云盘分享</small>
            <strong>${escapeHtml(resource.platform)}</strong>
            ${url ? `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(url)}</a>` : `<span>链接待补充</span>`}
          </div>
          ${videoCard}
        </div>
        <div class="dialog-actions">
          ${url ? `<a class="primary-button" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${icon("external-link", 16)}打开云盘</a>` : `<button class="primary-button" type="button" disabled>${icon("link-2-off", 16)}链接待补充</button>`}
          ${videoUrl ? `<a class="secondary-button" href="${escapeHtml(videoUrl)}" target="_blank" rel="noopener noreferrer">${icon("video", 16)}查看 B 站视频</a>` : ""}
          <button class="secondary-button" type="button" data-dialog-action="copy" data-id="${escapeHtml(resource.id)}" ${url ? "" : "disabled"}>${icon("copy", 16)}复制链接</button>
          <button class="secondary-button" type="button" data-dialog-action="favorite" data-id="${escapeHtml(resource.id)}">${icon("bookmark", 16)}${isFavorite ? "取消收藏" : "加入收藏"}</button>
        </div>
      </div>
    `;
    refreshIcons();
    if (typeof elements.resourceDialog.showModal === "function") {
      elements.resourceDialog.showModal();
    } else {
      elements.resourceDialog.setAttribute("open", "");
    }
    document.body.style.overflow = "hidden";
  }

  function closeDialog() {
    if (typeof elements.resourceDialog.close === "function") elements.resourceDialog.close();
    else elements.resourceDialog.removeAttribute("open");
    document.body.style.overflow = "";
  }

  function resetFilters() {
    state.category = "all";
    state.tag = "";
    state.query = "";
    state.favoritesOnly = false;
    state.sort = "recommended";
    elements.searchInput.value = "";
    elements.sortSelect.value = state.sort;
    buildNavigation();
    buildTagCloud();
    render();
  }

  function setTheme(theme) {
    document.documentElement.dataset.theme = theme;
    const dark = theme === "dark";
    elements.themeButton.innerHTML = icon(dark ? "sun" : "moon");
    elements.themeButton.setAttribute("aria-label", dark ? "切换浅色模式" : "切换深色模式");
    document.querySelector('meta[name="theme-color"]').setAttribute("content", dark ? "#11171b" : "#f5f7f9");
    writeStorage(themeKey, theme);
    refreshIcons();
  }

  function bindEvents() {
    elements.categoryNav.addEventListener("click", (event) => {
      const button = event.target.closest("[data-category]");
      if (!button) return;
      state.category = button.dataset.category;
      buildNavigation();
      render();
    });

    elements.mobileCategories.addEventListener("click", (event) => {
      const button = event.target.closest("[data-category]");
      if (!button) return;
      state.category = button.dataset.category;
      buildNavigation();
      render();
    });

    elements.tagCloud.addEventListener("click", (event) => {
      const button = event.target.closest("[data-tag]");
      if (!button) return;
      state.tag = state.tag === button.dataset.tag ? "" : button.dataset.tag;
      buildTagCloud();
      render();
    });

    elements.clearTagsButton.addEventListener("click", () => {
      state.tag = "";
      buildTagCloud();
      render();
    });

    elements.searchInput.addEventListener("input", (event) => {
      state.query = event.target.value.trim();
      render();
    });

    elements.favoritesButton.addEventListener("click", () => {
      state.favoritesOnly = !state.favoritesOnly;
      render();
    });

    elements.themeButton.addEventListener("click", () => {
      setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
    });

    elements.sortSelect.addEventListener("change", (event) => {
      state.sort = event.target.value;
      render();
    });

    elements.gridViewButton.addEventListener("click", () => {
      state.view = "grid";
      writeStorage(viewKey, state.view);
      render();
    });

    elements.listViewButton.addEventListener("click", () => {
      state.view = "list";
      writeStorage(viewKey, state.view);
      render();
    });

    elements.activeFilters.addEventListener("click", (event) => {
      const button = event.target.closest("[data-remove-filter]");
      if (!button) return;
      const key = button.dataset.removeFilter;
      if (key === "category") state.category = "all";
      if (key === "tag") state.tag = "";
      if (key === "query") { state.query = ""; elements.searchInput.value = ""; }
      if (key === "favorites") state.favoritesOnly = false;
      buildNavigation();
      buildTagCloud();
      render();
    });

    elements.resourceGrid.addEventListener("click", (event) => {
      const action = event.target.closest("[data-action]");
      if (action) {
        if (action.dataset.action === "favorite") toggleFavorite(action.dataset.id);
        if (action.dataset.action === "details") openDetails(action.dataset.id);
        return;
      }
      const card = event.target.closest("[data-resource-id]");
      if (card) openDetails(card.dataset.resourceId);
    });

    elements.dialogContent.addEventListener("click", (event) => {
      const action = event.target.closest("[data-dialog-action]");
      if (!action) return;
      if (action.dataset.dialogAction === "copy") copyLink(action.dataset.id);
      if (action.dataset.dialogAction === "favorite") {
        toggleFavorite(action.dataset.id);
        closeDialog();
      }
    });

    elements.closeDialogButton.addEventListener("click", closeDialog);
    elements.resourceDialog.addEventListener("click", (event) => {
      if (event.target === elements.resourceDialog) closeDialog();
    });
    elements.resourceDialog.addEventListener("close", () => {
      document.body.style.overflow = "";
    });

    elements.resetFiltersButton.addEventListener("click", resetFilters);
    document.addEventListener("keydown", (event) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
      if (event.key === "/" && !typing) {
        event.preventDefault();
        elements.searchInput.focus();
      }
      if (event.key === "Escape" && elements.resourceDialog.open) closeDialog();
    });
  }

  function init() {
    const savedTheme = readStorage(themeKey, "");
    const preferredTheme = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    setTheme(savedTheme || preferredTheme);
    elements.sortSelect.value = state.sort;
    buildNavigation();
    buildTagCloud();
    bindEvents();
    render();
    trackPanVisit();
  }

  init();
})();
