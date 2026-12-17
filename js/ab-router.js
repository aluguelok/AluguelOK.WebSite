"use strict";

(function () {
  // =========================================================================
  // CONFIGURAÇÃO CENTRAL DA INTEGRAÇÃO COM O APP (AluguelOK.App)
  // =========================================================================
  var _hostname = ((window.location && window.location.hostname) || "").toLowerCase();
  var isSubdomainLocalhost = /\.(localhost|local)$/i.test(_hostname);
  var isLocal =
    window.location.protocol === "file:" ||
    _hostname === "localhost" ||
    _hostname === "127.0.0.1" ||
    /^(0\.0\.0\.0|::1|\[::1\]|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/i.test(_hostname) ||
    isSubdomainLocalhost;

  var _scriptSrc =
    (document.currentScript && document.currentScript.src) || "";

  var CONFIG = {
    // Em produção, todos os CTAs apontam diretamente para o AluguelOK.App.
    PRE_LAUNCH_MODE: false,
    LAUNCHING_SOON_FILE: "em-breve.html",
    APP_BASE_URL: isSubdomainLocalhost
      ? "https://aluguelok-app.localhost"
      : isLocal
        ? "https://localhost:7263"
        : "https://app.aluguelok.com.br",
    API_BASE_URL: isSubdomainLocalhost
      ? "https://aluguelok-api.localhost"
      : isLocal
        ? "https://localhost:7262"
        : "https://api.aluguelok.com.br",
    WEBSITE_BASE_URL:
      isLocal && window.location && window.location.origin && window.location.origin !== "null"
        ? window.location.origin
        : "https://aluguelok.com.br",
    ASSIGN_TIMEOUT_MS: 550,
    STORAGE_KEY: "aluguelok_ab_variant",
    VARIANTS: ["A", "B", "C"],
    VARIANT_PATHS: {
      A: "./lp/a.html",
      B: "./lp/b.html",
      C: "./lp/c.html",
    },
  };

  var _assignmentSource = "unknown";

  function normalizeVariant(val) {
    if (!val) return null;
    var upper = String(val).trim().toUpperCase();
    return CONFIG.VARIANTS.indexOf(upper) !== -1 ? upper : null;
  }

  function getCookie(name) {
    try {
      var prefix = name + "=";
      var parts = (document.cookie || "").split(";");
      for (var i = 0; i < parts.length; i++) {
        var c = parts[i].trim();
        if (c.indexOf(prefix) === 0) {
          return decodeURIComponent(c.slice(prefix.length));
        }
      }
    } catch (e) {}
    return null;
  }

  function getQueryParam(name) {
    try {
      return new URLSearchParams(window.location.search).get(name);
    } catch (e) {
      return null;
    }
  }

  function persistAssignedVariant(variant) {
    try {
      localStorage.setItem(CONFIG.STORAGE_KEY, variant);
    } catch (e) {}
    try {
      document.cookie =
        "aluguelok_ab=" +
        variant +
        "; path=/; max-age=2592000; SameSite=Lax";
    } catch (e) {}
  }

  function randomFallbackVariant() {
    var randomIndex = Math.floor(Math.random() * CONFIG.VARIANTS.length);
    try {
      if (window.crypto && window.crypto.getRandomValues) {
        var arr = new Uint32Array(1);
        window.crypto.getRandomValues(arr);
        randomIndex = arr[0] % CONFIG.VARIANTS.length;
      }
    } catch (e) {}
    return CONFIG.VARIANTS[randomIndex];
  }

  function resolveStoredOrForcedVariant() {
    var reset = getQueryParam("reset_ab");
    if (reset === "1") {
      try {
        localStorage.removeItem(CONFIG.STORAGE_KEY);
      } catch (e) {}
      try {
        document.cookie = "aluguelok_ab=; path=/; max-age=0; SameSite=Lax";
      } catch (e) {}
    }

    var forced =
      normalizeVariant(getQueryParam("lp")) ||
      normalizeVariant(getQueryParam("variant"));
    if (forced) {
      _assignmentSource = "query";
      persistAssignedVariant(forced);
      return forced;
    }

    var stored = null;
    try {
      stored = normalizeVariant(localStorage.getItem(CONFIG.STORAGE_KEY));
    } catch (e) {}

    if (!stored) {
      stored = normalizeVariant(getCookie("aluguelok_ab"));
    }

    if (stored) {
      _assignmentSource = "stored";
    }
    return stored;
  }

  function resolveVariant() {
    var existing = resolveStoredOrForcedVariant();
    if (existing) return existing;

    _assignmentSource = "random";
    var assigned = randomFallbackVariant();
    persistAssignedVariant(assigned);
    return assigned;
  }

  async function resolveVariantProportionalAsync() {
    try {
      var existing = resolveStoredOrForcedVariant();
      if (existing) return existing;

      var assigned = null;
      var canFetch =
        window.location.protocol !== "file:" && typeof fetch === "function";

      if (canFetch) {
        var controller =
          typeof AbortController === "function" ? new AbortController() : null;
        var timerId = controller
          ? setTimeout(function () {
              controller.abort();
            }, CONFIG.ASSIGN_TIMEOUT_MS)
          : null;

        try {
          var res = await fetch(CONFIG.API_BASE_URL + "/api/v1/ab/assign", {
            method: "GET",
            mode: "cors",
            cache: "no-store",
            signal: controller ? controller.signal : undefined,
          });
          if (res && res.ok) {
            var data = await res.json();
            assigned = normalizeVariant(data && data.variant);
            if (assigned) {
              _assignmentSource = "api";
            }
          }
        } catch (e) {
          // Fallback automático abaixo caso API esteja indisponível, sem CORS ou com timeout
        } finally {
          if (timerId !== null) clearTimeout(timerId);
        }
      }

      if (!assigned) {
        assigned = randomFallbackVariant();
        _assignmentSource = "random";
      }

      persistAssignedVariant(assigned);
      return assigned;
    } catch (e) {
      var emergency = randomFallbackVariant();
      _assignmentSource = "random";
      persistAssignedVariant(emergency);
      return emergency;
    }
  }

  function profileCode(profile) {
    if (!profile) return "G";
    var p = String(profile).toLowerCase();
    if (p.indexOf("inq") === 0 || p.indexOf("ten") === 0) return "I";
    if (p.indexOf("prop") === 0 || p.indexOf("land") === 0 || p.indexOf("own") === 0) return "P";
    return "G";
  }

  function getLaunchingSoonBaseUrl() {
    if (_scriptSrc) {
      try {
        return new URL("../" + CONFIG.LAUNCHING_SOON_FILE, _scriptSrc).href;
      } catch (e) {}
    }
    var path = window.location.pathname || "/";
    if (/\/(artigos|ferramentas|lp)\//i.test(path)) {
      return "../" + CONFIG.LAUNCHING_SOON_FILE;
    }
    return "./" + CONFIG.LAUNCHING_SOON_FILE;
  }

  function buildAppUrl(profile, variant, cta) {
    var params = new URLSearchParams();
    if (variant) params.set("lp", variant);
    if (cta) params.set("c", cta);

    var base = CONFIG.APP_BASE_URL.replace(/\/+$/, "");
    var query = params.toString();
    var suffix = query ? "?" + query : "";

    // Termos/Privacidade e Central de Ajuda apontam sempre para as versões oficiais do App
    if (profile === "Policy") {
      return base + "/Policy" + suffix;
    }
    if (profile === "Help") {
      return base + "/Help" + suffix;
    }

    if (CONFIG.PRE_LAUNCH_MODE) {
      if (profile) params.set("p", profile);
      var soonQuery = params.toString();
      return getLaunchingSoonBaseUrl() + (soonQuery ? "?" + soonQuery : "");
    }

    if (profile === "Inquilino" || profile === "Tenant") {
      return base + "/Upload/Tenant" + suffix;
    }
    if (profile === "Proprietario" || profile === "Landlord") {
      return base + "/Upload/Landlord" + suffix;
    }
    return base + "/" + suffix;
  }

  function stampReferrerUrl(variant, profile, cta) {
    try {
      var params = new URLSearchParams(window.location.search);
      params.set("lp", variant);
      if (profile) {
        params.set("p", profileCode(profile));
      }
      if (cta) {
        params.set("c", String(cta).slice(0, 16));
      }
      // Mantém a URL completa abaixo de 64 chars para [Visitor].[Origin] no backend
      // Ex: https://aluguelok.com.br/?lp=A&p=I&c=hero (42 chars)
      var cleanPath = window.location.pathname;
      if (cleanPath === "/index.html") cleanPath = "/";
      var nextUrl = cleanPath + "?" + params.toString();
      window.history.replaceState(null, "", nextUrl);
    } catch (e) {}
  }

  function trackClarity(variant, eventName) {
    try {
      if (isLocal || window.location.protocol === "file:") return;
      if (typeof window.clarity === "function") {
        window.clarity("set", "ab_variant", variant);
        window.clarity("set", "ab_source", _assignmentSource);
        if (eventName) {
          window.clarity("event", eventName);
        }
      }
    } catch (e) {}
  }

  function rewriteStaticProductionLinksInLocal() {
    if (!isLocal) return;
    var appBase = CONFIG.APP_BASE_URL.replace(/\/+$/, "");
    var webBase = CONFIG.WEBSITE_BASE_URL.replace(/\/+$/, "");

    document.querySelectorAll("a[href]").forEach(function (el) {
      if (el.hasAttribute("data-cta")) return;
      var href = el.getAttribute("href");
      if (!href) return;

      if (/^https:\/\/app\.aluguelok\.com\.br/i.test(href)) {
        el.setAttribute(
          "href",
          href.replace(/^https:\/\/app\.aluguelok\.com\.br/i, appBase)
        );
      } else if (/^https:\/\/(www\.)?aluguelok\.com\.br/i.test(href)) {
        el.setAttribute(
          "href",
          href.replace(/^https:\/\/(www\.)?aluguelok\.com\.br/i, webBase)
        );
      }
    });
  }

  function bindCTAs(variant) {
    rewriteStaticProductionLinksInLocal();
    var nodes = document.querySelectorAll("[data-cta]");
    nodes.forEach(function (el) {
      var profile = el.getAttribute("data-profile") || "";
      var ctaName = el.getAttribute("data-cta") || "cta";
      var targetUrl = buildAppUrl(profile, variant, ctaName);

      if (el.tagName === "A") {
        el.setAttribute("href", targetUrl);
        el.setAttribute("referrerpolicy", "unsafe-url");
      }

      if (!el.dataset.abBound) {
        el.dataset.abBound = "true";

        var prepareOrigin = function () {
          var liveProfile = el.getAttribute("data-profile") || "";
          var liveCta = el.getAttribute("data-cta") || "cta";
          if (el.tagName === "A") {
            el.setAttribute("href", buildAppUrl(liveProfile, variant, liveCta));
          }
          stampReferrerUrl(variant, liveProfile, liveCta);
          trackClarity(
            variant,
            "lp_" + variant + "_" + liveCta + "_" + profileCode(liveProfile)
          );
        };

        el.addEventListener("pointerdown", prepareOrigin);
        el.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") prepareOrigin();
        });
        el.addEventListener("click", function (e) {
          prepareOrigin();
          if (el.tagName !== "A") {
            e.preventDefault();
            var liveProfile = el.getAttribute("data-profile") || "";
            var liveCta = el.getAttribute("data-cta") || "cta";
            window.location.href = buildAppUrl(liveProfile, variant, liveCta);
          }
        });
      }
    });
  }

  function injectDebugBarIfRequested(variant) {
    if (getQueryParam("debug") !== "1") return;
    if (document.getElementById("aluguelok-ab-debug")) return;

    var bar = document.createElement("div");
    bar.id = "aluguelok-ab-debug";
    bar.style.cssText =
      "position:fixed;bottom:16px;left:16px;z-index:99999;background:#0f172a;color:#fff;padding:8px 12px;border-radius:12px;font-size:12px;font-family:Inter,sans-serif;display:flex;align-items:center;gap:8px;box-shadow:0 10px 25px rgba(0,0,0,0.3);border:1px solid rgba(255,255,255,0.15);";
    var label = document.createElement("span");
    label.style.opacity = "0.75";
    label.textContent = "A/B (" + _assignmentSource + "):";
    bar.appendChild(label);

    ["A", "B", "C"].forEach(function (v) {
      var active = v === variant;
      var link = document.createElement("a");
      link.href = "?lp=" + v + "&debug=1";
      link.textContent = v;
      link.style.cssText =
        "padding:3px 9px;border-radius:6px;text-decoration:none;font-weight:700;" +
        (active
          ? "background:#0d6efd;color:#fff;"
          : "background:rgba(255,255,255,0.1);color:#cbd5e1;");
      bar.appendChild(link);
    });

    var resetLink = document.createElement("a");
    resetLink.href = "?reset_ab=1&debug=1";
    resetLink.textContent = "Sortear";
    resetLink.style.cssText =
      "margin-left:4px;color:#38bdf8;text-decoration:underline;";
    bar.appendChild(resetLink);
    document.body.appendChild(bar);
  }

  function runVariantScripts(container) {
    var scripts = container.querySelectorAll("script[data-variant-script]");
    scripts.forEach(function (oldScript) {
      var newScript = document.createElement("script");
      if (oldScript.src) {
        newScript.src = oldScript.src;
      } else {
        newScript.textContent = oldScript.textContent;
      }
      document.body.appendChild(newScript);
    });
  }

  function normalizeImportedPaths(rootEl) {
    if (!rootEl) return;
    rootEl.querySelectorAll("[src], [href]").forEach(function (node) {
      ["src", "href"].forEach(function (attr) {
        var val = node.getAttribute(attr);
        if (val && val.indexOf("../") === 0) {
          node.setAttribute(attr, "./" + val.slice(3));
        }
      });
    });
  }

  async function mountOrchestratedVariant(variant) {
    var path = CONFIG.VARIANT_PATHS[variant] || CONFIG.VARIANT_PATHS.A;
    stampReferrerUrl(variant, "", "");
    document.documentElement.setAttribute("data-ab-variant", variant);

    try {
      var response;
      try {
        response = await fetch(path, { cache: "no-store" });
      } catch (networkErr) {
        // Retry permitindo cache (útil com Service Worker / rede instável)
        response = await fetch(path);
      }
      if (!response.ok) throw new Error("HTTP " + response.status);
      var htmlText = await response.text();
      var doc = new DOMParser().parseFromString(htmlText, "text/html");

      // Atualiza classes do body e título
      if (doc.body && doc.body.className) {
        document.body.className = doc.body.className;
      }
      if (doc.title) {
        document.title = doc.title;
      }

      // Remove estilos anteriores de variante e injeta novos
      document
        .querySelectorAll("style[data-variant-style]")
        .forEach(function (s) {
          s.remove();
        });
      doc.querySelectorAll("style[data-variant-style]").forEach(function (s) {
        var clonedStyle = document.createElement("style");
        clonedStyle.setAttribute("data-variant-style", "true");
        clonedStyle.textContent = s.textContent;
        document.head.appendChild(clonedStyle);
      });

      // Substitui shell visual principal mantendo loader/PWA intactos
      var headerEl = doc.querySelector("header.ic-navbar");
      var mainEl = doc.querySelector("main");
      var footerEl = doc.querySelector("footer");

      var curHeader = document.querySelector("header.ic-navbar");
      var curMain = document.querySelector("main");
      var curFooter = document.querySelector("footer");

      if (headerEl && curHeader) {
        var importedHeader = document.importNode(headerEl, true);
        normalizeImportedPaths(importedHeader);
        curHeader.replaceWith(importedHeader);
      }
      if (mainEl && curMain) {
        var importedMain = document.importNode(mainEl, true);
        normalizeImportedPaths(importedMain);
        curMain.replaceWith(importedMain);
      }
      if (footerEl && curFooter) {
        var importedFooter = document.importNode(footerEl, true);
        normalizeImportedPaths(importedFooter);
        curFooter.replaceWith(importedFooter);
      }

      runVariantScripts(doc);

      if (window.AluguelOKUI && typeof window.AluguelOKUI.init === "function") {
        window.AluguelOKUI.init();
      }
      bindCTAs(variant);
      trackClarity(variant, "view_lp_" + variant);
      injectDebugBarIfRequested(variant);

      if (
        window.AluguelOKUI &&
        typeof window.AluguelOKUI.hideLoader === "function"
      ) {
        window.AluguelOKUI.hideLoader();
      }
    } catch (err) {
      // Fallback seguro quando aberto via file:// sem servidor HTTP
      if (window.location.protocol === "file:") {
        window.location.replace(path + window.location.search);
        return;
      }
      console.warn("AB fallback inline:", err);
      bindCTAs(variant);
      if (
        window.AluguelOKUI &&
        typeof window.AluguelOKUI.hideLoader === "function"
      ) {
        window.AluguelOKUI.hideLoader();
      }
    }
  }

  function unregisterLocalServiceWorker() {
    if (!isLocal) return;
    try {
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.getRegistrations().then(function (regs) {
          regs.forEach(function (reg) {
            reg.unregister();
          });
        });
      }
      if ("caches" in window) {
        caches.keys().then(function (keys) {
          keys.forEach(function (k) {
            caches.delete(k);
          });
        });
      }
    } catch (e) {}
  }

  function init() {
    unregisterLocalServiceWorker();
    var pageKind = document.querySelector('meta[name="aluguelok-page-kind"]');
    if (pageKind && pageKind.getAttribute("content") === "content") {
      // Páginas editoriais/calculadoras: preserva variante já sorteada sem consumir slot do A/B
      var existingVariant = resolveStoredOrForcedVariant() || "SITE";
      bindCTAs(existingVariant);
      return;
    }

    var metaVariant = document.querySelector('meta[name="aluguelok-variant"]');
    if (metaVariant) {
      // Execução direta de lp/a.html, lp/b.html ou lp/c.html
      var standaloneVariant =
        normalizeVariant(metaVariant.getAttribute("content")) || "A";
      document.documentElement.setAttribute(
        "data-ab-variant",
        standaloneVariant
      );
      bindCTAs(standaloneVariant);
      trackClarity(standaloneVariant, "view_lp_" + standaloneVariant);
      injectDebugBarIfRequested(standaloneVariant);
      return;
    }

    // Execução via index.html (Orquestrador A/B/C proporcional via API com fallback aleatório garantido)
    bindCTAs(resolveStoredOrForcedVariant() || "SITE");
    resolveVariantProportionalAsync()
      .then(function (assigned) {
        return mountOrchestratedVariant(assigned);
      })
      .catch(function () {
        var fallback = randomFallbackVariant();
        _assignmentSource = "random";
        persistAssignedVariant(fallback);
        return mountOrchestratedVariant(fallback);
      });
  }

  window.AluguelOKAB = {
    getConfig: function () {
      return CONFIG;
    },
    getVariant: function () {
      return (
        document.documentElement.getAttribute("data-ab-variant") ||
        resolveVariant()
      );
    },
    getSource: function () {
      return _assignmentSource;
    },
    buildAppUrl: buildAppUrl,
    bindCTAs: bindCTAs,
    stampReferrerUrl: stampReferrerUrl,
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
