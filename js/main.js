"use strict";

(function () {
  function hidePageLoader() {
    var pageLoading = document.querySelector(".page-loading");
    if (!pageLoading) return;
    pageLoading.classList.add("hide");
    setTimeout(function () {
      pageLoading.style.display = "none";
    }, 600);
  }

  window.addEventListener("load", hidePageLoader);

  function getSavedTheme() {
    var theme =
      localStorage.getItem("AluguelOK_WebTheme") ||
      localStorage.getItem("Inazuma_WebTheme");
    if (theme !== "light" && theme !== "dark") {
      theme = "light";
    }
    localStorage.setItem("AluguelOK_WebTheme", theme);
    return theme;
  }

  function setIconButton(btn, iconClass) {
    if (!btn) return;
    var icon = document.createElement("i");
    icon.className = iconClass;
    icon.setAttribute("aria-hidden", "true");
    btn.replaceChildren(icon);
  }

  function applyTheme(theme) {
    var html = document.documentElement;
    var webThemeBtn = document.querySelector("[data-web-trigger=web-theme]");
    html.dataset.webTheme = theme;
    if (webThemeBtn) {
      setIconButton(webThemeBtn, theme === "dark" ? "lni lni-sun" : "lni lni-night");
    }
  }

  function initConsentBanner() {
    try {
      if (window.location && window.location.protocol === "file:") return;
      var saved = localStorage.getItem("AluguelOK_WebConsentGiven");
      if (saved === "true" || saved === "false") return;
      if (document.getElementById("aluguelok-consent-banner")) return;

      var wrap = document.createElement("aside");
      wrap.id = "aluguelok-consent-banner";
      wrap.setAttribute("role", "dialog");
      wrap.setAttribute("aria-label", "Preferências de privacidade e cookies");
      wrap.className = "fixed bottom-4 right-4 left-4 sm:left-auto z-50 max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md p-4 shadow-2xl text-xs text-slate-600 dark:text-slate-300";

      var title = document.createElement("p");
      title.className = "font-bold text-slate-900 dark:text-white mb-1";
      title.textContent = "Privacidade e Cookies";

      var desc = document.createElement("p");
      desc.className = "leading-relaxed mb-3";
      desc.appendChild(document.createTextNode("Usamos cookies essenciais e, com seu aceite em produção, métricas de usabilidade (Microsoft Clarity com mascaramento de dados). Leia nossos "));

      var policyLink = document.createElement("a");
      var policyHref = (window.AluguelOKAB && typeof window.AluguelOKAB.buildAppUrl === "function")
        ? window.AluguelOKAB.buildAppUrl("Policy", window.AluguelOKAB.getVariant ? window.AluguelOKAB.getVariant() : "", "consent_banner")
        : "https://app.aluguelok.com.br/Policy";
      policyLink.href = policyHref;
      policyLink.target = "_blank";
      policyLink.rel = "noopener noreferrer";
      policyLink.className = "font-semibold text-primary underline";
      policyLink.textContent = "Termos e Privacidade";
      desc.appendChild(policyLink);
      desc.appendChild(document.createTextNode("."));

      var actions = document.createElement("div");
      actions.className = "flex items-center justify-end gap-2";

      var rejectBtn = document.createElement("button");
      rejectBtn.type = "button";
      rejectBtn.className = "rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition";
      rejectBtn.textContent = "Recusar";
      rejectBtn.addEventListener("click", function () {
        try { localStorage.setItem("AluguelOK_WebConsentGiven", "false"); } catch (e) {}
        wrap.remove();
      });

      var acceptBtn = document.createElement("button");
      acceptBtn.type = "button";
      acceptBtn.className = "rounded-lg bg-primary px-3.5 py-1.5 font-bold text-white hover:bg-primary-light-10 transition";
      acceptBtn.textContent = "Aceitar";
      acceptBtn.addEventListener("click", function () {
        try { localStorage.setItem("AluguelOK_WebConsentGiven", "true"); } catch (e) {}
        wrap.remove();
        if (typeof window.__loadWebClarityIfConsented === "function") {
          window.__loadWebClarityIfConsented();
        }
      });

      actions.appendChild(rejectBtn);
      actions.appendChild(acceptBtn);
      wrap.appendChild(title);
      wrap.appendChild(desc);
      wrap.appendChild(actions);
      document.body.appendChild(wrap);
    } catch (e) {}
  }

  function initUI() {
    var navbar = document.querySelector(".ic-navbar");
    var navbarToggler = navbar
      ? navbar.querySelector("[data-web-toggle=navbar-collapse]")
      : null;

    function toggleNavbarMenu(state) {
      if (!navbar || !navbarToggler) return;
      if (state === true) {
        navbar.classList.add("menu-show");
        navbarToggler.setAttribute("aria-expanded", "true");
        setIconButton(navbarToggler, "lni lni-close");
      } else if (state === false) {
        navbar.classList.remove("menu-show");
        navbarToggler.setAttribute("aria-expanded", "false");
        setIconButton(navbarToggler, "lni lni-menu");
      } else {
        toggleNavbarMenu(!navbar.classList.contains("menu-show"));
      }
    }

    if (!document.documentElement.dataset.aluguelokUiClickBound) {
      document.documentElement.dataset.aluguelokUiClickBound = "true";
      document.addEventListener("click", function (e) {
        var currentNavbar = document.querySelector(".ic-navbar");
        var currentToggler = currentNavbar
          ? currentNavbar.querySelector("[data-web-toggle=navbar-collapse]")
          : null;
        if (!currentToggler) return;

        if (currentToggler.contains(e.target)) {
          toggleNavbarMenu();
        } else if (!e.target.closest("#navbarMenu")) {
          toggleNavbarMenu(false);
        }
      });
    }

    function updateStickyNavbar() {
      var currentNavbar = document.querySelector(".ic-navbar");
      if (!currentNavbar) return;
      if (window.scrollY >= 72) {
        currentNavbar.classList.add("sticky");
      } else {
        currentNavbar.classList.remove("sticky");
      }
    }

    function updateScrollTopButton() {
      var st = document.querySelector("[data-web-trigger=scroll-top]");
      if (!st) return;
      if (
        document.body.scrollTop > 50 ||
        document.documentElement.scrollTop > 50
      ) {
        st.classList.remove("is-hided");
      } else {
        st.classList.add("is-hided");
      }
    }

    function runScrollspy() {
      var links = document.querySelectorAll(".ic-page-scroll");
      if (!links.length) return;
      var scrollpos =
        window.pageYOffset ||
        document.documentElement.scrollTop ||
        document.body.scrollTop;
      var topminus = scrollpos + 88;

      links.forEach(function (currentLink) {
        var dataTarget = currentLink.getAttribute("href");
        if (!dataTarget || dataTarget.charAt(0) !== "#") return;
        var targetElement = document.querySelector(dataTarget);
        if (!targetElement) return;

        if (
          targetElement.offsetTop <= topminus &&
          targetElement.offsetTop + targetElement.offsetHeight > topminus
        ) {
          links.forEach(function (l) {
            l.classList.remove("active");
          });
          currentLink.classList.add("active");
        } else {
          currentLink.classList.remove("active");
        }
      });
    }

    if (!document.documentElement.dataset.aluguelokScrollBound) {
      document.documentElement.dataset.aluguelokScrollBound = "true";
      window.addEventListener("scroll", function () {
        updateStickyNavbar();
        updateScrollTopButton();
        runScrollspy();
      });
    }

    updateStickyNavbar();
    updateScrollTopButton();

    // Web theme
    applyTheme(getSavedTheme());
    var webTheme = document.querySelector("[data-web-trigger=web-theme]");
    if (webTheme && !webTheme.dataset.themeBound) {
      webTheme.dataset.themeBound = "true";
      webTheme.addEventListener("click", function () {
        var nextTheme = getSavedTheme() === "dark" ? "light" : "dark";
        localStorage.setItem("AluguelOK_WebTheme", nextTheme);
        applyTheme(nextTheme);
      });
    }

    // Menu smooth scroll
    var pageLinks = document.querySelectorAll(".ic-page-scroll");
    pageLinks.forEach(function (link) {
      if (link.dataset.scrollBound) return;
      link.dataset.scrollBound = "true";
      link.addEventListener("click", function (e) {
        var href = link.getAttribute("href");
        if (!href || href.charAt(0) !== "#") return;
        var targetElement = document.querySelector(href);
        if (targetElement) {
          e.preventDefault();
          targetElement.scrollIntoView({ behavior: "smooth" });
        }
        toggleNavbarMenu(false);
      });
    });

    // Scroll to top click
    var stBtn = document.querySelector("[data-web-trigger=scroll-top]");
    if (stBtn && !stBtn.dataset.stBound) {
      stBtn.dataset.stBound = "true";
      stBtn.addEventListener("click", function () {
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    }

    initConsentBanner();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initUI);
  } else {
    initUI();
  }

  window.AluguelOKUI = {
    init: initUI,
    hideLoader: hidePageLoader,
  };
})();
