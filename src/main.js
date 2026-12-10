import "./styles/main.css";
import { API_CONFIG } from "./config/api.js";
import { authService, getStoredSession, initAuthClient } from "./services/authService.js";
import { clubService } from "./services/clubService.js";
import { buildCsvContent, escapeHtml, formatColumnTitle, getSportImage } from "./utils/dom.js";

(() => {
  const GROUP_ORDER = [
    "People",
    "Programs & Plans",
    "Operations & Training",
    "Finance & Competitions",
  ];

  const GROUP_BANDS = {
    People: "nav-band-pink",
    "Programs & Plans": "nav-band-green",
    "Operations & Training": "nav-band-blue",
    "Finance & Competitions": "nav-band-purple",
  };

  const LOGO_LABELS = [
    "Sport Club",
    "Tennis",
    "Basketball",
    "Football",
    "Swimming",
    "Badminton",
  ];

  const state = {
    session: getStoredSession(),
    dashboard: null,
    activeMode: "overview",
    activeTable: null,
    modalMode: "add",
    editingId: null,
    pendingDelete: null,
    showTimetable: false,
    rollCallDraft: [],
    logoIndex: 0,
  };

  const els = {
    globalErrorBanner: document.getElementById("global-error-banner"),
    globalErrorText: document.getElementById("global-error-text"),
    globalErrorReload: document.getElementById("global-error-reload"),

    landingView: document.getElementById("landing-view"),
    loginView: document.getElementById("login-view"),
    dashboardView: document.getElementById("dashboard-view"),
    notfoundView: document.getElementById("notfound-view"),

    mobileNavBtn: document.getElementById("mobile-nav-btn"),
    landingNav: document.getElementById("landing-nav"),
    landingLoginBtn: document.getElementById("landing-login-btn"),
    heroLoginBtn: document.getElementById("hero-login-btn"),
    footerLoginBtn: document.getElementById("footer-login-btn"),

    notfoundPath: document.getElementById("notfound-path"),
    notfoundHomeBtn: document.getElementById("notfound-home-btn"),
    notfoundBackBtn: document.getElementById("notfound-back-btn"),

    loginModeLabel: document.getElementById("login-mode-label"),
    loginForm: document.getElementById("login-form"),
    loginEmail: document.getElementById("login-email"),
    loginPassword: document.getElementById("login-password"),
    togglePasswordBtn: document.getElementById("toggle-password-btn"),
    rememberMe: document.getElementById("remember-me"),
    loginError: document.getElementById("login-error"),
    loginSubmitBtn: document.getElementById("login-submit-btn"),

    dashNav: document.getElementById("dash-nav"),
    dashLogoutBtn: document.getElementById("dash-logout-btn"),
    dashPageTitle: document.getElementById("dash-page-title"),
    dashPageSubtitle: document.getElementById("dash-page-subtitle"),
    dashTablePill: document.getElementById("dash-table-pill"),
    dashModeBadge: document.getElementById("dash-mode-badge"),
    resetSeedBtn: document.getElementById("reset-seed-btn"),
    sidebarAvatar: document.getElementById("sidebar-avatar"),
    sidebarUserName: document.getElementById("sidebar-user-name"),
    sidebarUserRole: document.getElementById("sidebar-user-role"),
    sidebarMemberQuota: document.getElementById("sidebar-member-quota"),
    topbarUserName: document.getElementById("topbar-user-name"),
    topbarUserRole: document.getElementById("topbar-user-role"),

    dashLoadingState: document.getElementById("dash-loading-state"),
    dashErrorState: document.getElementById("dash-error-state"),
    dashErrorMessage: document.getElementById("dash-error-message"),
    dashRetryBtn: document.getElementById("dash-retry-btn"),

    tabOverview: document.getElementById("tab-overview"),
    tabTable: document.getElementById("tab-table"),
    tabSchema: document.getElementById("tab-schema"),

    overviewKpis: document.getElementById("overview-kpis"),
    overviewSportsStrip: document.getElementById("overview-sports-strip"),
    sportChart: document.getElementById("sport-chart"),
    overviewSessionsList: document.getElementById("overview-sessions-list"),
    overviewPaymentsList: document.getElementById("overview-payments-list"),
    overviewTournamentsList: document.getElementById("overview-tournaments-list"),

    tableListHeading: document.getElementById("table-list-heading"),
    tableFilterStrips: document.getElementById("table-filter-strips"),
    tableMiniStats: document.getElementById("table-mini-stats"),
    tableSearch: document.getElementById("table-search"),
    tableFilterSelect: document.getElementById("table-filter-select"),
    tableSummaryBar: document.getElementById("table-summary-bar"),
    timetableToggleBtn: document.getElementById("timetable-toggle-btn"),
    rollcallOpenBtn: document.getElementById("rollcall-open-btn"),
    sessionTimetableWrap: document.getElementById("session-timetable-wrap"),
    dynamicTableWrap: document.getElementById("dynamic-table-wrap"),
    dynamicTableHead: document.getElementById("dynamic-table-head"),
    dynamicTableBody: document.getElementById("dynamic-table-body"),
    exportCsvBtn: document.getElementById("export-csv-btn"),
    addRecordBtn: document.getElementById("add-record-btn"),
    schemaCardsGrid: document.getElementById("schema-cards-grid"),

    publicClubMeta: document.getElementById("public-club-meta"),
    publicLiveError: document.getElementById("public-live-error"),
    publicCoachesGrid: document.getElementById("public-coaches-grid"),
    publicPlansGrid: document.getElementById("public-plans-grid"),
    publicTournamentsGrid: document.getElementById("public-tournaments-grid"),

    modalBackdrop: document.getElementById("modal-backdrop"),
    recordModal: document.getElementById("record-modal"),
    recordModalTitle: document.getElementById("record-modal-title"),
    recordForm: document.getElementById("record-form"),
    recordFormFields: document.getElementById("record-form-fields"),
    recordFormError: document.getElementById("record-form-error"),
    recordSubmitBtn: document.getElementById("record-submit-btn"),

    confirmModal: document.getElementById("confirm-modal"),
    confirmModalMessage: document.getElementById("confirm-modal-message"),
    confirmDeleteBtn: document.getElementById("confirm-delete-btn"),

    receiptModal: document.getElementById("receipt-modal"),
    receiptBody: document.getElementById("receipt-body"),
    printReceiptBtn: document.getElementById("print-receipt-btn"),

    rollcallModal: document.getElementById("rollcall-modal"),
    rollcallSessionSelect: document.getElementById("rollcall-session-select"),
    rollcallDateInput: document.getElementById("rollcall-date-input"),
    rollcallRoster: document.getElementById("rollcall-roster"),
    rollcallError: document.getElementById("rollcall-error"),
    rollcallSaveBtn: document.getElementById("rollcall-save-btn"),

    memberProfileModal: document.getElementById("member-profile-modal"),
    memberProfileTitle: document.getElementById("member-profile-title"),
    memberProfileBody: document.getElementById("member-profile-body"),

    toast: document.getElementById("toast"),
  };

  function showGlobalError(message) {
    els.globalErrorText.textContent = message || "An unexpected error occurred.";
    els.globalErrorBanner.classList.remove("hidden");
  }

  window.addEventListener("error", (event) => {
    showGlobalError(event?.message || "Unexpected runtime error.");
  });

  window.addEventListener("unhandledrejection", (event) => {
    const msg = event?.reason?.message || String(event?.reason || "Unhandled async error.");
    showGlobalError(msg);
  });

  els.globalErrorReload?.addEventListener("click", () => window.location.reload());

  initAuthClient(() => {
    state.session = null;
    state.dashboard = null;
    showLoginError("Your session expired. Please log in again.");
    navigate("/login", { replace: true });
  });

  function showToast(message) {
    els.toast.textContent = message;
    els.toast.classList.remove("hidden");
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => {
      els.toast.classList.add("hidden");
    }, 3000);
  }

  function renderInteractiveLogos(pulse = false) {
    const labelText = LOGO_LABELS[state.logoIndex % LOGO_LABELS.length];
    const imgMarkup = `<img src="/images/club-logo.jpg" alt="Apex Athletics Logo" class="club-logo-img" />`;
    document.querySelectorAll("[data-logo-slot]").forEach((slot) => {
      if (!slot.querySelector("img")) {
        slot.innerHTML = imgMarkup;
      }
    });
    document.querySelectorAll("[data-logo-label]").forEach((label) => {
      label.textContent = labelText;
    });
    if (pulse) {
      document.querySelectorAll(".interactive-logo").forEach((logoEl) => {
        logoEl.classList.remove("is-pulsing");
        void logoEl.offsetWidth;
        logoEl.classList.add("is-pulsing");
      });
    }
  }

  function navigate(pathname, { replace = false } = {}) {
    if (window.location.pathname !== pathname) {
      const method = replace ? "replaceState" : "pushState";
      window.history[method]({}, "", pathname);
    }
    renderRoute(pathname);
  }

  function showView(name) {
    els.landingView.classList.toggle("hidden", name !== "landing");
    els.loginView.classList.toggle("hidden", name !== "login");
    els.dashboardView.classList.toggle("hidden", name !== "dashboard");
    els.notfoundView.classList.toggle("hidden", name !== "notfound");
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  async function renderRoute(pathname) {
    const cleanPath = (pathname === "/index.html" ? "/" : pathname).replace(/\/+$/, "") || "/";

    if (els.loginModeLabel) {
      els.loginModeLabel.textContent = API_CONFIG.enableSeedData
        ? "Mode: Seed Data (Local Demo)"
        : `Backend: ${API_CONFIG.baseUrl}`;
    }

    if (cleanPath === "/") {
      showView("landing");
      observeRevealElements();
      await loadPublicOverview();
      return;
    }

    if (cleanPath === "/login") {
      showView("login");
      return;
    }

    if (cleanPath === "/dashboard") {
      const currentSession = getStoredSession();
      if (!currentSession?.token) {
        state.session = null;
        navigate("/login", { replace: true });
        return;
      }
      state.session = currentSession;
      showView("dashboard");
      await loadDashboard();
      return;
    }

    els.notfoundPath.textContent = pathname || "/";
    showView("notfound");
  }

  let revealObserver = null;
  function observeRevealElements() {
    const targets = document.querySelectorAll(
      "#landing-view .info-card, #landing-view .feature-card, #landing-view .sport-photo-card, #landing-view .coach-card, #landing-view .plan-card, #landing-view .tourney-public-card, #landing-view .step-box, #landing-view .club-rules-box"
    );

    if (!("IntersectionObserver" in window)) {
      targets.forEach((el) => el.classList.add("is-visible"));
      return;
    }

    if (!revealObserver) {
      revealObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-visible");
              revealObserver.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.12, rootMargin: "0px 0px -30px 0px" }
      );
    }

    targets.forEach((el, idx) => {
      if (el.classList.contains("is-visible")) return;
      el.classList.add("reveal-item");
      el.style.transitionDelay = `${(idx % 6) * 55}ms`;
      revealObserver.observe(el);
    });
  }

  async function loadPublicOverview() {
    if (!els.publicCoachesGrid) return;
    els.publicLiveError?.classList.add("hidden");

    const COACH_FOCUS = {
      Tennis: "Serve, volley & hard-court match strategy",
      Swimming: "Competitive stroke & lap endurance coaching",
      Basketball: "Full-court tactical drills & shooting form",
      Football: "Turf conditioning, 5v5 & 11v11 match play",
      Badminton: "Footwork speed, smash mechanics & doubles",
    };

    try {
      const pub = await clubService.getPublicOverview();

      if (els.publicClubMeta && pub.club) {
        els.publicClubMeta.textContent = `${pub.club.name} · ${pub.club.hours} · ${pub.club.address}`;
      }

      const coaches = pub.coaches || [];
      els.publicCoachesGrid.innerHTML = coaches.length
        ? coaches
            .map(
              (c) => `
              <article class="coach-card">
                <img src="${escapeHtml(getSportImage(c.sport_name))}" alt="${escapeHtml(c.sport_name)} Coach ${escapeHtml(c.name)}" loading="lazy" decoding="async" />
                <div>
                  <strong>${escapeHtml(c.name)}</strong>
                  <span>${escapeHtml(c.sport_name)} Specialist &middot; ${escapeHtml(c.experience)} yrs exp</span>
                  <span>${escapeHtml(COACH_FOCUS[c.sport_name] || "Certified athletic training mentor")}</span>
                </div>
              </article>
            `
            )
            .join("")
        : `<div class="empty-state-box">No coach specialists published yet.</div>`;

      const plans = pub.membershipPlans || [];
      els.publicPlansGrid.innerHTML = plans.length
        ? plans
            .map(
              (p) => `
              <article class="plan-card">
                <div>
                  <strong>${escapeHtml(p.plan_name)}</strong>
                  <span>${escapeHtml(p.duration)} days access &middot; ${escapeHtml(p.status)}</span>
                </div>
                <div class="plan-price">₹${Number(p.fees).toLocaleString()}</div>
              </article>
            `
            )
            .join("")
        : `<div class="empty-state-box">No active membership plans available.</div>`;

      const tourneys = pub.tournaments || [];
      els.publicTournamentsGrid.innerHTML = tourneys.length
        ? tourneys
            .map(
              (t) => `
              <article class="tourney-public-card">
                <span class="badge badge-emerald">${escapeHtml(t.sport_name)}</span>
                <h4>${escapeHtml(t.tournament_name)}</h4>
                <p>${escapeHtml(t.venue)} &middot; ${escapeHtml(t.start_date)} to ${escapeHtml(t.end_date)}</p>
                <p><strong>Entry Fee:</strong> ₹${Number(t.entry_fee).toLocaleString()}</p>
              </article>
            `
            )
            .join("")
        : `<div class="empty-state-box">No upcoming tournaments scheduled.</div>`;

      observeRevealElements();
    } catch (err) {
      if (els.publicLiveError) {
        els.publicLiveError.textContent = err.message;
        els.publicLiveError.classList.remove("hidden");
      }
      els.publicCoachesGrid.innerHTML = `<div class="empty-state-box">Coach directory unavailable while backend is offline.</div>`;
      els.publicPlansGrid.innerHTML = `<div class="empty-state-box">Membership plans unavailable while backend is offline.</div>`;
      els.publicTournamentsGrid.innerHTML = `<div class="empty-state-box">Tournament schedule unavailable while backend is offline.</div>`;
    }
  }

  function showLoginError(message) {
    if (!message) {
      els.loginError.textContent = "";
      els.loginError.classList.add("hidden");
      return;
    }
    els.loginError.textContent = message;
    els.loginError.classList.remove("hidden");
  }

  function resolveFkLabel(refTable, id) {
    if (!state.dashboard || id === null || id === undefined) return "";
    const def = state.dashboard.schema[refTable];
    const row = state.dashboard.tables[refTable]?.find((r) => r[def.pk] === Number(id));
    if (!row) return `#${id}`;

    if (refTable === "Training_Session") {
      const sport = resolveFkLabel("Sport", row.sport_id);
      return `${sport} (${row.session_date} ${row.session_time})`;
    }
    if (refTable === "Member_Membership") {
      return `#${row.record_id}`;
    }
    return String(row[def.displayField] || `#${id}`);
  }

  function setDashLoading(loading, errorMsg = "") {
    els.dashLoadingState.classList.toggle("hidden", !loading);
    els.dashErrorState.classList.toggle("hidden", !errorMsg);
    if (errorMsg) {
      els.dashErrorMessage.textContent = errorMsg;
    }

    const showTabs = !loading && !errorMsg;
    if (!showTabs) {
      els.tabOverview.classList.add("hidden");
      els.tabTable.classList.add("hidden");
      els.tabSchema.classList.add("hidden");
    }
  }

  async function loadDashboard() {
    if (!state.session) return;
    const { user } = state.session;
    els.sidebarAvatar.textContent = user.avatar || "QK";
    els.sidebarUserName.textContent = user.name || "Qamruddin Khan";
    els.sidebarUserRole.textContent = user.role || "Administration";
    if (els.topbarUserName) els.topbarUserName.textContent = user.name || "Qamruddin Khan";
    if (els.topbarUserRole) els.topbarUserRole.textContent = user.role || "Administration";

    const isSeed = clubService.isSeedMode();
    els.dashModeBadge?.classList.toggle("hidden", !isSeed);
    els.resetSeedBtn?.classList.toggle("hidden", !isSeed);

    setDashLoading(true, "");

    try {
      state.dashboard = await clubService.getDashboard();
      if (els.sidebarMemberQuota) {
        els.sidebarMemberQuota.textContent = `${state.dashboard.tables.Member?.length || 0} / 100`;
      }
      setDashLoading(false, "");
      renderSidebarNav();
      renderCurrentDashView();
    } catch (err) {
      if (err.code === "UNAUTHORIZED") return;
      setDashLoading(false, err.message || "Unable to load dashboard data from backend.");
    }
  }

  function renderSidebarNav() {
    if (!state.dashboard) return;
    const { schema, tables } = state.dashboard;

    const parts = [
      `<div class="nav-band nav-band-yellow">
        <button class="dash-nav-item is-top-band ${state.activeMode === "overview" ? "active" : ""}" data-nav-mode="overview" type="button">
          <span>DASHBOARD</span>
          <span class="nav-count">Home</span>
        </button>
      </div>`,
    ];

    for (const group of GROUP_ORDER) {
      const bandClass = GROUP_BANDS[group] || "nav-band-blue";
      const items = [];
      for (const [tableName, def] of Object.entries(schema)) {
        if (def.group !== group) continue;
        const count = tables[tableName]?.length ?? 0;
        const isActive = state.activeMode === "table" && state.activeTable === tableName;
        items.push(`
          <button class="dash-nav-item ${isActive ? "active" : ""}" data-nav-table="${escapeHtml(tableName)}" type="button">
            <span>${escapeHtml(def.label)}</span>
            <span class="nav-count">${count}</span>
          </button>
        `);
      }
      parts.push(`
        <div class="nav-band ${bandClass}">
          <div class="nav-band-header">${escapeHtml(group)}</div>
          ${items.join("")}
        </div>
      `);
    }

    parts.push(`
      <div class="nav-band nav-band-peach">
        <button class="dash-nav-item is-top-band ${state.activeMode === "schema" ? "active" : ""}" data-nav-mode="schema" type="button">
          <span>SQL SCHEMA</span>
          <span class="nav-count">${Object.keys(schema).length}</span>
        </button>
      </div>
    `);

    els.dashNav.innerHTML = parts.join("");
  }

  function switchDashView(mode, tableName = null) {
    state.activeMode = mode;
    state.activeTable = tableName;
    state.showTimetable = false;
    els.tableSearch.value = "";
    els.tableFilterSelect.value = "ALL";
    renderSidebarNav();
    renderCurrentDashView();
  }

  function renderCurrentDashView() {
    if (!state.dashboard) return;

    els.tabOverview.classList.toggle("hidden", state.activeMode !== "overview");
    els.tabTable.classList.toggle("hidden", state.activeMode !== "table");
    els.tabSchema.classList.toggle("hidden", state.activeMode !== "schema");

    if (state.activeMode === "overview") {
      els.dashPageTitle.textContent = "ADMINISTRATION OVERVIEW";
      els.dashPageSubtitle.textContent = "Unified control across all club operations";
      els.dashTablePill.classList.add("hidden");
      renderOverview();
      return;
    }

    if (state.activeMode === "schema") {
      els.dashPageTitle.textContent = "RELATIONAL SQL SCHEMA EXPLORER";
      els.dashPageSubtitle.textContent = "Inspect primary keys, foreign keys, and constraints across all 14 tables";
      els.dashTablePill.textContent = "14 TABLES";
      els.dashTablePill.classList.remove("hidden");
      renderSchemaExplorer();
      return;
    }

    const def = state.dashboard.schema[state.activeTable];
    els.dashPageTitle.textContent = def.label.toUpperCase();
    els.dashPageSubtitle.textContent = `Manage ${state.activeTable} records (${def.group})`;
    els.dashTablePill.textContent = `TABLE ${state.activeTable}`;
    els.dashTablePill.classList.remove("hidden");
    if (els.tableListHeading) {
      els.tableListHeading.textContent = `LIST OF ${def.label.toUpperCase()}`;
    }
    els.addRecordBtn.textContent = `+ Add ${state.activeTable.replace(/_/g, " ")}`;

    const isSessionTable = state.activeTable === "Training_Session";
    const isAttendanceOrSession = isSessionTable || state.activeTable === "Attendance";
    els.timetableToggleBtn.classList.toggle("hidden", !isSessionTable);
    els.timetableToggleBtn.textContent = state.showTimetable ? "Table View" : "Weekly Timetable";
    els.rollcallOpenBtn.classList.toggle("hidden", !isAttendanceOrSession);

    setupTableFilter();
    renderActiveTable();
  }

  function renderOverview() {
    const { metrics, sportBreakdown, tables } = state.dashboard;

    const kpis = [
      { label: "Total Club Members", value: metrics.totalMembers || 0, foot: `${metrics.activeSubscriptions || 0} active subscriptions`, table: "Member" },
      { label: "Staff & Coaches", value: metrics.totalStaffAndCoaches || 0, foot: `${metrics.totalCoaches || 0} specialized coaches`, table: "Coach" },
      { label: "Paid Revenue", value: `₹${Number(metrics.paidRevenue || 0).toLocaleString()}`, foot: `${metrics.pendingPayments || 0} pending payment(s)`, table: "Payment" },
      { label: "Training Sessions", value: metrics.totalSessions || 0, foot: `${metrics.presentAttendance || 0}/${metrics.totalAttendance || 0} attendance present`, table: "Training_Session" },
      { label: "Facilities & Gear", value: `${metrics.totalFacilities || 0} Venues`, foot: `${metrics.totalEquipmentUnits || 0} total equipment units`, table: "Equipment" },
      { label: "Active Tournaments", value: metrics.totalTournaments || 0, foot: `${tables.Tournament_Registration?.length || 0} team/player entries`, table: "Tournament" },
    ];

    els.overviewKpis.innerHTML = kpis
      .map(
        (k) => `
        <button class="kpi-card" data-jump-table="${escapeHtml(k.table)}" type="button">
          <span class="kpi-label">${escapeHtml(k.label)}</span>
          <strong class="kpi-value">${escapeHtml(k.value)}</strong>
          <span class="kpi-foot">${escapeHtml(k.foot)}</span>
        </button>
      `
      )
      .join("");

    if (els.overviewSportsStrip) {
      const sports = tables.Sport || [];
      els.overviewSportsStrip.innerHTML = sports.length
        ? sports
            .map(
              (sp) => `
              <button class="dash-sport-card" data-jump-table="Sport" type="button">
                <img src="${escapeHtml(getSportImage(sp.sport_name))}" alt="${escapeHtml(sp.sport_name)}" loading="lazy" />
                <div class="dash-sport-card-body">
                  <strong>${escapeHtml(sp.sport_name)}</strong>
                  <span>₹${Number(sp.fees).toLocaleString()} &middot; ${escapeHtml(sp.duration)} min &middot; ${escapeHtml(sp.category)}</span>
                </div>
              </button>
            `
            )
            .join("")
        : `<div class="empty-state-box">No sports configured yet.</div>`;
    }

    const breakdown = sportBreakdown || [];
    const maxScore = Math.max(...breakdown.map((s) => s.coaches + s.sessions + s.facilities), 1);
    els.sportChart.innerHTML = breakdown.length
      ? breakdown
          .map((s) => {
            const total = s.coaches + s.sessions + s.facilities;
            const pct = Math.max(10, Math.round((total / maxScore) * 100));
            return `
              <div class="sport-bar-row">
                <span class="sport-bar-name">${escapeHtml(s.sport_name)}</span>
                <div class="sport-bar-track">
                  <div class="sport-bar-fill" style="width: ${pct}%"></div>
                </div>
                <span class="sport-bar-meta">${s.coaches} coaches &middot; ${s.facilities} venues &middot; ${s.sessions} sessions</span>
              </div>
            `;
          })
          .join("")
      : `<div class="empty-state-box">No program activity yet.</div>`;

    const sessions = tables.Training_Session || [];
    els.overviewSessionsList.innerHTML = sessions.length
      ? sessions
          .slice(0, 4)
          .map(
            (s) => `
            <div class="stack-item">
              <strong>${escapeHtml(resolveFkLabel("Sport", s.sport_id))} &middot; ${escapeHtml(resolveFkLabel("Coach", s.coach_id))}</strong>
              <span>${escapeHtml(s.session_date)} at ${escapeHtml(s.session_time)} &middot; ${escapeHtml(resolveFkLabel("Facility", s.facility_id))}</span>
            </div>
          `
          )
          .join("")
      : `<div class="empty-state-box">No upcoming sessions.</div>`;

    const payments = tables.Payment || [];
    els.overviewPaymentsList.innerHTML = payments.length
      ? payments
          .slice(0, 4)
          .map(
            (p) => `
            <div class="stack-item">
              <strong>${escapeHtml(resolveFkLabel("Member", p.member_id))} &mdash; ₹${Number(p.amount).toLocaleString()}</strong>
              <span>${escapeHtml(p.receipt_no)} &middot; ${escapeHtml(p.payment_mode)} &middot; ${escapeHtml(p.payment_status)}</span>
            </div>
          `
          )
          .join("")
      : `<div class="empty-state-box">No payments recorded.</div>`;

    const tournaments = tables.Tournament || [];
    els.overviewTournamentsList.innerHTML = tournaments.length
      ? tournaments
          .slice(0, 4)
          .map(
            (t) => `
            <div class="stack-item">
              <strong>${escapeHtml(t.tournament_name)}</strong>
              <span>${escapeHtml(resolveFkLabel("Sport", t.sport_id))} &middot; ${escapeHtml(t.start_date)} &middot; Entry ₹${Number(t.entry_fee).toLocaleString()}</span>
            </div>
          `
          )
          .join("")
      : `<div class="empty-state-box">No tournaments scheduled.</div>`;
  }

  function getFilterField(def) {
    return def.fields.find((f) => ["status", "payment_status", "category", "gender", "equipment_condition"].includes(f.name));
  }

  function setupTableFilter() {
    const def = state.dashboard.schema[state.activeTable];
    const filterField = getFilterField(def);
    if (!filterField || !filterField.options) {
      els.tableFilterSelect.classList.add("hidden");
      return;
    }
    els.tableFilterSelect.classList.remove("hidden");
    els.tableFilterSelect.innerHTML = [
      `<option value="ALL">All ${formatColumnTitle(filterField.name)}</option>`,
      ...filterField.options.map((opt) => `<option value="${escapeHtml(opt)}">${escapeHtml(opt)}</option>`),
    ].join("");
  }

  function statusBadgeClass(val) {
    const lower = String(val || "").toLowerCase();
    if (["active", "paid", "present", "enrolled", "excellent", "good"].includes(lower)) return "badge-success";
    if (["pending", "late", "fair"].includes(lower)) return "badge-warn";
    if (["failed", "absent", "expired", "cancelled", "inactive", "maintenance"].includes(lower)) return "badge-danger";
    return "badge-info";
  }

  function getPillTone(opt) {
    const lower = String(opt).toLowerCase();
    if (["active", "paid", "present", "enrolled", "excellent", "good"].includes(lower)) return "pill-green";
    if (["failed", "absent", "expired", "cancelled", "inactive", "maintenance"].includes(lower)) return "pill-red";
    if (["pending", "late", "fair"].includes(lower)) return "pill-amber";
    return "pill-dark";
  }

  function getFilteredRows() {
    const tableName = state.activeTable;
    const def = state.dashboard.schema[tableName];
    const rows = state.dashboard.tables[tableName] || [];
    const query = els.tableSearch.value.trim().toLowerCase();
    const filterField = getFilterField(def);
    const filterVal = els.tableFilterSelect.value;

    return rows.filter((row) => {
      if (filterField && filterVal !== "ALL" && row[filterField.name] !== filterVal) {
        return false;
      }
      if (!query) return true;
      return Object.entries(row).some(([key, value]) => {
        if (String(value ?? "").toLowerCase().includes(query)) return true;
        const fieldDef = def.fields.find((f) => f.name === key);
        if (fieldDef?.type === "fk") {
          return resolveFkLabel(fieldDef.refTable, value).toLowerCase().includes(query);
        }
        return false;
      });
    });
  }

  function renderFilterStripsAndMiniStats() {
    const tableName = state.activeTable;
    const def = state.dashboard.schema[tableName];
    const rows = state.dashboard.tables[tableName] || [];
    const filterField = getFilterField(def);
    const currentFilter = els.tableFilterSelect.value || "ALL";
    const strips = [];

    if (def.fields.some((f) => f.name === "sport_id")) {
      const sportPills = (state.dashboard.tables.Sport || [])
        .map((sp) => {
          const count = rows.filter((r) => r.sport_id === sp.sport_id).length;
          const selected = els.tableSearch.value.trim().toLowerCase() === sp.sport_name.toLowerCase();
          return `<button class="filter-pill pill-dark ${selected ? "is-selected" : ""}" data-pill-search="${escapeHtml(sp.sport_name)}" type="button">${escapeHtml(sp.sport_name)} (${count})</button>`;
        })
        .join("");
      strips.push(`
        <div class="filter-strip-row">
          <span class="filter-strip-label">DISCIPLINE</span>
          <button class="filter-pill pill-dark ${!els.tableSearch.value ? "is-selected" : ""}" data-pill-search="" type="button">All (${rows.length})</button>
          ${sportPills}
        </div>
      `);
    }

    if (filterField && filterField.options) {
      const optionPills = filterField.options
        .map((opt) => {
          const count = rows.filter((r) => r[filterField.name] === opt).length;
          const isSel = currentFilter === opt;
          return `<button class="filter-pill ${getPillTone(opt)} ${isSel ? "is-selected" : ""}" data-pill-filter="${escapeHtml(opt)}" type="button">${escapeHtml(opt)} (${count})</button>`;
        })
        .join("");

      strips.push(`
        <div class="filter-strip-row">
          <span class="filter-strip-label">${escapeHtml(formatColumnTitle(filterField.name))}</span>
          <button class="filter-pill pill-dark ${currentFilter === "ALL" ? "is-selected" : ""}" data-pill-filter="ALL" type="button">All (${rows.length})</button>
          ${optionPills}
        </div>
      `);
    }

    els.tableFilterStrips.innerHTML = strips.join("");

    let box2Label = "ACTIVE";
    let box2Val = rows.length;
    let box3Label = "FLAGGED";
    let box3Val = 0;

    if (tableName === "Member") {
      const activeIds = new Set(
        (state.dashboard.tables.Member_Membership || []).filter((m) => m.status === "Active").map((m) => m.member_id)
      );
      box2Label = "SUBSCRIBED";
      box2Val = rows.filter((r) => activeIds.has(r.member_id)).length;
      box3Label = "UNSUBSCRIBED";
      box3Val = rows.length - box2Val;
    } else if (filterField && filterField.options) {
      if (filterField.name === "gender" || filterField.name === "category") {
        const primaryOpt = filterField.options[0];
        box2Label = primaryOpt.toUpperCase();
        box2Val = rows.filter((r) => r[filterField.name] === primaryOpt).length;
        box3Label = "OTHER";
        box3Val = rows.length - box2Val;
      } else {
        const goodSet = new Set(["Active", "Paid", "Present", "Enrolled", "Excellent", "Good"]);
        box2Label = filterField.name === "payment_status" ? "PAID" : filterField.options[0]?.toUpperCase() || "PRIMARY";
        box2Val = rows.filter((r) => goodSet.has(r[filterField.name])).length;
        box3Label = "PENDING / OTHER";
        box3Val = rows.length - box2Val;
      }
    } else {
      box2Label = "SHOWING";
      box2Val = getFilteredRows().length;
      box3Label = "COLUMNS";
      box3Val = def.fields.length + 1;
    }

    els.tableMiniStats.innerHTML = `
      <div class="mini-stat-box stat-navy">
        <strong>${rows.length}</strong>
        <span>TOTAL</span>
      </div>
      <div class="mini-stat-box stat-green">
        <strong>${box2Val}</strong>
        <span>${escapeHtml(box2Label)}</span>
      </div>
      <div class="mini-stat-box stat-orange">
        <strong>${box3Val}</strong>
        <span>${escapeHtml(box3Label)}</span>
      </div>
    `;
  }

  function renderActiveTable() {
    const tableName = state.activeTable;
    const def = state.dashboard.schema[tableName];
    const filtered = getFilteredRows();
    const total = (state.dashboard.tables[tableName] || []).length;

    renderFilterStripsAndMiniStats();

    els.tableSummaryBar.innerHTML = `
      <span>Showing <strong>${filtered.length}</strong> of <strong>${total}</strong> record(s)</span>
      <span>&middot;</span>
      <span>Primary Key: <code>${escapeHtml(def.pk)}</code></span>
    `;

    const isTimetableMode = tableName === "Training_Session" && state.showTimetable;
    els.sessionTimetableWrap.classList.toggle("hidden", !isTimetableMode);
    els.dynamicTableWrap.classList.toggle("hidden", isTimetableMode);

    if (isTimetableMode) {
      renderSessionTimetable(filtered);
      return;
    }

    els.dynamicTableHead.innerHTML = `
      <tr>
        <th>${escapeHtml(formatColumnTitle(def.pk))}</th>
        ${def.fields.map((f) => `<th>${escapeHtml(formatColumnTitle(f.name))}</th>`).join("")}
        ${tableName === "Training_Session" ? "<th>Capacity</th>" : ""}
        <th>Actions</th>
      </tr>
    `;

    if (!filtered.length) {
      const colSpan = def.fields.length + (tableName === "Training_Session" ? 3 : 2);
      els.dynamicTableBody.innerHTML = `<tr><td colspan="${colSpan}"><div class="empty-state-box">No records found in ${escapeHtml(tableName)}. Click <strong>+ Add ${escapeHtml(tableName.replace(/_/g, " "))}</strong> to create one.</div></td></tr>`;
      return;
    }

    els.dynamicTableBody.innerHTML = filtered
      .map((row) => {
        const pkVal = row[def.pk];
        const cells = def.fields.map((f) => renderCell(tableName, row, f)).join("");
        const extraCol = tableName === "Training_Session" ? `<td>${renderSessionCapacityBadge(row)}</td>` : "";
        const extraAction =
          tableName === "Payment"
            ? `<button class="btn btn-outline btn-sm" data-receipt-id="${escapeHtml(pkVal)}" type="button">Receipt</button>`
            : tableName === "Member"
            ? `<button class="btn btn-outline btn-sm" data-profile-id="${escapeHtml(pkVal)}" type="button">Profile</button>`
            : tableName === "Training_Session"
            ? `<button class="btn btn-outline btn-sm" data-rollcall-session="${escapeHtml(pkVal)}" type="button">Roll Call</button>`
            : "";

        return `
          <tr>
            <td><span class="pk-pill">#${escapeHtml(pkVal)}</span></td>
            ${cells}
            ${extraCol}
            <td>
              <div class="row-actions">
                ${extraAction}
                <button class="btn btn-outline btn-sm" data-edit-id="${escapeHtml(pkVal)}" type="button">Edit</button>
                <button class="btn btn-danger-outline btn-sm" data-delete-id="${escapeHtml(pkVal)}" type="button">Delete</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");
  }

  function getSessionCapacityStats(sessionRow) {
    const facility = (state.dashboard.tables.Facility || []).find((f) => f.facility_id === sessionRow.facility_id);
    const enrolled = (state.dashboard.tables.Session_Enrollment || []).filter(
      (e) => e.session_id === sessionRow.session_id && e.status === "Enrolled"
    ).length;
    const capacity = facility ? Number(facility.capacity) : 0;
    return { enrolled, capacity };
  }

  function renderSessionCapacityBadge(sessionRow) {
    const { enrolled, capacity } = getSessionCapacityStats(sessionRow);
    const cls = capacity > 0 && enrolled >= capacity ? "badge-danger" : "badge-emerald";
    return `<span class="badge ${cls}">${enrolled} / ${capacity || "?"} spots</span>`;
  }

  function renderSessionTimetable(sessions) {
    if (!sessions.length) {
      els.sessionTimetableWrap.innerHTML = `<div class="empty-state-box">No training sessions match your filter.</div>`;
      return;
    }

    const byDate = new Map();
    const sorted = [...sessions].sort((a, b) =>
      `${a.session_date} ${a.session_time}`.localeCompare(`${b.session_date} ${b.session_time}`)
    );
    for (const s of sorted) {
      if (!byDate.has(s.session_date)) byDate.set(s.session_date, []);
      byDate.get(s.session_date).push(s);
    }

    els.sessionTimetableWrap.innerHTML = [...byDate.entries()]
      .map(([dateStr, items]) => {
        const dayLabel = new Date(`${dateStr}T00:00:00`).toLocaleDateString(undefined, {
          weekday: "short",
          month: "short",
          day: "numeric",
        });
        const cards = items
          .map((s) => {
            const sportName = resolveFkLabel("Sport", s.sport_id);
            const coachName = resolveFkLabel("Coach", s.coach_id);
            const facilityName = resolveFkLabel("Facility", s.facility_id);
            return `
              <div class="timetable-slot">
                <div class="timetable-slot-top">
                  <strong>${escapeHtml(s.session_time)} &middot; ${escapeHtml(sportName)}</strong>
                  ${renderSessionCapacityBadge(s)}
                </div>
                <div class="timetable-slot-meta">Coach: ${escapeHtml(coachName)} &middot; ${s.duration} min</div>
                <div class="timetable-slot-meta">Venue: ${escapeHtml(facilityName)}</div>
                <div class="timetable-slot-actions">
                  <button class="btn btn-outline btn-sm" data-rollcall-session="${escapeHtml(s.session_id)}" type="button">Roll Call</button>
                  <button class="btn btn-outline btn-sm" data-edit-id="${escapeHtml(s.session_id)}" type="button">Edit</button>
                </div>
              </div>
            `;
          })
          .join("");

        return `
          <section class="timetable-day-col">
            <div class="timetable-day-head">${escapeHtml(dayLabel)} (${escapeHtml(dateStr)})</div>
            ${cards}
          </section>
        `;
      })
      .join("");
  }

  function renderCell(tableName, row, field) {
    const val = row[field.name];
    const pkVal = row[state.dashboard.schema[tableName].pk];

    if (field.type === "fk") {
      const label = resolveFkLabel(field.refTable, val);
      return `
        <td>
          <button class="fk-chip" data-jump-table="${escapeHtml(field.refTable)}" title="Open ${escapeHtml(field.refTable)}" type="button">
            <span>#${escapeHtml(val)}</span>
            <span>${escapeHtml(label)}</span>
          </button>
        </td>
      `;
    }

    if (tableName === "Equipment" && field.name === "quantity") {
      return `
        <td>
          <div class="qty-controls">
            <button class="qty-btn" data-qty-id="${escapeHtml(pkVal)}" data-qty-delta="-1" type="button" aria-label="Decrease quantity">-</button>
            <strong>${escapeHtml(val)}</strong>
            <button class="qty-btn" data-qty-id="${escapeHtml(pkVal)}" data-qty-delta="1" type="button" aria-label="Increase quantity">+</button>
          </div>
        </td>
      `;
    }

    if (
      field.name === "payment_status" ||
      (field.name === "status" && ["Member_Membership", "Attendance", "Session_Enrollment"].includes(tableName))
    ) {
      return `
        <td>
          <button class="inline-toggle ${statusBadgeClass(val)}" data-cycle-id="${escapeHtml(pkVal)}" data-cycle-field="${escapeHtml(field.name)}" title="Click to toggle status" type="button">
            ${escapeHtml(val)}
          </button>
        </td>
      `;
    }

    if (field.type === "decimal") {
      return `<td>₹${Number(val || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>`;
    }

    if (field.name === "status" || field.name === "equipment_condition") {
      return `<td><span class="badge ${statusBadgeClass(val)}">${escapeHtml(val)}</span></td>`;
    }

    if (tableName === "Member" && field.name === "name") {
      return `
        <td>
          <button class="member-link-btn" data-profile-id="${escapeHtml(pkVal)}" type="button" title="View Member 360 Profile">
            ${escapeHtml(val)}
          </button>
        </td>
      `;
    }

    if (tableName === "Sport" && field.name === "sport_name") {
      return `
        <td>
          <div class="sport-inline-cell">
            <img class="sport-inline-thumb" src="${escapeHtml(getSportImage(val))}" alt="${escapeHtml(val)}" />
            <strong>${escapeHtml(val)}</strong>
          </div>
        </td>
      `;
    }

    if (val === null || val === undefined || val === "") {
      return `<td><span class="muted-note">&mdash;</span></td>`;
    }

    return `<td>${escapeHtml(val)}</td>`;
  }

  function renderSchemaExplorer() {
    const { schema, tables } = state.dashboard;
    els.schemaCardsGrid.innerHTML = Object.entries(schema)
      .map(([tableName, def]) => {
        const count = tables[tableName]?.length ?? 0;
        const cols = [
          `<li><span>${escapeHtml(def.pk)}</span><span class="schema-key">PK INT</span></li>`,
          ...def.fields.map((f) => {
            const tag = f.type === "fk" ? `FK &rarr; ${escapeHtml(f.refTable)}` : escapeHtml(f.type.toUpperCase());
            return `<li><span>${escapeHtml(f.name)}</span><span class="schema-key">${tag}</span></li>`;
          }),
        ].join("");

        return `
          <article class="schema-card">
            <div class="schema-card-head">
              <h3>${escapeHtml(tableName)}</h3>
              <span class="badge badge-emerald">${count} rows</span>
            </div>
            <ul class="schema-cols">${cols}</ul>
            <button class="btn btn-outline btn-sm" data-jump-table="${escapeHtml(tableName)}" type="button">
              Open ${escapeHtml(def.label)} &rarr;
            </button>
          </article>
        `;
      })
      .join("");
  }

  function showModalPanel(panelEl) {
    els.modalBackdrop.classList.remove("hidden");
    [els.recordModal, els.confirmModal, els.receiptModal, els.rollcallModal, els.memberProfileModal].forEach((m) => {
      m.classList.toggle("hidden", m !== panelEl);
    });
  }

  function closeModal() {
    els.modalBackdrop.classList.add("hidden");
    els.recordFormError.classList.add("hidden");
    els.rollcallError.classList.add("hidden");
    state.pendingDelete = null;
  }

  function syncMembershipAutoFields() {
    if (state.activeTable !== "Member_Membership") return;
    const planSelect = document.getElementById("field-membership_id");
    const joinInput = document.getElementById("field-joining_date");
    const expiryInput = document.getElementById("field-expiry_date");
    const amountInput = document.getElementById("field-amount");
    if (!planSelect || !joinInput || !expiryInput || !amountInput) return;

    const plan = (state.dashboard.tables.Membership || []).find((p) => p.membership_id === Number(planSelect.value));
    if (!plan) return;

    amountInput.value = Number(plan.fees).toFixed(2);
    if (joinInput.value) {
      const d = new Date(`${joinInput.value}T00:00:00`);
      d.setDate(d.getDate() + Number(plan.duration));
      expiryInput.value = d.toISOString().slice(0, 10);
    }
  }

  function openConfirmDeleteModal(tableName, id) {
    const def = state.dashboard.schema[tableName];
    const row = (state.dashboard.tables[tableName] || []).find((r) => r[def.pk] === id);
    const label = row ? row[def.displayField] || `#${id}` : `#${id}`;
    state.pendingDelete = { tableName, id };
    els.confirmModalMessage.textContent = `Are you sure you want to delete ${tableName} #${id} (${label})? Records referenced by child tables cannot be deleted.`;
    showModalPanel(els.confirmModal);
  }

  function openReceiptModal(paymentId) {
    const payment = (state.dashboard.tables.Payment || []).find((p) => p.payment_id === paymentId);
    if (!payment) return;
    const member = (state.dashboard.tables.Member || []).find((m) => m.member_id === payment.member_id);

    els.receiptBody.innerHTML = `
      <div class="receipt-head">
        <div style="display:flex;align-items:center;gap:0.75rem;">
          <img src="/images/club-logo.jpg" alt="Apex Athletics Logo" style="width:46px;height:46px;object-fit:contain;border-radius:8px;border:1px solid #dce3ed;background:#fff;padding:2px;" />
          <div>
            <h4>Apex Athletics</h4>
            <p>Sport Club Management &middot; Plot 42, Sports Complex Avenue</p>
            <p>Administration: Qamruddin Khan &middot; +91 98110 01100</p>
          </div>
        </div>
        <div>
          <span class="badge ${statusBadgeClass(payment.payment_status)}">${escapeHtml(payment.payment_status)}</span>
        </div>
      </div>
      <div class="receipt-grid">
        <div><span>Receipt Number</span><strong>${escapeHtml(payment.receipt_no)}</strong></div>
        <div><span>Payment Date</span><strong>${escapeHtml(payment.payment_date)}</strong></div>
        <div><span>Member Name</span><strong>${escapeHtml(member?.name || `#${payment.member_id}`)}</strong></div>
        <div><span>Member Contact</span><strong>${escapeHtml(member?.phone || "—")} &middot; ${escapeHtml(member?.email || "—")}</strong></div>
        <div><span>Payment Mode</span><strong>${escapeHtml(payment.payment_mode)}</strong></div>
        <div><span>Payment ID</span><strong>PAY-${escapeHtml(payment.payment_id)}</strong></div>
      </div>
      <div class="receipt-total">
        <span>Total Amount</span>
        <strong>₹${Number(payment.amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
      </div>
    `;
    showModalPanel(els.receiptModal);
  }

  function openMemberProfileModal(memberId) {
    const t = state.dashboard.tables;
    const member = (t.Member || []).find((m) => m.member_id === memberId);
    if (!member) return;

    const subs = (t.Member_Membership || []).filter((s) => s.member_id === memberId);
    const payments = (t.Payment || []).filter((p) => p.member_id === memberId);
    const enrollments = (t.Session_Enrollment || []).filter((e) => e.member_id === memberId);
    const attendance = (t.Attendance || []).filter((a) => a.member_id === memberId);
    const tourneys = (t.Tournament_Registration || []).filter((r) => r.member_id === memberId);

    const totalPaid = payments
      .filter((p) => p.payment_status === "Paid")
      .reduce((sum, p) => sum + Number(p.amount || 0), 0);
    const presentCount = attendance.filter((a) => a.status === "Present").length;

    els.memberProfileTitle.textContent = `Member #${member.member_id} — ${member.name}`;
    els.memberProfileBody.innerHTML = `
      <div class="member-360-header">
        <div>
          <strong>${escapeHtml(member.name)}</strong>
          <div class="muted-note">${escapeHtml(member.age)} yrs &middot; ${escapeHtml(member.gender)} &middot; ${escapeHtml(member.address)}</div>
        </div>
        <div>
          <div><strong>Phone:</strong> ${escapeHtml(member.phone)}</div>
          <div><strong>Email:</strong> ${escapeHtml(member.email || "—")}</div>
        </div>
      </div>

      <div class="member-360-stats">
        <div class="member-360-stat"><span>Active Plans</span><strong>${subs.filter((s) => s.status === "Active").length}</strong></div>
        <div class="member-360-stat"><span>Total Paid</span><strong>₹${totalPaid.toLocaleString()}</strong></div>
        <div class="member-360-stat"><span>Sessions Enrolled</span><strong>${enrollments.length}</strong></div>
        <div class="member-360-stat"><span>Attendance Present</span><strong>${presentCount}/${attendance.length}</strong></div>
      </div>

      <div class="member-360-grid">
        <div class="member-360-section">
          <h4>Memberships (${subs.length})</h4>
          <div class="stack-list">
            ${
              subs.length
                ? subs
                    .map(
                      (s) => `<div class="stack-item"><strong>${escapeHtml(resolveFkLabel("Membership", s.membership_id))}</strong><span>${escapeHtml(s.joining_date)} to ${escapeHtml(s.expiry_date)} &middot; ${escapeHtml(s.status)}</span></div>`
                    )
                    .join("")
                : `<p class="muted-note">No subscriptions recorded.</p>`
            }
          </div>
        </div>

        <div class="member-360-section">
          <h4>Payments (${payments.length})</h4>
          <div class="stack-list">
            ${
              payments.length
                ? payments
                    .map(
                      (p) => `<div class="stack-item"><strong>${escapeHtml(p.receipt_no)} &mdash; ₹${Number(p.amount).toLocaleString()}</strong><span>${escapeHtml(p.payment_date)} &middot; ${escapeHtml(p.payment_mode)} &middot; ${escapeHtml(p.payment_status)}</span></div>`
                    )
                    .join("")
                : `<p class="muted-note">No payments logged.</p>`
            }
          </div>
        </div>

        <div class="member-360-section">
          <h4>Training Sessions (${enrollments.length})</h4>
          <div class="stack-list">
            ${
              enrollments.length
                ? enrollments
                    .map(
                      (e) => `<div class="stack-item"><strong>${escapeHtml(resolveFkLabel("Training_Session", e.session_id))}</strong><span>${escapeHtml(e.status)} &middot; Fee ${escapeHtml(e.payment_status)}</span></div>`
                    )
                    .join("")
                : `<p class="muted-note">No session enrollments.</p>`
            }
          </div>
        </div>

        <div class="member-360-section">
          <h4>Tournaments (${tourneys.length})</h4>
          <div class="stack-list">
            ${
              tourneys.length
                ? tourneys
                    .map(
                      (tr) => `<div class="stack-item"><strong>${escapeHtml(resolveFkLabel("Tournament", tr.tournament_id))}</strong><span>Team: ${escapeHtml(tr.team_name || "Solo")} &middot; Result: ${escapeHtml(tr.result || "Scheduled")}</span></div>`
                    )
                    .join("")
                : `<p class="muted-note">No tournament registrations.</p>`
            }
          </div>
        </div>
      </div>
    `;
    showModalPanel(els.memberProfileModal);
  }

  function openRollCallModal(preselectedSessionId = null) {
    const sessions = state.dashboard.tables.Training_Session || [];
    if (!sessions.length) {
      showToast("Create a Training_Session first before taking roll call.");
      return;
    }

    els.rollcallSessionSelect.innerHTML = sessions
      .map((s) => {
        const label = `#${s.session_id} · ${resolveFkLabel("Sport", s.sport_id)} — ${s.session_date} ${s.session_time} (${resolveFkLabel("Coach", s.coach_id)})`;
        const selected = preselectedSessionId && Number(preselectedSessionId) === s.session_id ? "selected" : "";
        return `<option value="${escapeHtml(s.session_id)}" ${selected}>${escapeHtml(label)}</option>`;
      })
      .join("");

    const activeSession =
      sessions.find((s) => s.session_id === Number(els.rollcallSessionSelect.value)) || sessions[0];
    els.rollcallDateInput.value = activeSession.session_date || new Date().toISOString().slice(0, 10);
    els.rollcallError.classList.add("hidden");
    renderRollCallRoster();
    showModalPanel(els.rollcallModal);
  }

  function renderRollCallRoster() {
    const sessionId = Number(els.rollcallSessionSelect.value);
    const attDate = els.rollcallDateInput.value;
    const t = state.dashboard.tables;

    const enrolledIds = (t.Session_Enrollment || [])
      .filter((e) => e.session_id === sessionId && e.status === "Enrolled")
      .map((e) => e.member_id);

    const rosterMembers = enrolledIds.length
      ? (t.Member || []).filter((m) => enrolledIds.includes(m.member_id))
      : t.Member || [];

    state.rollCallDraft = rosterMembers.map((m) => {
      const existing = (t.Attendance || []).find(
        (a) => a.session_id === sessionId && a.member_id === m.member_id && a.attendance_date === attDate
      );
      return {
        member_id: m.member_id,
        name: m.name,
        phone: m.phone,
        status: existing?.status || "Present",
        check_in_time: existing?.check_in_time || new Date().toTimeString().slice(0, 5),
        remarks: existing?.remarks || "",
      };
    });

    const note = enrolledIds.length
      ? `<p class="muted-note">Showing ${rosterMembers.length} enrolled member(s) for Session #${sessionId}.</p>`
      : `<p class="muted-note">No members enrolled in Session #${sessionId} yet — showing full Member roster.</p>`;

    els.rollcallRoster.innerHTML = rosterMembers.length
      ? note +
        state.rollCallDraft
          .map(
            (entry, idx) => `
            <div class="rollcall-row" data-roll-idx="${idx}">
              <div class="rollcall-member">
                <strong>${escapeHtml(entry.name)}</strong>
                <span>Member #${escapeHtml(entry.member_id)} &middot; ${escapeHtml(entry.phone)}</span>
              </div>
              <div class="rollcall-pills">
                ${["Present", "Late", "Absent"]
                  .map((st) => {
                    const activeCls =
                      entry.status === st
                        ? st === "Present"
                          ? "is-present"
                          : st === "Late"
                          ? "is-late"
                          : "is-absent"
                        : "";
                    return `<button class="rollcall-pill ${activeCls}" data-roll-status="${st}" type="button">${st}</button>`;
                  })
                  .join("")}
              </div>
              <input class="rollcall-remark" data-roll-remark type="text" maxlength="100" placeholder="Remarks..." value="${escapeHtml(entry.remarks)}" />
            </div>
          `
          )
          .join("")
      : `<div class="empty-state-box">No members found in database to mark attendance.</div>`;
  }

  function openRecordModal(tableName, mode = "add", existingRow = null) {
    state.activeTable = tableName;
    state.modalMode = mode;
    const def = state.dashboard.schema[tableName];
    state.editingId = existingRow ? existingRow[def.pk] : null;

    els.recordModalTitle.textContent =
      mode === "edit" ? `Edit ${tableName} #${state.editingId}` : `Add ${tableName.replace(/_/g, " ")}`;
    els.recordSubmitBtn.textContent = mode === "edit" ? "Update Record" : "Create Record";
    els.recordFormError.classList.add("hidden");
    els.recordFormError.textContent = "";

    const today = new Date().toISOString().slice(0, 10);

    els.recordFormFields.innerHTML = def.fields
      .map((field) => {
        const currentVal = existingRow ? existingRow[field.name] ?? "" : field.default ?? "";
        const reqAttr = field.required ? "required" : "";
        const fullSpan = field.name === "address" || field.name === "description" || field.name === "remarks" ? "full-span" : "";

        if (field.type === "fk") {
          const refDef = state.dashboard.schema[field.refTable];
          const refRows = state.dashboard.tables[field.refTable] || [];
          const options = refRows
            .map((r) => {
              const id = r[refDef.pk];
              const label = resolveFkLabel(field.refTable, id);
              const selected = Number(currentVal) === id ? "selected" : "";
              return `<option value="${escapeHtml(id)}" ${selected}>#${escapeHtml(id)} &mdash; ${escapeHtml(label)}</option>`;
            })
            .join("");

          return `
            <div class="form-group ${fullSpan}">
              <label for="field-${escapeHtml(field.name)}">${escapeHtml(formatColumnTitle(field.name))} (${escapeHtml(field.refTable)})</label>
              <select id="field-${escapeHtml(field.name)}" name="${escapeHtml(field.name)}" ${reqAttr}>
                <option value="">Select ${escapeHtml(field.refTable)}...</option>
                ${options}
              </select>
            </div>
          `;
        }

        if (field.type === "select") {
          const options = field.options
            .map((opt) => `<option value="${escapeHtml(opt)}" ${String(currentVal) === opt ? "selected" : ""}>${escapeHtml(opt)}</option>`)
            .join("");
          return `
            <div class="form-group ${fullSpan}">
              <label for="field-${escapeHtml(field.name)}">${escapeHtml(formatColumnTitle(field.name))}</label>
              <select id="field-${escapeHtml(field.name)}" name="${escapeHtml(field.name)}" ${reqAttr}>
                ${options}
              </select>
            </div>
          `;
        }

        const inputType =
          field.type === "int" || field.type === "decimal"
            ? "number"
            : field.type === "date"
            ? "date"
            : field.type === "time"
            ? "time"
            : field.type === "email"
            ? "email"
            : "text";

        const stepAttr = field.type === "decimal" ? 'step="0.01"' : field.type === "int" ? 'step="1"' : "";
        const minAttr = field.min !== undefined ? `min="${field.min}"` : "";
        const maxAttr = field.max ? `maxlength="${field.max}"` : "";
        const defaultDateVal = mode === "add" && field.type === "date" && !currentVal && field.required ? today : currentVal;

        return `
          <div class="form-group ${fullSpan}">
            <label for="field-${escapeHtml(field.name)}">${escapeHtml(formatColumnTitle(field.name))}${field.required ? " *" : ""}</label>
            <input
              id="field-${escapeHtml(field.name)}"
              name="${escapeHtml(field.name)}"
              type="${inputType}"
              value="${escapeHtml(defaultDateVal)}"
              ${stepAttr}
              ${minAttr}
              ${maxAttr}
              ${reqAttr}
            />
          </div>
        `;
      })
      .join("");

    showModalPanel(els.recordModal);

    if (tableName === "Member_Membership") {
      const planSelect = document.getElementById("field-membership_id");
      const joinInput = document.getElementById("field-joining_date");
      if (mode === "add") syncMembershipAutoFields();
      planSelect?.addEventListener("change", syncMembershipAutoFields);
      joinInput?.addEventListener("change", syncMembershipAutoFields);
    }
  }

  function exportActiveTableCsv() {
    if (!state.activeTable || !state.dashboard) return;
    const def = state.dashboard.schema[state.activeTable];
    const rows = getFilteredRows();
    const cols = [def.pk, ...def.fields.map((f) => f.name)];
    const csvContent = buildCsvContent(cols, rows);

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${state.activeTable.toLowerCase()}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(`Exported ${rows.length} ${state.activeTable} rows to CSV`);
  }

  // ==================== EVENT WIRING ====================
  els.mobileNavBtn?.addEventListener("click", () => {
    const open = els.landingNav.classList.toggle("is-open");
    els.mobileNavBtn.setAttribute("aria-expanded", String(open));
  });

  els.landingNav?.addEventListener("click", (e) => {
    if (e.target.closest("a")) {
      els.landingNav.classList.remove("is-open");
      els.mobileNavBtn?.setAttribute("aria-expanded", "false");
    }
  });

  document.querySelectorAll(".interactive-logo").forEach((logoBtn) => {
    logoBtn.addEventListener("click", () => {
      state.logoIndex = (state.logoIndex + 1) % LOGO_LABELS.length;
      renderInteractiveLogos(true);
      if (!els.dashboardView.classList.contains("hidden") && state.dashboard) {
        switchDashView("overview", null);
      }
    });
  });

  [els.landingLoginBtn, els.heroLoginBtn, els.footerLoginBtn].forEach((btn) => {
    btn?.addEventListener("click", () => {
      showLoginError("");
      navigate("/login");
    });
  });

  els.notfoundHomeBtn?.addEventListener("click", () => navigate("/"));
  els.notfoundBackBtn?.addEventListener("click", () => {
    if (window.history.length > 1) {
      window.history.back();
    } else {
      navigate("/");
    }
  });

  els.togglePasswordBtn?.addEventListener("click", () => {
    const isPassword = els.loginPassword.type === "password";
    els.loginPassword.type = isPassword ? "text" : "password";
    els.togglePasswordBtn.textContent = isPassword ? "Hide" : "Show";
  });

  els.loginForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    showLoginError("");

    const email = els.loginEmail.value.trim();
    const password = els.loginPassword.value;

    els.loginSubmitBtn.disabled = true;
    els.loginSubmitBtn.textContent = "Signing in...";

    try {
      const session = await authService.login(email, password, els.rememberMe.checked);
      state.session = session;
      showToast(`Welcome, ${session.user.name} (${session.user.role})`);
      state.activeMode = "overview";
      state.activeTable = null;
      navigate("/dashboard");
    } catch (err) {
      showLoginError(err.message);
    } finally {
      els.loginSubmitBtn.disabled = false;
      els.loginSubmitBtn.textContent = "Sign In to Dashboard";
    }
  });

  els.dashLogoutBtn?.addEventListener("click", async () => {
    await authService.logout();
    state.session = null;
    state.dashboard = null;
    showToast("Signed out successfully");
    navigate("/");
  });

  els.dashRetryBtn?.addEventListener("click", () => loadDashboard());

  els.resetSeedBtn?.addEventListener("click", () => {
    const refreshed = clubService.resetSeed();
    if (refreshed) {
      state.dashboard = refreshed;
      renderSidebarNav();
      renderCurrentDashView();
      showToast("Restored default seed dataset");
    }
  });

  els.dashNav?.addEventListener("click", (e) => {
    const modeBtn = e.target.closest("[data-nav-mode]");
    if (modeBtn) {
      switchDashView(modeBtn.dataset.navMode, null);
      return;
    }
    const tableBtn = e.target.closest("[data-nav-table]");
    if (tableBtn) {
      switchDashView("table", tableBtn.dataset.navTable);
    }
  });

  els.dashboardView?.addEventListener("click", async (e) => {
    const pillFilterBtn = e.target.closest("[data-pill-filter]");
    if (pillFilterBtn) {
      els.tableFilterSelect.value = pillFilterBtn.dataset.pillFilter;
      renderActiveTable();
      return;
    }

    const pillSearchBtn = e.target.closest("[data-pill-search]");
    if (pillSearchBtn) {
      els.tableSearch.value = pillSearchBtn.dataset.pillSearch;
      renderActiveTable();
      return;
    }

    const jumpBtn = e.target.closest("[data-jump-table]");
    if (jumpBtn) {
      switchDashView("table", jumpBtn.dataset.jumpTable);
      return;
    }

    const quickAddBtn = e.target.closest("[data-quick-add]");
    if (quickAddBtn) {
      openRecordModal(quickAddBtn.dataset.quickAdd, "add");
      return;
    }

    const editBtn = e.target.closest("[data-edit-id]");
    if (editBtn) {
      const def = state.dashboard.schema[state.activeTable];
      const id = Number(editBtn.dataset.editId);
      const row = (state.dashboard.tables[state.activeTable] || []).find((r) => r[def.pk] === id);
      if (row) openRecordModal(state.activeTable, "edit", row);
      return;
    }

    const delBtn = e.target.closest("[data-delete-id]");
    if (delBtn) {
      openConfirmDeleteModal(state.activeTable, Number(delBtn.dataset.deleteId));
      return;
    }

    const receiptBtn = e.target.closest("[data-receipt-id]");
    if (receiptBtn) {
      openReceiptModal(Number(receiptBtn.dataset.receiptId));
      return;
    }

    const profileBtn = e.target.closest("[data-profile-id]");
    if (profileBtn) {
      openMemberProfileModal(Number(profileBtn.dataset.profileId));
      return;
    }

    const rollCallBtn = e.target.closest("[data-rollcall-session]");
    if (rollCallBtn) {
      openRollCallModal(Number(rollCallBtn.dataset.rollcallSession));
      return;
    }

    const qtyBtn = e.target.closest("[data-qty-id]");
    if (qtyBtn) {
      const id = Number(qtyBtn.dataset.qtyId);
      const delta = Number(qtyBtn.dataset.qtyDelta);
      const current = (state.dashboard.tables.Equipment || []).find((r) => r.equipment_id === id);
      if (!current) return;
      const nextQty = Math.max(0, Number(current.quantity) + delta);
      try {
        const res = await clubService.updateRecord("Equipment", id, { quantity: nextQty });
        state.dashboard = res.dashboard;
        renderCurrentDashView();
      } catch (err) {
        showToast(err.message);
      }
      return;
    }

    const cycleBtn = e.target.closest("[data-cycle-id]");
    if (cycleBtn) {
      const id = Number(cycleBtn.dataset.cycleId);
      const fieldName = cycleBtn.dataset.cycleField;
      const def = state.dashboard.schema[state.activeTable];
      const fieldDef = def.fields.find((f) => f.name === fieldName);
      const row = (state.dashboard.tables[state.activeTable] || []).find((r) => r[def.pk] === id);
      if (!row || !fieldDef?.options?.length) return;
      const idx = fieldDef.options.indexOf(row[fieldName]);
      const nextVal = fieldDef.options[(idx + 1) % fieldDef.options.length];
      try {
        const res = await clubService.updateRecord(state.activeTable, id, { [fieldName]: nextVal });
        state.dashboard = res.dashboard;
        renderCurrentDashView();
        showToast(res.syncedNote ? `Updated ${fieldName} to "${nextVal}" · ${res.syncedNote}` : `Updated ${fieldName} to "${nextVal}"`);
      } catch (err) {
        showToast(err.message);
      }
    }
  });

  els.tableSearch?.addEventListener("input", renderActiveTable);
  els.tableFilterSelect?.addEventListener("change", renderActiveTable);
  els.timetableToggleBtn?.addEventListener("click", () => {
    state.showTimetable = !state.showTimetable;
    els.timetableToggleBtn.textContent = state.showTimetable ? "Table View" : "Weekly Timetable";
    renderActiveTable();
  });
  els.rollcallOpenBtn?.addEventListener("click", () => openRollCallModal());
  els.exportCsvBtn?.addEventListener("click", exportActiveTableCsv);
  els.addRecordBtn?.addEventListener("click", () => {
    if (state.activeTable) openRecordModal(state.activeTable, "add");
  });

  document.querySelectorAll("[data-close-modal]").forEach((btn) => {
    btn.addEventListener("click", closeModal);
  });
  els.modalBackdrop?.addEventListener("click", (e) => {
    if (e.target === els.modalBackdrop) closeModal();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (!els.modalBackdrop.classList.contains("hidden")) closeModal();
      if (els.landingNav?.classList.contains("is-open")) {
        els.landingNav.classList.remove("is-open");
        els.mobileNavBtn?.setAttribute("aria-expanded", "false");
      }
    }
  });

  els.confirmDeleteBtn?.addEventListener("click", async () => {
    if (!state.pendingDelete) return;
    const { tableName, id } = state.pendingDelete;
    try {
      const res = await clubService.deleteRecord(tableName, id);
      state.dashboard = res.dashboard;
      closeModal();
      renderSidebarNav();
      renderCurrentDashView();
      showToast(`Deleted ${tableName} #${id}`);
    } catch (err) {
      closeModal();
      showToast(err.message);
    }
  });

  els.printReceiptBtn?.addEventListener("click", () => window.print());

  els.rollcallSessionSelect?.addEventListener("change", () => {
    const session = (state.dashboard.tables.Training_Session || []).find(
      (s) => s.session_id === Number(els.rollcallSessionSelect.value)
    );
    if (session?.session_date) els.rollcallDateInput.value = session.session_date;
    renderRollCallRoster();
  });
  els.rollcallDateInput?.addEventListener("change", renderRollCallRoster);

  els.rollcallRoster?.addEventListener("click", (e) => {
    const pill = e.target.closest("[data-roll-status]");
    if (!pill) return;
    const rowEl = pill.closest("[data-roll-idx]");
    const idx = Number(rowEl.dataset.rollIdx);
    state.rollCallDraft[idx].status = pill.dataset.rollStatus;
    rowEl.querySelectorAll(".rollcall-pill").forEach((btn) => {
      const st = btn.dataset.rollStatus;
      btn.classList.remove("is-present", "is-late", "is-absent");
      if (st === state.rollCallDraft[idx].status) {
        btn.classList.add(st === "Present" ? "is-present" : st === "Late" ? "is-late" : "is-absent");
      }
    });
  });

  els.rollcallRoster?.addEventListener("input", (e) => {
    const inp = e.target.closest("[data-roll-remark]");
    if (!inp) return;
    const idx = Number(inp.closest("[data-roll-idx]").dataset.rollIdx);
    state.rollCallDraft[idx].remarks = inp.value;
  });

  els.rollcallSaveBtn?.addEventListener("click", async () => {
    els.rollcallError.classList.add("hidden");
    try {
      const res = await clubService.saveRollCall({
        session_id: Number(els.rollcallSessionSelect.value),
        attendance_date: els.rollcallDateInput.value,
        entries: state.rollCallDraft.map((d) => ({
          member_id: d.member_id,
          status: d.status,
          check_in_time: d.check_in_time,
          remarks: d.remarks,
        })),
      });
      state.dashboard = res.dashboard;
      closeModal();
      renderSidebarNav();
      renderCurrentDashView();
      showToast(`Saved roll call for ${res.savedCount} member(s)`);
    } catch (err) {
      els.rollcallError.textContent = err.message;
      els.rollcallError.classList.remove("hidden");
    }
  });

  els.recordForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    els.recordFormError.classList.add("hidden");

    const def = state.dashboard.schema[state.activeTable];
    const payload = {};
    for (const field of def.fields) {
      const input = document.getElementById(`field-${field.name}`);
      if (input) payload[field.name] = input.value;
    }

    try {
      const isEdit = state.modalMode === "edit";
      const res = isEdit
        ? await clubService.updateRecord(state.activeTable, state.editingId, payload)
        : await clubService.createRecord(state.activeTable, payload);
      state.dashboard = res.dashboard;
      closeModal();
      renderSidebarNav();
      renderCurrentDashView();
      showToast(
        res.syncedNote
          ? `${isEdit ? "Updated" : "Created"} ${state.activeTable} · ${res.syncedNote}`
          : isEdit
          ? `Updated ${state.activeTable} #${state.editingId}`
          : `Created new ${state.activeTable} record`
      );
    } catch (err) {
      els.recordFormError.textContent = err.message;
      els.recordFormError.classList.remove("hidden");
    }
  });

  window.addEventListener("popstate", () => {
    renderRoute(window.location.pathname);
  });

  renderInteractiveLogos(false);
  renderRoute(window.location.pathname);
})();
