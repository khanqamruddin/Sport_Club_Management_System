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
    memberDashboard: null,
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

    scrollProgressBar: document.getElementById("scroll-progress-bar"),
    heroSection: document.querySelector("#landing-view .hero"),
    heroCanvas: document.getElementById("hero-kinetic-canvas"),
    heroSpotlight: document.getElementById("hero-spotlight"),
    heroTiltCard: document.getElementById("hero-tilt-card"),
    venueTrack: document.getElementById("venue-carousel-track"),
    venueDots: document.getElementById("venue-dots"),
    venueCounter: document.getElementById("venue-counter"),
    venueActiveLabel: document.getElementById("venue-active-label"),
    venuePrevBtn: document.getElementById("venue-prev-btn"),
    venueNextBtn: document.getElementById("venue-next-btn"),
    venueProgressBar: document.getElementById("venue-progress-bar"),
    venuePausedBadge: document.getElementById("venue-paused-badge"),

    mobileNavBtn: document.getElementById("mobile-nav-btn"),
    landingNav: document.getElementById("landing-nav"),
    landingLoginBtn: document.getElementById("landing-login-btn"),
    heroLoginBtn: document.getElementById("hero-login-btn"),
    openTrialBtn: document.getElementById("open-trial-btn"),
    membershipTrialBtn: document.getElementById("membership-trial-btn"),
    footerTrialBtn: document.getElementById("footer-trial-btn"),
    footerLoginBtn: document.getElementById("footer-login-btn"),
    hudLoginBtn: document.getElementById("hud-login-btn"),
    tourneyLoginBtn: document.getElementById("tourney-login-btn"),
    clubLiveHoursBadge: document.getElementById("club-live-hours-badge"),
    footerOpenStatus: document.getElementById("footer-open-status"),
    philosophyRows: document.getElementById("philosophy-rows"),
    philosophyPreviewImg: document.getElementById("philosophy-preview-img"),
    philosophyPreviewCaption: document.getElementById("philosophy-preview-caption"),
    publicSportsEditorial: document.getElementById("public-sports-editorial"),
    sportsRunway: document.getElementById("sports-scroll-runway"),
    sportsStickyStage: document.getElementById("sports-sticky-stage"),
    hudClockTime: document.getElementById("hud-clock-time"),
    hudActiveSport: document.getElementById("hud-active-sport"),
    hudActiveCount: document.getElementById("hud-active-count"),
    hudActiveMeta: document.getElementById("hud-active-meta"),
    hudProgressFill: document.getElementById("hud-progress-fill"),
    publicStatsGrid: document.getElementById("public-stats-grid"),

    notfoundPath: document.getElementById("notfound-path"),
    notfoundHomeBtn: document.getElementById("notfound-home-btn"),
    notfoundBackBtn: document.getElementById("notfound-back-btn"),

    loginModeLabel: document.getElementById("login-mode-label"),
    loginCardTitle: document.getElementById("login-card-title"),
    loginCard: document.querySelector(".login-card"),
    loginForm: document.getElementById("login-form"),
    loginEmail: document.getElementById("login-email"),
    loginPassword: document.getElementById("login-password"),
    togglePasswordBtn: document.getElementById("toggle-password-btn"),
    capsLockHint: document.getElementById("caps-lock-hint"),
    rememberMe: document.getElementById("remember-me"),
    loginError: document.getElementById("login-error"),
    loginSubmitBtn: document.getElementById("login-submit-btn"),
    googleSigninBtn: document.getElementById("google-signin-btn"),
    googleAuthStatus: document.getElementById("google-auth-status"),

    dashShell: document.getElementById("dash-shell"),
    dashSidebar: document.getElementById("dash-sidebar"),
    dashSidebarDotsBtn: document.getElementById("dash-sidebar-dots-btn"),
    dashSidebarBackdrop: document.getElementById("dash-sidebar-backdrop"),
    dashSidebarClose: document.getElementById("dash-sidebar-close"),
    dashMenuBtn: document.getElementById("dash-menu-btn"),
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
    tabMemberPortal: document.getElementById("tab-member-portal"),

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

    publicClubMeta: document.getElementById("public-club-meta"),
    publicLiveError: document.getElementById("public-live-error"),
    publicCoachesGrid: document.getElementById("public-coaches-grid"),
    publicPlansGrid: document.getElementById("public-plans-grid"),
    publicTournamentsGrid: document.getElementById("public-tournaments-grid"),
    publicScheduleFilters: document.getElementById("public-schedule-filters"),
    publicScheduleGrid: document.getElementById("public-schedule-grid"),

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

    trialModal: document.getElementById("trial-modal"),
    trialForm: document.getElementById("trial-form"),
    trialName: document.getElementById("trial-name"),
    trialPhone: document.getElementById("trial-phone"),
    trialSport: document.getElementById("trial-sport"),
    trialSlot: document.getElementById("trial-slot"),
    trialFormError: document.getElementById("trial-form-error"),
    trialConfirmBox: document.getElementById("trial-confirm-box"),

    toast: document.getElementById("toast"),
    toastMessage: document.getElementById("toast-message"),
    toastClose: document.getElementById("toast-close"),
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
    if (els.toastMessage) {
      els.toastMessage.textContent = message;
    } else {
      els.toast.textContent = message;
    }
    els.toast.classList.remove("hidden");
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => {
      els.toast.classList.add("hidden");
    }, 3200);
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
      updateScrollProgress();
      initHeroTilt();
      initHeroVenueCarousel();
      initHeroBackgroundCanvas();
      initPhilosophyInteractions();
      initVideoScrollChoreography();
      observeRevealElements();
      await loadPublicOverview();
      return;
    }

    stopHeroVenueAutoplay();
    stopHeroBgAnimation();

    if (cleanPath === "/login") {
      showView("login");
      initGoogleSignIn();
      return;
    }

    if (cleanPath === "/dashboard") {
      let currentSession = getStoredSession();
      if (currentSession?.needsRefresh) {
        currentSession = await authService.restoreSession();
      }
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

  let heroTiltBound = false;
  let venueCarouselBound = false;
  let venueAutoTimer = null;
  let venueAutoPaused = false;
  let venueStartAutoplay = () => {};

  let heroBgBound = false;
  let heroBgRafId = null;
  let heroInViewport = true;
  let heroBgStartLoop = () => {};

  function stopHeroBgAnimation() {
    if (heroBgRafId !== null) {
      cancelAnimationFrame(heroBgRafId);
      heroBgRafId = null;
    }
  }

  function initHeroBackgroundCanvas() {
    const canvas = els.heroCanvas;
    const hero = els.heroSection;
    if (!canvas || !hero || prefersReducedMotion()) return;

    if (heroBgBound) {
      heroBgStartLoop();
      return;
    }
    heroBgBound = true;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let particles = [];
    const pointer = { x: -9999, y: -9999, active: false };

    function buildParticles() {
      const count = width < 768 ? 22 : 44;
      particles = Array.from({ length: count }, (_, idx) => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.42,
        vy: -0.18 - Math.random() * 0.32,
        r: 1.4 + (idx % 3) * 0.75,
        alpha: 0.35 + (idx % 4) * 0.14,
      }));
    }

    function resizeCanvas() {
      const rect = hero.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildParticles();
    }

    function drawSilkWaves(t) {
      const waveConfigs = [
        { amp: 24, freq: 0.0045, speed: 0.0011, yBase: 0.72, color: "rgba(245, 208, 0, 0.06)" },
        { amp: 18, freq: 0.0062, speed: -0.0008, yBase: 0.81, color: "rgba(234, 231, 216, 0.05)" },
      ];
      for (const w of waveConfigs) {
        ctx.beginPath();
        const startY = height * w.yBase;
        ctx.moveTo(0, height);
        for (let x = 0; x <= width; x += 24) {
          const y = startY + Math.sin(x * w.freq + t * w.speed) * w.amp + Math.cos(x * 0.0022 - t * 0.0006) * 12;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(width, height);
        ctx.closePath();
        ctx.fillStyle = w.color;
        ctx.fill();
      }
    }

    function frame(ts) {
      if (document.hidden || !heroInViewport || els.landingView.classList.contains("hidden")) {
        heroBgRafId = null;
        return;
      }

      ctx.clearRect(0, 0, width, height);
      drawSilkWaves(ts);

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;

        if (p.y < -12) p.y = height + 12;
        if (p.x < -12) p.x = width + 12;
        if (p.x > width + 12) p.x = -12;

        if (pointer.active) {
          const dx = pointer.x - p.x;
          const dy = pointer.y - p.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 1 && dist < 165) {
            const pull = (1 - dist / 165) * 0.025;
            p.x += dx * pull;
            p.y += dy * pull;

            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(pointer.x, pointer.y);
            ctx.strokeStyle = `rgba(245, 208, 0, ${(1 - dist / 165) * 0.34})`;
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }

        for (let j = i + 1; j < particles.length; j += 1) {
          const q = particles[j];
          const dist = Math.hypot(p.x - q.x, p.y - q.y);
          if (dist < 118) {
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
            ctx.strokeStyle = `rgba(234, 231, 216, ${(1 - dist / 118) * 0.14})`;
            ctx.lineWidth = 0.85;
            ctx.stroke();
          }
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(245, 208, 0, ${p.alpha})`;
        ctx.fill();
      }

      heroBgRafId = requestAnimationFrame(frame);
    }

    heroBgStartLoop = () => {
      if (heroBgRafId !== null || prefersReducedMotion() || !heroInViewport || els.landingView.classList.contains("hidden")) {
        return;
      }
      heroBgRafId = requestAnimationFrame(frame);
    };

    hero.addEventListener("mousemove", (e) => {
      const rect = hero.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.active = true;
      if (els.heroSpotlight) {
        els.heroSpotlight.style.setProperty("--hx", `${pointer.x}px`);
        els.heroSpotlight.style.setProperty("--hy", `${pointer.y}px`);
        els.heroSpotlight.style.setProperty("--hx-active", "1");
      }
    });

    hero.addEventListener("mouseleave", () => {
      pointer.active = false;
      els.heroSpotlight?.style.setProperty("--hx-active", "0");
    });

    if ("IntersectionObserver" in window) {
      const heroObs = new IntersectionObserver(
        (entries) => {
          heroInViewport = entries[0]?.isIntersecting ?? true;
          if (heroInViewport) heroBgStartLoop();
          else stopHeroBgAnimation();
        },
        { threshold: 0.05 }
      );
      heroObs.observe(hero);
    }

    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) heroBgStartLoop();
    });
    window.addEventListener("resize", resizeCanvas);

    resizeCanvas();
    heroBgStartLoop();
  }

  function stopHeroVenueAutoplay() {
    if (venueAutoTimer) {
      clearInterval(venueAutoTimer);
      venueAutoTimer = null;
    }
    els.venueProgressBar?.classList.remove("is-running");
  }

  function initHeroVenueCarousel() {
    const track = els.venueTrack;
    if (!track) return;

    if (venueCarouselBound) {
      venueStartAutoplay();
      return;
    }
    venueCarouselBound = true;

    const slides = Array.from(track.querySelectorAll(".venue-slide"));
    const total = slides.length;
    if (total < 2) return;

    let currentIndex = 0;
    let animCleanupTimer = null;
    let touchStartX = null;

    function restartProgressBar() {
      const bar = els.venueProgressBar;
      if (!bar || prefersReducedMotion() || venueAutoPaused) return;
      bar.classList.remove("is-running");
      void bar.offsetWidth;
      bar.classList.add("is-running");
    }

    function clearTransitionClasses() {
      if (animCleanupTimer) {
        clearTimeout(animCleanupTimer);
        animCleanupTimer = null;
      }
      slides.forEach((slide) => {
        slide.classList.remove(
          "is-entering-left",
          "is-leaving-left",
          "is-entering-right",
          "is-leaving-right"
        );
      });
    }

    function updateUi(activeIdx) {
      const dots = els.venueDots?.querySelectorAll(".venue-dot") || [];
      dots.forEach((dot, idx) => {
        const active = idx === activeIdx;
        dot.classList.toggle("is-active", active);
        dot.setAttribute("aria-selected", active ? "true" : "false");
      });
      if (els.venueCounter) {
        els.venueCounter.textContent = `${activeIdx + 1} / ${total}`;
      }
      if (els.venueActiveLabel) {
        els.venueActiveLabel.textContent = slides[activeIdx]?.dataset.venueName || "Club Highlights";
      }
    }

    function goToSlide(targetIdx, direction = "left") {
      const normalized = ((targetIdx % total) + total) % total;
      if (normalized === currentIndex) return;

      const outgoing = slides[currentIndex];
      const incoming = slides[normalized];
      const enterCls = direction === "right" ? "is-entering-right" : "is-entering-left";
      const leaveCls = direction === "right" ? "is-leaving-right" : "is-leaving-left";

      clearTransitionClasses();
      outgoing.classList.remove("is-active");
      incoming.classList.add("is-active");

      if (!prefersReducedMotion()) {
        outgoing.classList.add(leaveCls);
        incoming.classList.add(enterCls);
        void incoming.offsetWidth;
        animCleanupTimer = setTimeout(() => {
          outgoing.classList.remove(leaveCls);
          incoming.classList.remove(enterCls);
          animCleanupTimer = null;
        }, 640);
      }

      currentIndex = normalized;
      updateUi(currentIndex);
    }

    function nextSlide(resetTimer = false) {
      goToSlide(currentIndex + 1, "left");
      if (resetTimer) restartAutoplay();
    }

    function prevSlide() {
      goToSlide(currentIndex - 1, "right");
      restartAutoplay();
    }

    function restartAutoplay() {
      stopHeroVenueAutoplay();
      if (prefersReducedMotion() || venueAutoPaused || els.landingView.classList.contains("hidden")) {
        return;
      }
      restartProgressBar();
      venueAutoTimer = setInterval(() => {
        if (document.hidden || venueAutoPaused || els.landingView.classList.contains("hidden")) return;
        nextSlide(false);
        restartProgressBar();
      }, 2000);
    }

    venueStartAutoplay = restartAutoplay;

    els.venueNextBtn?.addEventListener("click", (e) => {
      e.stopPropagation();
      nextSlide(true);
    });
    els.venuePrevBtn?.addEventListener("click", (e) => {
      e.stopPropagation();
      prevSlide();
    });

    els.venueDots?.addEventListener("click", (e) => {
      const dot = e.target.closest("[data-venue-index]");
      if (!dot) return;
      e.stopPropagation();
      const targetIdx = Number(dot.dataset.venueIndex);
      if (Number.isNaN(targetIdx) || targetIdx === currentIndex) return;
      const direction = targetIdx < currentIndex ? "right" : "left";
      goToSlide(targetIdx, direction);
      restartAutoplay();
    });

    const card = els.heroTiltCard;
    card?.addEventListener("mouseenter", () => {
      venueAutoPaused = true;
      card.classList.add("is-paused");
      els.venuePausedBadge?.classList.remove("hidden");
    });
    card?.addEventListener("mouseleave", () => {
      venueAutoPaused = false;
      card.classList.remove("is-paused");
      els.venuePausedBadge?.classList.add("hidden");
      restartAutoplay();
    });
    card?.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") {
        e.preventDefault();
        nextSlide(true);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        prevSlide();
      }
    });
    card?.addEventListener(
      "touchstart",
      (e) => {
        touchStartX = e.touches?.[0]?.clientX ?? null;
      },
      { passive: true }
    );
    card?.addEventListener(
      "touchend",
      (e) => {
        if (touchStartX === null) return;
        const endX = e.changedTouches?.[0]?.clientX ?? touchStartX;
        const diff = touchStartX - endX;
        touchStartX = null;
        if (Math.abs(diff) > 40) {
          if (diff > 0) nextSlide(true);
          else prevSlide();
        }
      },
      { passive: true }
    );

    slides.forEach((slide, idx) => slide.classList.toggle("is-active", idx === 0));
    updateUi(0);
    restartAutoplay();
  }

  function prefersReducedMotion() {
    return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function updateScrollProgress() {
    if (!els.scrollProgressBar) return;
    if (els.landingView.classList.contains("hidden")) {
      els.scrollProgressBar.style.width = "0%";
      return;
    }
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const pct = maxScroll > 0 ? Math.min(100, (window.scrollY / maxScroll) * 100) : 0;
    els.scrollProgressBar.style.width = `${pct.toFixed(1)}%`;
  }

  function initHeroTilt() {
    const card = els.heroTiltCard;
    if (!card || heroTiltBound || prefersReducedMotion()) return;
    heroTiltBound = true;

    card.addEventListener("mousemove", (e) => {
      const rect = card.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      const rotateY = (x * 10).toFixed(2);
      const rotateX = (-y * 10).toFixed(2);
      card.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale3d(1.015, 1.015, 1.015)`;
    });

    card.addEventListener("mouseleave", () => {
      card.style.transform = "";
    });
  }

  window.addEventListener("scroll", updateScrollProgress, { passive: true });

  let philosophyBound = false;
  let sportsHudObserver = null;
  let statsObserver = null;
  let statsCounted = false;

  let scrollChoreoBound = false;
  let scrollChoreoRaf = null;
  let smoothHorizontalX = 0;
  let loadedSportsList = [];

  function clamp01(val) {
    return Math.max(0, Math.min(1, val));
  }

  function applyVideoScrollChoreography() {
    scrollChoreoRaf = null;
    if (els.landingView.classList.contains("hidden")) return;

    const vh = window.innerHeight || 900;
    const vw = window.innerWidth || 1440;
    const reduced = prefersReducedMotion();
    const isDesktopHorizontal = !reduced && vw > 980;

    // 1. Hero parallax backdrop + rising warm-cream dome scrub (00:05 - 00:08)
    const heroEl = els.heroSection;
    if (heroEl) {
      const heroBg = heroEl.querySelector(".hero-bg-photo");
      const heroStage = heroEl.querySelector(".hero-stage");
      const heroRect = heroEl.getBoundingClientRect();
      const heroP = clamp01(-heroRect.top / Math.max(1, heroRect.height * 0.72));
      if (!reduced) {
        if (heroBg) {
          heroBg.style.transform = `translate3d(0, ${(heroP * 68).toFixed(1)}px, 0) scale(${(1.06 + heroP * 0.08).toFixed(3)})`;
        }
        if (heroStage) {
          heroStage.style.transform = `translate3d(0, ${(-heroP * 44).toFixed(1)}px, 0)`;
          heroStage.style.opacity = String((1 - heroP * 0.55).toFixed(3));
        }
      } else {
        if (heroBg) heroBg.style.transform = "";
        if (heroStage) {
          heroStage.style.transform = "";
          heroStage.style.opacity = "";
        }
      }
    }

    // 2. Dome arch rise on viewport entry (00:07, 00:11, 00:21)
    document.querySelectorAll("#landing-view .dome-arch").forEach((arch) => {
      if (reduced) {
        arch.style.transform = "";
        return;
      }
      const r = arch.getBoundingClientRect();
      const vis = clamp01((vh - r.top) / (vh * 0.65));
      const sy = 0.5 + vis * 0.75;
      arch.style.transformOrigin = "bottom center";
      arch.style.transform = `scaleY(${sy.toFixed(3)})`;
    });

    // 3. Pinned Horizontal Sports Scroll Track (00:12 - 00:21 signature video sequence)
    const runway = els.sportsRunway;
    const stage = els.sportsStickyStage;
    const track = els.publicSportsEditorial;
    if (runway && stage && track) {
      if (isDesktopHorizontal) {
        const runwayRect = runway.getBoundingClientRect();
        const span = Math.max(1, runway.offsetHeight - stage.offsetHeight);
        const progress = clamp01(-runwayRect.top / span);
        const maxShift = Math.max(0, track.scrollWidth - vw + 80);
        const targetX = -maxShift * progress;
        smoothHorizontalX += (targetX - smoothHorizontalX) * 0.24;
        if (Math.abs(targetX - smoothHorizontalX) < 0.4) {
          smoothHorizontalX = targetX;
        } else {
          scheduleScrollChoreo();
        }
        track.style.transform = `translate3d(${smoothHorizontalX.toFixed(1)}px, 0, 0)`;

        // Scrub inset thumbnail drift & HUD clock
        const insetShift = (progress - 0.5) * -36;
        track.querySelectorAll(".sport-inset-thumb").forEach((thumb) => {
          thumb.style.transform = `translate3d(${insetShift.toFixed(1)}px, 0, 0)`;
        });

        if (els.hudClockTime) {
          els.hudClockTime.textContent = (progress * 2.58).toFixed(2);
        }
        if (els.hudProgressFill) {
          els.hudProgressFill.style.width = `${Math.round(progress * 100)}%`;
        }
        if (loadedSportsList.length) {
          const idx = Math.min(loadedSportsList.length - 1, Math.floor(progress * loadedSportsList.length));
          const sp = loadedSportsList[idx];
          if (sp) {
            if (els.hudActiveSport) els.hudActiveSport.textContent = sp.sport_name.toUpperCase();
            if (els.hudActiveCount) els.hudActiveCount.textContent = `${idx + 1} / ${loadedSportsList.length}`;
            if (els.hudActiveMeta) {
              els.hudActiveMeta.textContent = `${String(sp.category || "Arena").toUpperCase()} · ${String(sp.sport_type || "Sport").toUpperCase()} · ${sp.duration} MIN`;
            }
          }
        }
      } else {
        track.style.transform = "";
        if (els.hudClockTime) els.hudClockTime.textContent = "0.00";
        if (els.hudProgressFill) els.hudProgressFill.style.width = "100%";
      }
    }

    // 4. COMPETE tournament zoom (00:27 - 00:29)
    const tourneyBg = document.querySelector("#tournaments .tourney-bg-photo");
    const tourneyHeading = document.querySelector("#tournaments .tourney-giant-heading");
    if (tourneyBg && !reduced) {
      const tr = tourneyBg.parentElement.getBoundingClientRect();
      const tp = clamp01((vh - tr.top) / (vh + tr.height));
      tourneyBg.style.transform = `scale(${(1.14 - tp * 0.1).toFixed(3)})`;
      if (tourneyHeading) {
        tourneyHeading.style.transform = `translate3d(${((0.5 - tp) * 44).toFixed(1)}px, 0, 0)`;
      }
    }
  }

  function scheduleScrollChoreo() {
    if (scrollChoreoRaf !== null) return;
    scrollChoreoRaf = requestAnimationFrame(applyVideoScrollChoreography);
  }

  function initVideoScrollChoreography() {
    if (!scrollChoreoBound) {
      scrollChoreoBound = true;
      window.addEventListener("scroll", scheduleScrollChoreo, { passive: true });
      window.addEventListener("resize", scheduleScrollChoreo, { passive: true });
    }
    scheduleScrollChoreo();
  }

  function initPhilosophyInteractions() {
    if (!els.philosophyRows || philosophyBound) return;
    philosophyBound = true;

    const activateRow = (row) => {
      if (!row) return;
      els.philosophyRows.querySelectorAll(".philosophy-row").forEach((r) => r.classList.remove("is-active"));
      row.classList.add("is-active");
      const imgUrl = row.dataset.philosophyImg;
      const caption = row.dataset.philosophyLabel;
      if (imgUrl && els.philosophyPreviewImg) els.philosophyPreviewImg.src = imgUrl;
      if (caption && els.philosophyPreviewCaption) els.philosophyPreviewCaption.textContent = caption;
    };

    els.philosophyRows.addEventListener("mouseover", (e) => {
      const row = e.target.closest(".philosophy-row");
      if (row) activateRow(row);
    });
    els.philosophyRows.addEventListener("focusin", (e) => {
      const row = e.target.closest(".philosophy-row");
      if (row) activateRow(row);
    });
  }

  function observeSportsHud() {
    // Scroll telemetry now updates continuously in applyVideoScrollChoreography()
  }

  function runStatsCountUp() {
    const numEls = document.querySelectorAll("#public-stats-grid [data-stat-target]");
    if (!numEls.length) return;
    if (statsCounted || prefersReducedMotion()) {
      numEls.forEach((el) => {
        el.textContent = el.dataset.statTarget || "0";
      });
      statsCounted = true;
      return;
    }

    statsCounted = true;
    const duration = 900;
    const start = performance.now();

    function tick(now) {
      const elapsed = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - elapsed, 3);
      numEls.forEach((el) => {
        const target = Number(el.dataset.statTarget || 0);
        el.textContent = String(Math.round(target * eased));
      });
      if (elapsed < 1) {
        requestAnimationFrame(tick);
      } else {
        numEls.forEach((el) => {
          el.textContent = el.dataset.statTarget || "0";
        });
      }
    }

    requestAnimationFrame(tick);
  }

  function observeStatsCountUp() {
    if (!els.publicStatsGrid) return;
    if (!("IntersectionObserver" in window)) {
      runStatsCountUp();
      return;
    }
    if (statsObserver) statsObserver.disconnect();
    statsObserver = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          runStatsCountUp();
          statsObserver.disconnect();
        }
      },
      { threshold: 0.25 }
    );
    statsObserver.observe(els.publicStatsGrid);
  }

  let revealObserver = null;
  function observeRevealElements() {
    const targets = document.querySelectorAll(
      "#landing-view .philosophy-row, #landing-view .sport-editorial-item, #landing-view .coach-card, #landing-view .plan-card, #landing-view .tourney-public-card, #landing-view .schedule-card, #landing-view .faq-item"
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

  let publicScheduleData = [];
  let publicScheduleSport = "ALL";

  function updateLiveClubHoursBadge() {
    const now = new Date();
    const mins = now.getHours() * 60 + now.getMinutes();
    const isOpen = mins >= 330 && mins < 1320;
    const text = isOpen
      ? "Open Now · Closes 10:00 PM"
      : "Opens 05:30 AM · Daily Access";
    if (els.clubLiveHoursBadge) {
      els.clubLiveHoursBadge.innerHTML = `<span class="live-pulse-dot"></span> ${text}`;
      els.clubLiveHoursBadge.classList.toggle("is-closed", !isOpen);
    }
    if (els.footerOpenStatus) {
      els.footerOpenStatus.innerHTML = `<span class="live-pulse-dot"></span> ${isOpen ? "Open Now · 05:30 AM – 10:00 PM" : "Daily Hours · 05:30 AM – 10:00 PM"}`;
    }
  }

  function renderPublicSchedule() {
    if (!els.publicScheduleGrid) return;
    const rows =
      publicScheduleSport === "ALL"
        ? publicScheduleData
        : publicScheduleData.filter((s) => s.sport_name === publicScheduleSport);

    els.publicScheduleGrid.innerHTML = rows.length
      ? rows
          .map(
            (s) => `
            <article class="schedule-card" data-go-login="true" role="button" tabindex="0" aria-label="${escapeHtml(s.sport_name)} batch with ${escapeHtml(s.coach_name)} - Open login portal">
              <div class="schedule-card-top">
                <span class="badge badge-emerald">${escapeHtml(s.sport_name)}</span>
                <span class="schedule-time-pill">${escapeHtml(s.session_time)}</span>
              </div>
              <h3>${escapeHtml(s.facility_name)}</h3>
              <p>Coach ${escapeHtml(s.coach_name)} &middot; ${escapeHtml(s.duration)} mins</p>
              <div class="schedule-card-foot">
                <span>${escapeHtml(s.session_date)}</span>
                <span>Join / Manage &rarr;</span>
              </div>
            </article>
          `
          )
          .join("")
      : `<div class="empty-state-box">No ${publicScheduleSport === "ALL" ? "" : escapeHtml(publicScheduleSport) + " "}batches scheduled in this slot. Click Book Trial Session to request one.</div>`;

    observeRevealElements();
  }

  async function loadPublicOverview() {
    if (!els.publicCoachesGrid) return;
    els.publicLiveError?.classList.add("hidden");
    updateLiveClubHoursBadge();

    const COACH_FOCUS = {
      Tennis: "Serve, volley & hard-court match strategy",
      Swimming: "Competitive stroke & lap endurance coaching",
      Basketball: "Full-court tactical drills & shooting form",
      Football: "Turf conditioning, 5v5 & 11v11 match play",
      Badminton: "Footwork speed, smash mechanics & doubles",
    };

    const PLAN_META = {
      "Monthly Starter": {
        tag: "Flexible Monthly",
        popular: false,
        perks: ["Daily hours access", "Locker room access"],
      },
      "Quarterly Athlete": {
        tag: "Save 10% · ₹1,800/mo",
        popular: false,
        perks: ["Gear priority", "1 coach form check"],
      },
      "Annual Pro": {
        tag: "Best Value · Save 25%",
        popular: true,
        perks: ["All-sport priority", "Free tournament pass", "Club jersey"],
      },
    };

    try {
      const pub = await clubService.getPublicOverview();

      if (els.publicClubMeta && pub.club) {
        els.publicClubMeta.textContent = `${pub.club.name} · ${pub.club.hours} · ${pub.club.address}`;
      }

      if (els.publicSportsEditorial) {
        const sports = pub.sports || [];
        loadedSportsList = sports;
        const introSlide = `
          <div class="sport-track-intro">
            <span class="mono-tag mono-yellow">[FIVE ARENAS &middot; ONE SYSTEM]</span>
            <h2 class="display-xl">ANATOMY OF OUR SPORTS</h2>
            <p class="editorial-lead">
              Keep scrolling to glide horizontally across all five club sports, arenas, and coaching batches.
            </p>
          </div>
        `;
        const sportSlides = sports.length
          ? sports
              .map((sp, idx) => {
                const num = String(idx + 1).padStart(2, "0");
                const metaLine = `${String(sp.category || "Arena").toUpperCase()} · ${String(sp.sport_type || "Sport").toUpperCase()} · ${sp.duration} MIN`;
                const insetSrc = getSportImage(sp.sport_name, "inset");
                return `
                <article class="sport-editorial-item sport-photo-card" data-sport-idx="${idx}" data-sport-name="${escapeHtml(sp.sport_name)}" data-sport-meta="${escapeHtml(metaLine)}" data-go-login="true" role="button" tabindex="0" aria-label="${escapeHtml(sp.sport_name)} - Login to portal">
                  <div class="sport-editorial-media sport-photo-wrap">
                    <img src="${escapeHtml(getSportImage(sp.sport_name))}" alt="${escapeHtml(sp.sport_name)} coaching arena" decoding="async" />
                    <span class="card-hover-cta">Open Portal &rarr;</span>
                    <div class="sport-inset-thumb" aria-hidden="true">
                      <img src="${escapeHtml(insetSrc)}" alt="" decoding="async" />
                    </div>
                  </div>
                  <div class="sport-editorial-copy sport-photo-body">
                    <span class="mono-pill pill-yellow">[${num} &middot; ${escapeHtml(metaLine)}]</span>
                    <h3>${escapeHtml(sp.sport_name).toUpperCase()}</h3>
                    <p>${escapeHtml(sp.description || "Structured athletic coaching and venue access")}</p>
                    <div class="sport-meta-row">
                      <span>₹${Number(sp.fees || 0).toLocaleString()} / mo</span>
                      <span>${escapeHtml(sp.duration)} mins</span>
                    </div>
                  </div>
                </article>
              `;
              })
              .join("")
          : `<div class="empty-state-box">No sports disciplines published yet.</div>`;
        const outroSlide = sports.length
          ? `
          <div class="sport-track-outro" data-go-login="true" role="button" tabindex="0" aria-label="Enter Club Portal">
            <span class="mono-tag mono-yellow">[FINAL LINEUP]</span>
            <div class="outro-score-pair"><span>0${sports.length}</span><span>READY</span></div>
            <p class="editorial-lead">Every court, pool lane, and pitch synced live inside the Administration Portal.</p>
            <span class="mono-tag mono-yellow">CLICK TO LOGIN &rarr;</span>
          </div>
        `
          : "";
        els.publicSportsEditorial.innerHTML = `${introSlide}${sportSlides}${outroSlide}`;
        scheduleScrollChoreo();
      }

      if (pub.stats && els.publicStatsGrid) {
        els.publicStatsGrid.querySelectorAll("[data-stat-key]").forEach((el) => {
          const val = pub.stats[el.dataset.statKey];
          if (val !== undefined && val !== null) {
            el.dataset.statTarget = String(val);
            if (statsCounted) el.textContent = String(val);
          }
        });
      }
      observeStatsCountUp();

      publicScheduleData = pub.trainingSessions || [];
      renderPublicSchedule();

      const coaches = pub.coaches || [];
      els.publicCoachesGrid.innerHTML = coaches.length
        ? coaches
            .map((c) => {
              const initials = String(c.name || "AA")
                .split(/\s+/)
                .filter(Boolean)
                .slice(0, 2)
                .map((part) => part[0].toUpperCase())
                .join("");
              return `
              <article class="coach-card">
                <div class="coach-card-thumb-wrap">
                  <img src="${escapeHtml(getSportImage(c.sport_name, "coach"))}" alt="${escapeHtml(c.sport_name)} Coach ${escapeHtml(c.name)}" decoding="async" />
                  <span class="coach-monogram" aria-hidden="true">${escapeHtml(initials)}</span>
                </div>
                <div>
                  <strong>${escapeHtml(c.name)}</strong>
                  <span>${escapeHtml(c.sport_name)} Specialist &middot; ${escapeHtml(c.experience)} yrs exp</span>
                  <span>${escapeHtml(COACH_FOCUS[c.sport_name] || "Certified athletic training mentor")}</span>
                </div>
              </article>
            `;
            })
            .join("")
        : `<div class="empty-state-box">No coach specialists published yet.</div>`;

      const plans = pub.membershipPlans || [];
      els.publicPlansGrid.innerHTML = plans.length
        ? plans
            .map((p) => {
              const meta = PLAN_META[p.plan_name] || {
                tag: `${Math.max(1, Math.round(Number(p.duration) / 30))} Mo Plan`,
                popular: false,
                perks: ["Full club hours access"],
              };
              return `
              <article class="plan-card ${meta.popular ? "is-popular" : ""}" data-go-login="true" role="button" tabindex="0" aria-label="${escapeHtml(p.plan_name)} - Login to portal">
                <div>
                  <div class="plan-title-row">
                    <strong>${escapeHtml(p.plan_name)}</strong>
                    <span class="plan-value-tag">${escapeHtml(meta.tag)}</span>
                  </div>
                  <span>${escapeHtml(p.duration)} days club access</span>
                  <ul class="plan-perks-list">
                    ${meta.perks.map((perk) => `<li>${escapeHtml(perk)}</li>`).join("")}
                  </ul>
                </div>
                <div class="plan-right-meta">
                  <div class="plan-price">₹${Number(p.fees).toLocaleString()}</div>
                  <span class="plan-select-cta" aria-hidden="true">Select &rarr;</span>
                </div>
              </article>
            `;
            })
            .join("")
        : `<div class="empty-state-box">No membership plans available.</div>`;

      const tourneys = pub.tournaments || [];
      els.publicTournamentsGrid.innerHTML = tourneys.length
        ? tourneys
            .map(
              (t) => `
              <article class="tourney-public-card" data-go-login="true" role="button" tabindex="0" aria-label="${escapeHtml(t.tournament_name)} - Open login portal">
                <div>
                  <span class="mono-pill pill-yellow">${escapeHtml(t.sport_name)}</span>
                  <h4>${escapeHtml(t.tournament_name)}</h4>
                  <p>${escapeHtml(t.venue)} &middot; ${escapeHtml(t.start_date)} to ${escapeHtml(t.end_date)}</p>
                </div>
                <div style="text-align:right;">
                  <strong style="color:var(--yellow);font-family:'Syne',sans-serif;">₹${Number(t.entry_fee).toLocaleString()}</strong>
                  <span class="mono-tag" style="display:block;">Register &rarr;</span>
                </div>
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
      if (els.publicScheduleGrid) {
        els.publicScheduleGrid.innerHTML = `<div class="empty-state-box">Training schedule unavailable while backend is offline.</div>`;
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
      els.tabMemberPortal?.classList.add("hidden");
    }
  }

  let googleScriptPromise = null;
  let googleInitialized = false;

  function loadGoogleIdentityScript() {
    if (window.google?.accounts?.id) return Promise.resolve();
    if (googleScriptPromise) return googleScriptPromise;
    googleScriptPromise = new Promise((resolve, reject) => {
      const existing = document.querySelector('script[src="https://accounts.google.com/gsi/client"]');
      if (existing) {
        existing.addEventListener("load", () => resolve(), { once: true });
        existing.addEventListener("error", () => reject(new Error("Failed to load Google Sign-In script.")), {
          once: true,
        });
        return;
      }
      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error("Unable to load Google Identity Services SDK."));
      document.head.appendChild(script);
    });
    return googleScriptPromise;
  }

  async function handleGoogleCredentialResponse(response) {
    showLoginError("");
    if (!response || !response.credential) {
      showLoginError("Google Sign-In was cancelled or did not return an ID token.");
      return;
    }
    if (els.googleAuthStatus) {
      els.googleAuthStatus.textContent = "Verifying Google credentials...";
    }
    try {
      const session = await authService.loginWithGoogle(response.credential, els.rememberMe?.checked ?? true);
      state.session = session;
      showToast(`Signed in via Google as ${session.user.name}`);
      state.activeMode = "overview";
      state.activeTable = null;
      navigate("/dashboard");
    } catch (err) {
      showLoginError(err.message || "Google authentication failed.");
      if (els.googleAuthStatus) els.googleAuthStatus.textContent = "";
    }
  }

  async function initGoogleSignIn() {
    if (!els.googleSigninBtn) return;

    const clientId = API_CONFIG.googleClientId;
    if (!clientId) {
      els.googleSigninBtn.innerHTML = "";
      if (els.googleAuthStatus) {
        els.googleAuthStatus.textContent = "Google Sign-In requires VITE_GOOGLE_CLIENT_ID in .env.";
      }
      return;
    }

    if (API_CONFIG.enableSeedData) {
      els.googleSigninBtn.innerHTML = "";
      if (els.googleAuthStatus) {
        els.googleAuthStatus.textContent =
          "Switch VITE_ENABLE_SEED_DATA=false to sign in with Google against Django.";
      }
      return;
    }

    try {
      if (els.googleAuthStatus) els.googleAuthStatus.textContent = "Loading Google Sign-In...";
      await loadGoogleIdentityScript();
      if (!window.google?.accounts?.id) {
        throw new Error("Google Identity Services is unavailable.");
      }
      if (!googleInitialized) {
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: handleGoogleCredentialResponse,
          cancel_on_tap_outside: true,
        });
        googleInitialized = true;
      }
      els.googleSigninBtn.innerHTML = "";
      const slotWidth = els.googleSigninBtn.parentElement?.clientWidth || 310;
      const btnWidth = Math.min(310, Math.max(220, Math.floor(slotWidth - 4)));
      window.google.accounts.id.renderButton(els.googleSigninBtn, {
        theme: "filled_black",
        size: "large",
        width: btnWidth,
        text: "continue_with",
        shape: "rectangular",
      });
      if (els.googleAuthStatus) els.googleAuthStatus.textContent = "";
    } catch (err) {
      if (els.googleAuthStatus) {
        els.googleAuthStatus.textContent = err.message || "Google Sign-In unavailable offline.";
      }
    }
  }

  function openSelfProfileModal(mode = "edit") {
    const member = state.memberDashboard?.member;
    state.modalMode = mode === "complete" ? "self-complete" : "self-edit";
    state.editingId = member?.member_id || null;
    els.recordModalTitle.textContent = mode === "complete" ? "Complete Your Member Profile" : "Edit My Profile Details";
    els.recordSubmitBtn.textContent = mode === "complete" ? "Save Profile" : "Update My Profile";
    els.recordFormError.classList.add("hidden");
    els.recordFormError.textContent = "";

    const fields = [
      { name: "name", label: "Full Name", type: "text", max: 50, required: true, val: member?.name || state.session?.user?.name || "" },
      { name: "age", label: "Age", type: "number", min: 1, required: true, val: member?.age ?? "" },
      { name: "gender", label: "Gender", type: "select", options: ["Male", "Female", "Other"], required: true, val: member?.gender || "Male" },
      { name: "phone", label: "Phone Number", type: "text", max: 15, required: true, val: member?.phone || "" },
      { name: "address", label: "Address", type: "text", max: 100, required: true, fullSpan: true, val: member?.address || "" },
    ];

    els.recordFormFields.innerHTML = fields
      .map((f) => {
        const full = f.fullSpan ? "full-span" : "";
        if (f.type === "select") {
          const opts = f.options
            .map((opt) => `<option value="${escapeHtml(opt)}" ${String(f.val) === opt ? "selected" : ""}>${escapeHtml(opt)}</option>`)
            .join("");
          return `<div class="form-group ${full}"><label for="field-${f.name}">${f.label} *</label><select id="field-${f.name}" name="${f.name}" required>${opts}</select></div>`;
        }
        return `<div class="form-group ${full}"><label for="field-${f.name}">${f.label} *</label><input id="field-${f.name}" name="${f.name}" type="${f.type}" ${f.min ? `min="${f.min}"` : ""} ${f.max ? `maxlength="${f.max}"` : ""} value="${escapeHtml(f.val)}" required /></div>`;
      })
      .join("");

    showModalPanel(els.recordModal);
  }

  function renderMemberPortal() {
    const portal = els.tabMemberPortal;
    if (!portal || !state.memberDashboard) return;

    els.tabOverview.classList.add("hidden");
    els.tabTable.classList.add("hidden");
    portal.classList.remove("hidden");

    const { profile_complete: profileComplete, member, summary, memberships, payments, enrollments, attendance, tournamentRegistrations } = state.memberDashboard;

    if (!profileComplete || !member) {
      els.dashPageTitle.textContent = "MY MEMBER PORTAL";
      els.dashPageSubtitle.textContent = `Signed in as ${state.session?.user?.email || ""}`;
      els.dashTablePill.classList.add("hidden");
      portal.innerHTML = `
        <div class="panel">
          <div class="member-portal-hero">
            <div>
              <span class="member-portal-id-badge">NEW MEMBER ACCOUNT</span>
              <h2>Welcome, ${escapeHtml(state.session?.user?.name || "Athlete")}</h2>
              <p class="muted-note">Complete your personal club profile to link your Member record.</p>
            </div>
            <button id="member-complete-profile-btn" class="btn btn-yellow" type="button">Complete My Profile</button>
          </div>
        </div>
      `;
      return;
    }

    els.dashPageTitle.textContent = "MY MEMBER PORTAL";
    els.dashPageSubtitle.textContent = `Personal dashboard for Member #${member.member_id} — ${member.name}`;
    els.dashTablePill.textContent = `MEMBER #${member.member_id}`;
    els.dashTablePill.classList.remove("hidden");

    portal.innerHTML = `
      <div class="member-portal-hero">
        <div>
          <span class="member-portal-id-badge">MEMBER ID #${escapeHtml(member.member_id)}</span>
          <h2>${escapeHtml(member.name)}</h2>
          <div class="member-portal-meta">
            <span><strong>Age:</strong> ${escapeHtml(member.age)} yrs</span>
            <span><strong>Gender:</strong> ${escapeHtml(member.gender)}</span>
            <span><strong>Phone:</strong> ${escapeHtml(member.phone)}</span>
            <span><strong>Email:</strong> ${escapeHtml(member.email || "—")}</span>
            <span><strong>Address:</strong> ${escapeHtml(member.address)}</span>
          </div>
        </div>
        <button id="member-self-edit-btn" class="btn btn-yellow btn-sm" type="button">Edit My Profile</button>
      </div>

      <div class="kpi-grid member-kpi-grid">
        <div class="kpi-card">
          <div class="kpi-head-row"><span class="kpi-label">Active Memberships</span></div>
          <strong class="kpi-value">${escapeHtml(summary.activePlans || 0)}</strong>
          <span class="kpi-foot">${memberships.length} total plan record(s)</span>
        </div>
        <div class="kpi-card">
          <div class="kpi-head-row"><span class="kpi-label">Total Fees Paid</span></div>
          <strong class="kpi-value">₹${Number(summary.totalPaid || 0).toLocaleString()}</strong>
          <span class="kpi-foot">${escapeHtml(summary.pendingPayments || 0)} pending payment(s)</span>
        </div>
        <div class="kpi-card">
          <div class="kpi-head-row"><span class="kpi-label">Training Sessions</span></div>
          <strong class="kpi-value">${escapeHtml(summary.sessionsEnrolled || 0)}</strong>
          <span class="kpi-foot">Enrolled coaching batches</span>
        </div>
        <div class="kpi-card">
          <div class="kpi-head-row"><span class="kpi-label">My Attendance</span></div>
          <strong class="kpi-value">${escapeHtml(summary.attendancePresent || 0)} / ${escapeHtml(summary.attendanceTotal || 0)}</strong>
          <span class="kpi-foot">${escapeHtml(summary.tournamentsJoined || 0)} tournament entries</span>
        </div>
      </div>

      <div class="overview-grid">
        <section class="panel">
          <div class="panel-head">
            <h2>My Membership Subscriptions (${memberships.length})</h2>
          </div>
          <div class="stack-list">
            ${
              memberships.length
                ? memberships
                    .map(
                      (s) => `
                  <div class="stack-item">
                    <strong>${escapeHtml(s.plan_name)} &mdash; ₹${Number(s.amount).toLocaleString()}</strong>
                    <span>${escapeHtml(s.joining_date)} to ${escapeHtml(s.expiry_date)} &middot; <span class="badge ${statusBadgeClass(s.status)}">${escapeHtml(s.status)}</span></span>
                  </div>
                `
                    )
                    .join("")
                : `<div class="empty-state-box">No membership subscriptions assigned to your account yet.</div>`
            }
          </div>
        </section>

        <section class="panel">
          <div class="panel-head">
            <h2>My Payments &amp; Receipts (${payments.length})</h2>
          </div>
          <div class="stack-list">
            ${
              payments.length
                ? payments
                    .map(
                      (p) => `
                  <div class="stack-item" style="display:flex;justify-content:space-between;align-items:center;gap:0.75rem;">
                    <div>
                      <strong>${escapeHtml(p.receipt_no)} &mdash; ₹${Number(p.amount).toLocaleString()}</strong>
                      <span>${escapeHtml(p.payment_date)} &middot; ${escapeHtml(p.payment_mode)} &middot; <span class="badge ${statusBadgeClass(p.payment_status)}">${escapeHtml(p.payment_status)}</span></span>
                    </div>
                    <button class="btn btn-outline btn-sm" data-member-receipt-id="${escapeHtml(p.payment_id)}" type="button">Receipt</button>
                  </div>
                `
                    )
                    .join("")
                : `<div class="empty-state-box">No payment records found for your account.</div>`
            }
          </div>
        </section>
      </div>

      <div class="overview-grid overview-grid-3">
        <section class="panel">
          <div class="panel-head">
            <h2>My Training Sessions (${enrollments.length})</h2>
          </div>
          <div class="stack-list">
            ${
              enrollments.length
                ? enrollments
                    .map(
                      (e) => `
                  <div class="stack-item">
                    <strong>${escapeHtml(e.sport_name)} &middot; ${escapeHtml(e.coach_name)}</strong>
                    <span>${escapeHtml(e.session_date)} ${escapeHtml(e.session_time)} &middot; ${escapeHtml(e.facility_name)} &middot; ${escapeHtml(e.status)} (${escapeHtml(e.payment_status)})</span>
                  </div>
                `
                    )
                    .join("")
                : `<div class="empty-state-box">No session enrollments yet.</div>`
            }
          </div>
        </section>

        <section class="panel">
          <div class="panel-head">
            <h2>My Attendance Log (${attendance.length})</h2>
          </div>
          <div class="stack-list">
            ${
              attendance.length
                ? attendance
                    .map(
                      (a) => `
                  <div class="stack-item">
                    <strong>${escapeHtml(a.attendance_date)} &middot; ${escapeHtml(a.sport_name)}</strong>
                    <span><span class="badge ${statusBadgeClass(a.status)}">${escapeHtml(a.status)}</span> ${a.check_in_time ? `&middot; In: ${escapeHtml(a.check_in_time)}` : ""} ${a.remarks ? `&middot; ${escapeHtml(a.remarks)}` : ""}</span>
                  </div>
                `
                    )
                    .join("")
                : `<div class="empty-state-box">No attendance records logged yet.</div>`
            }
          </div>
        </section>

        <section class="panel">
          <div class="panel-head">
            <h2>My Tournaments (${tournamentRegistrations.length})</h2>
          </div>
          <div class="stack-list">
            ${
              tournamentRegistrations.length
                ? tournamentRegistrations
                    .map(
                      (t) => `
                  <div class="stack-item">
                    <strong>${escapeHtml(t.tournament_name)} (${escapeHtml(t.sport_name)})</strong>
                    <span>Team: ${escapeHtml(t.team_name || "Solo")} &middot; ${escapeHtml(t.venue)} &middot; ${escapeHtml(t.result || "Scheduled")}</span>
                  </div>
                `
                    )
                    .join("")
                : `<div class="empty-state-box">No tournament registrations yet.</div>`
            }
          </div>
        </section>
      </div>
    `;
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

    if (user.is_admin === false) {
      els.dashShell?.classList.add("is-member-portal");
      els.resetSeedBtn?.classList.add("hidden");
      setDashLoading(true, "");
      try {
        state.memberDashboard = await clubService.getMyMemberDashboard(user.member_id);
        setDashLoading(false, "");
        renderMemberPortal();
      } catch (err) {
        if (err.code === "UNAUTHORIZED") return;
        setDashLoading(false, err.message || "Unable to load your member portal.");
      }
      return;
    }

    els.dashShell?.classList.remove("is-member-portal");
    els.tabMemberPortal?.classList.add("hidden");
    els.resetSeedBtn?.classList.toggle("hidden", !isSeed);

    setDashLoading(true, "");

    try {
      state.dashboard = await clubService.getDashboard();
      Object.values(state.dashboard?.schema || {}).forEach((tableDef) => {
        if (tableDef && !Array.isArray(tableDef.fields)) tableDef.fields = [];
      });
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

  const NAV_ICON_PATHS = {
    overview: '<rect x="3" y="3" width="7" height="7" rx="1"></rect><rect x="14" y="3" width="7" height="7" rx="1"></rect><rect x="14" y="14" width="7" height="7" rx="1"></rect><rect x="3" y="14" width="7" height="7" rx="1"></rect>',
    Member: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path>',
    Staff: '<rect x="2" y="7" width="20" height="14" rx="2"></rect><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"></path>',
    Coach: '<circle cx="12" cy="8" r="4"></circle><path d="M6 20v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"></path>',
    Sport: '<circle cx="12" cy="12" r="9"></circle><path d="M3.6 9h16.8"></path><path d="M3.6 15h16.8"></path>',
    Membership: '<rect x="2" y="5" width="20" height="14" rx="2"></rect><line x1="2" y1="10" x2="22" y2="10"></line>',
    Member_Membership: '<path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="8.5" cy="7" r="4"></circle><polyline points="17 11 19 13 23 9"></polyline>',
    Facility: '<path d="M3 21h18"></path><path d="M5 21V7l7-4 7 4v14"></path>',
    Equipment: '<path d="M6.5 6.5l11 11"></path><path d="M21 21l-1-1"></path><path d="M3 3l1 1"></path><path d="M18 22l4-4"></path><path d="M2 6l4-4"></path>',
    Training_Session: '<circle cx="12" cy="12" r="9"></circle><polyline points="12 7 12 12 15 15"></polyline>',
    Session_Enrollment: '<path d="M9 11l3 3L22 4"></path><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path>',
    Attendance: '<rect x="3" y="4" width="18" height="18" rx="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><polyline points="9 15 11 17 15 13"></polyline>',
    Payment: '<line x1="12" y1="1" x2="12" y2="23"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path>',
    Tournament: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"></path><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"></path><path d="M4 22h16"></path><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"></path><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"></path><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"></path>',
    Tournament_Registration: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="9" y1="15" x2="15" y2="15"></line>',
  };

  function getNavIcon(key) {
    const paths = NAV_ICON_PATHS[key] || NAV_ICON_PATHS.overview;
    return `<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
  }

  function syncSidebarToggleA11y() {
    const collapsed = Boolean(els.dashShell?.classList.contains("is-sidebar-collapsed"));
    if (els.dashSidebarDotsBtn) {
      els.dashSidebarDotsBtn.setAttribute("aria-expanded", String(!collapsed));
      els.dashSidebarDotsBtn.setAttribute(
        "aria-label",
        collapsed ? "Expand sidebar menu" : "Collapse sidebar to symbols"
      );
    }
  }

  function toggleDashSidebarCollapsed() {
    if (!els.dashShell) return;
    els.dashShell.classList.toggle("is-sidebar-collapsed");
    syncSidebarToggleA11y();
  }

  function openDashDrawer() {
    if (window.innerWidth <= 980) {
      els.dashShell?.classList.remove("is-sidebar-collapsed");
      syncSidebarToggleA11y();
    }
    els.dashSidebar?.classList.add("is-open");
    els.dashSidebarBackdrop?.classList.remove("hidden");
    els.dashMenuBtn?.setAttribute("aria-expanded", "true");
  }

  function closeDashDrawer() {
    els.dashSidebar?.classList.remove("is-open");
    els.dashSidebarBackdrop?.classList.add("hidden");
    els.dashMenuBtn?.setAttribute("aria-expanded", "false");
  }

  function renderSidebarNav() {
    if (!state.dashboard) return;
    const { schema, tables } = state.dashboard;

    const parts = [
      `<div class="nav-band">
        <button class="dash-nav-item is-top-band ${state.activeMode === "overview" ? "active" : ""}" data-nav-mode="overview" type="button" title="DASHBOARD (Home)" aria-label="DASHBOARD (Home)">
          <span class="nav-item-main">${getNavIcon("overview")}<span>DASHBOARD</span></span>
          <span class="nav-count">Home</span>
        </button>
      </div>`,
    ];

    for (const group of GROUP_ORDER) {
      const items = [];
      for (const [tableName, def] of Object.entries(schema)) {
        if (def.group !== group) continue;
        const count = tables[tableName]?.length ?? 0;
        const isActive = state.activeMode === "table" && state.activeTable === tableName;
        items.push(`
          <button class="dash-nav-item ${isActive ? "active" : ""}" data-nav-table="${escapeHtml(tableName)}" type="button" title="${escapeHtml(def.label)} (${count})" aria-label="${escapeHtml(def.label)} (${count})">
            <span class="nav-item-main">${getNavIcon(tableName)}<span>${escapeHtml(def.label)}</span></span>
            <span class="nav-count">${count}</span>
          </button>
        `);
      }
      parts.push(`
        <div class="nav-band">
          <div class="nav-band-header">${escapeHtml(group)}</div>
          ${items.join("")}
        </div>
      `);
    }

    els.dashNav.innerHTML = parts.join("");
  }

  function switchDashView(mode, tableName = null) {
    state.activeMode = mode;
    state.activeTable = tableName;
    state.showTimetable = false;
    els.tableSearch.value = "";
    els.tableFilterSelect.value = "ALL";
    closeDashDrawer();
    renderSidebarNav();
    renderCurrentDashView();
  }

  function renderCurrentDashView() {
    if (!state.dashboard) return;

    els.tabOverview.classList.toggle("hidden", state.activeMode !== "overview");
    els.tabTable.classList.toggle("hidden", state.activeMode !== "table");

    if (state.activeMode === "overview" || !state.activeTable) {
      els.dashPageTitle.textContent = "ADMINISTRATION OVERVIEW";
      els.dashPageSubtitle.textContent = "Unified control across all club operations";
      els.dashTablePill.classList.add("hidden");
      renderOverview();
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
    const paidSum = Number(metrics.paidRevenue || 0);
    const pendingSum = (tables.Payment || [])
      .filter((p) => p.payment_status !== "Paid")
      .reduce((sum, p) => sum + Number(p.amount || 0), 0);
    const totalBilled = paidSum + pendingSum;
    const collectionPct = totalBilled > 0 ? Math.round((paidSum / totalBilled) * 100) : 100;

    const kpis = [
      { label: "Total Club Members", value: metrics.totalMembers || 0, foot: `${metrics.activeSubscriptions || 0} active subscriptions`, table: "Member" },
      { label: "Staff & Coaches", value: metrics.totalStaffAndCoaches || 0, foot: `${metrics.totalCoaches || 0} specialized coaches`, table: "Coach" },
      { label: "Paid Revenue", value: `₹${paidSum.toLocaleString()}`, foot: `${collectionPct}% collected · ${metrics.pendingPayments || 0} pending`, table: "Payment", progress: collectionPct },
      { label: "Training Sessions", value: metrics.totalSessions || 0, foot: `${metrics.presentAttendance || 0}/${metrics.totalAttendance || 0} attendance present`, table: "Training_Session" },
      { label: "Facilities & Gear", value: `${metrics.totalFacilities || 0} Venues`, foot: `${metrics.totalEquipmentUnits || 0} total equipment units`, table: "Equipment" },
      { label: "Active Tournaments", value: metrics.totalTournaments || 0, foot: `${tables.Tournament_Registration?.length || 0} team/player entries`, table: "Tournament" },
    ];

    els.overviewKpis.innerHTML = kpis
      .map(
        (k) => `
        <button class="kpi-card" data-jump-table="${escapeHtml(k.table)}" type="button">
          <div class="kpi-head-row">
            <span class="kpi-label">${escapeHtml(k.label)}</span>
            <span class="kpi-icon">${getNavIcon(k.table)}</span>
          </div>
          <strong class="kpi-value">${escapeHtml(k.value)}</strong>
          <span class="kpi-foot">${escapeHtml(k.foot)}</span>
          ${typeof k.progress === "number" ? `<div class="kpi-progress-track" aria-hidden="true"><div class="kpi-progress-fill" style="width: ${k.progress}%"></div></div>` : ""}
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
                <img src="${escapeHtml(getSportImage(sp.sport_name, "venue"))}" alt="${escapeHtml(sp.sport_name)}" loading="lazy" />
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
    return (def?.fields || []).find((f) => ["status", "payment_status", "category", "gender", "equipment_condition"].includes(f.name));
  }

  function setupTableFilter() {
    const def = state.dashboard?.schema?.[state.activeTable];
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
            <img class="sport-inline-thumb" src="${escapeHtml(getSportImage(val, "inset"))}" alt="${escapeHtml(val)}" />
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

  function showModalPanel(panelEl) {
    els.modalBackdrop.classList.remove("hidden");
    [
      els.recordModal,
      els.confirmModal,
      els.receiptModal,
      els.rollcallModal,
      els.memberProfileModal,
      els.trialModal,
    ].forEach((m) => {
      m?.classList.toggle("hidden", m !== panelEl);
    });
  }

  function closeModal() {
    els.modalBackdrop.classList.add("hidden");
    els.recordFormError.classList.add("hidden");
    els.rollcallError.classList.add("hidden");
    els.trialFormError?.classList.add("hidden");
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

  function openReceiptModal(paymentId, customMember = null, customPayment = null) {
    const payment = customPayment || (state.dashboard?.tables?.Payment || []).find((p) => p.payment_id === paymentId);
    if (!payment) return;
    const member = customMember || (state.dashboard?.tables?.Member || []).find((m) => m.member_id === payment.member_id);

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

  [els.landingLoginBtn, els.heroLoginBtn, els.footerLoginBtn, els.hudLoginBtn, els.tourneyLoginBtn].forEach((btn) => {
    btn?.addEventListener("click", () => {
      showLoginError("");
      navigate("/login");
    });
  });

  function openTrialModal() {
    els.trialForm?.reset();
    els.trialFormError?.classList.add("hidden");
    els.trialConfirmBox?.classList.add("hidden");
    showModalPanel(els.trialModal);
  }

  els.openTrialBtn?.addEventListener("click", openTrialModal);
  els.membershipTrialBtn?.addEventListener("click", openTrialModal);
  els.footerTrialBtn?.addEventListener("click", openTrialModal);

  els.trialForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    els.trialFormError?.classList.add("hidden");
    els.trialConfirmBox?.classList.add("hidden");

    const name = els.trialName?.value.trim() || "";
    const phone = els.trialPhone?.value.trim() || "";
    const sport = els.trialSport?.value || "Tennis";
    const slot = els.trialSlot?.value || "Evening";

    if (name.length < 2) {
      els.trialFormError.textContent = "Please enter your full name (at least 2 characters).";
      els.trialFormError.classList.remove("hidden");
      return;
    }
    if (!/^\d{10}$/.test(phone)) {
      els.trialFormError.textContent = "Please enter a valid 10-digit mobile number.";
      els.trialFormError.classList.remove("hidden");
      return;
    }

    const refCode = `TRIAL-${String(Math.floor(1000 + Math.random() * 9000))}`;
    els.trialConfirmBox.innerHTML = `<strong>Pass Request Confirmed (${escapeHtml(refCode)})</strong><br />We reserved a ${escapeHtml(sport)} trial walkthrough for <strong>${escapeHtml(name)}</strong> (${escapeHtml(slot)}). Front desk will call ${escapeHtml(phone)}.`;
    els.trialConfirmBox.classList.remove("hidden");
    showToast(`Trial request ${refCode} ready for ${name}`);
  });

  els.publicScheduleFilters?.addEventListener("click", (e) => {
    const pill = e.target.closest("[data-schedule-sport]");
    if (!pill) return;
    publicScheduleSport = pill.dataset.scheduleSport || "ALL";
    els.publicScheduleFilters.querySelectorAll(".schedule-pill").forEach((btn) => {
      const active = btn === pill;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
    });
    renderPublicSchedule();
  });

  document.querySelectorAll(".faq-trigger").forEach((trigger) => {
    trigger.addEventListener("click", () => {
      const item = trigger.closest(".faq-item");
      const willOpen = !item.classList.contains("is-open");
      document.querySelectorAll(".faq-item.is-open").forEach((openItem) => {
        openItem.classList.remove("is-open");
        openItem.querySelector(".faq-trigger")?.setAttribute("aria-expanded", "false");
      });
      if (willOpen) {
        item.classList.add("is-open");
        trigger.setAttribute("aria-expanded", "true");
      }
    });
  });

  els.landingView?.addEventListener("click", (e) => {
    if (e.target.closest(".venue-carousel-footer")) return;
    const target = e.target.closest("[data-go-login='true']");
    if (!target) return;
    showLoginError("");
    navigate("/login");
  });

  els.landingView?.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const target = e.target.closest("[data-go-login='true']");
    if (!target) return;
    e.preventDefault();
    showLoginError("");
    navigate("/login");
  });

  els.notfoundHomeBtn?.addEventListener("click", () => navigate("/"));
  els.notfoundBackBtn?.addEventListener("click", () => {
    if (window.history.length > 1) {
      window.history.back();
    } else {
      navigate("/");
    }
  });

  els.toastClose?.addEventListener("click", () => {
    els.toast.classList.add("hidden");
    clearTimeout(showToast._timer);
  });

  syncSidebarToggleA11y();
  els.dashSidebarDotsBtn?.addEventListener("click", toggleDashSidebarCollapsed);
  els.dashMenuBtn?.addEventListener("click", openDashDrawer);
  els.dashSidebarClose?.addEventListener("click", closeDashDrawer);
  els.dashSidebarBackdrop?.addEventListener("click", closeDashDrawer);

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeDashDrawer();
      if (!els.modalBackdrop.classList.contains("hidden")) closeModal();
    }
  });

  els.togglePasswordBtn?.addEventListener("click", () => {
    const isPassword = els.loginPassword.type === "password";
    els.loginPassword.type = isPassword ? "text" : "password";
    els.togglePasswordBtn.textContent = isPassword ? "Hide" : "Show";
    els.togglePasswordBtn.setAttribute("aria-label", isPassword ? "Hide password" : "Show password");
  });

  const updateCapsLockState = (e) => {
    if (!els.capsLockHint || typeof e.getModifierState !== "function") return;
    els.capsLockHint.classList.toggle("hidden", !e.getModifierState("CapsLock"));
  };
  els.loginPassword?.addEventListener("keyup", updateCapsLockState);
  els.loginPassword?.addEventListener("keydown", updateCapsLockState);

  [els.loginEmail, els.loginPassword].forEach((inputEl) => {
    inputEl?.addEventListener("input", () => inputEl.classList.remove("is-invalid"));
  });

  els.loginForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    showLoginError("");
    els.loginEmail?.classList.remove("is-invalid");
    els.loginPassword?.classList.remove("is-invalid");

    const email = els.loginEmail.value.trim();
    const password = els.loginPassword.value;

    if (!email || !password) {
      if (!email) els.loginEmail?.classList.add("is-invalid");
      if (!password) els.loginPassword?.classList.add("is-invalid");
      showLoginError("Please enter both email address and password.");
      if (els.loginCard) {
        els.loginCard.classList.remove("is-shake");
        void els.loginCard.offsetWidth;
        els.loginCard.classList.add("is-shake");
      }
      return;
    }

    els.loginSubmitBtn.disabled = true;
    els.loginSubmitBtn.textContent = "Signing in...";

    try {
      const session = await authService.login(email, password, els.rememberMe.checked);
      state.session = session;
      state.dashboard = null;
      state.memberDashboard = null;
      showToast(`Welcome, ${session.user.name} (${session.user.role})`);
      state.activeMode = "overview";
      state.activeTable = null;
      navigate("/dashboard");
    } catch (err) {
      els.loginPassword?.classList.add("is-invalid");
      showLoginError(err.message);
      if (els.loginCard) {
        els.loginCard.classList.remove("is-shake");
        void els.loginCard.offsetWidth;
        els.loginCard.classList.add("is-shake");
      }
    } finally {
      els.loginSubmitBtn.disabled = false;
      els.loginSubmitBtn.textContent = "Login";
    }
  });

  els.dashLogoutBtn?.addEventListener("click", async () => {
    await authService.logout();
    state.session = null;
    state.dashboard = null;
    state.memberDashboard = null;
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
    if (e.target.closest("#member-self-edit-btn")) {
      openSelfProfileModal("edit");
      return;
    }

    if (e.target.closest("#member-complete-profile-btn")) {
      openSelfProfileModal("complete");
      return;
    }

    const memberReceiptBtn = e.target.closest("[data-member-receipt-id]");
    if (memberReceiptBtn && state.memberDashboard) {
      const payId = Number(memberReceiptBtn.dataset.memberReceiptId);
      const payment = (state.memberDashboard.payments || []).find((p) => p.payment_id === payId);
      if (payment) {
        openReceiptModal(payId, state.memberDashboard.member, payment);
      }
      return;
    }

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

    if (state.modalMode === "self-edit" || state.modalMode === "self-complete") {
      const selfPayload = {
        name: document.getElementById("field-name")?.value.trim() || "",
        age: Number(document.getElementById("field-age")?.value || 0),
        gender: document.getElementById("field-gender")?.value || "Male",
        phone: document.getElementById("field-phone")?.value.trim() || "",
        address: document.getElementById("field-address")?.value.trim() || "",
      };
      try {
        const res =
          state.modalMode === "self-complete"
            ? await clubService.completeMyGoogleMemberProfile(selfPayload)
            : await clubService.updateMyMemberProfile(state.session?.user?.member_id, selfPayload);
        if (res?.user) {
          state.session = { ...state.session, user: res.user };
        }
        closeModal();
        await loadDashboard();
        showToast("Your member profile has been saved.");
      } catch (err) {
        els.recordFormError.textContent = err.message;
        els.recordFormError.classList.remove("hidden");
      }
      return;
    }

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
