(function () {
  "use strict";

  var doc = document;
  var WHATSAPP_NUMBER = "919922518537";
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var hasGSAP = typeof window.gsap !== "undefined" && typeof window.ScrollTrigger !== "undefined";
  var lenis = null;

  function $(selector, context) {
    return (context || doc).querySelector(selector);
  }

  function $$(selector, context) {
    return Array.prototype.slice.call((context || doc).querySelectorAll(selector));
  }

  function initYear() {
    var year = String(new Date().getFullYear());
    $$("[data-year]").forEach(function (el) {
      el.textContent = year;
    });
  }

  function toISODate(date) {
    var y = date.getFullYear();
    var m = String(date.getMonth() + 1).padStart(2, "0");
    var d = String(date.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + d;
  }

  function initDateBounds() {
    var dateInput = $("#appointment-date");
    if (!dateInput) return;
    dateInput.min = toISODate(new Date());
  }

  function initHeader() {
    var header = $("[data-header]");
    if (!header) return;
    var ticking = false;

    function update() {
      header.classList.toggle("is-scrolled", window.scrollY > 12);
      ticking = false;
    }

    window.addEventListener(
      "scroll",
      function () {
        if (ticking) return;
        ticking = true;
        window.requestAnimationFrame(update);
      },
      { passive: true }
    );

    update();
  }

  function initMenu() {
    var menu = $("[data-menu]");
    var openButton = $("[data-menu-open]");
    var closeButton = $("[data-menu-close]");
    if (!menu || !openButton) return;

    var lastFocus = null;
    var focusableSelector =
      'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])';

    function isOpen() {
      return menu.classList.contains("is-open");
    }

    function setOpen(open, restoreFocus) {
      if (open === isOpen()) return;
      menu.classList.toggle("is-open", open);
      menu.setAttribute("aria-hidden", open ? "false" : "true");
      if (open) {
        menu.removeAttribute("inert");
      } else {
        menu.setAttribute("inert", "");
      }
      openButton.setAttribute("aria-expanded", open ? "true" : "false");
      doc.documentElement.classList.toggle("menu-open", open);

      if (open) {
        lastFocus = doc.activeElement;
        if (lenis) lenis.stop();
        window.setTimeout(function () {
          if (closeButton) closeButton.focus();
        }, 60);
      } else {
        if (lenis) lenis.start();
        if (restoreFocus !== false && lastFocus && typeof lastFocus.focus === "function") {
          lastFocus.focus({ preventScroll: true });
        }
      }
    }

    openButton.addEventListener("click", function () {
      setOpen(true);
    });

    if (closeButton) {
      closeButton.addEventListener("click", function () {
        setOpen(false);
      });
    }

    $$("a[href]", menu).forEach(function (link) {
      link.addEventListener("click", function () {
        setOpen(false, false);
      });
    });

    doc.addEventListener("keydown", function (event) {
      if (!isOpen()) return;

      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        return;
      }

      if (event.key !== "Tab") return;

      var focusables = $$(focusableSelector, menu).filter(function (el) {
        return el.getClientRects().length > 0;
      });
      if (!focusables.length) return;

      var first = focusables[0];
      var last = focusables[focusables.length - 1];

      if (event.shiftKey && doc.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && doc.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });

    window.addEventListener("resize", function () {
      if (window.innerWidth > 1023 && isOpen()) setOpen(false, false);
    });
  }

  function initTreatmentLinks() {
    var select = $("#appointment-treatment");
    if (!select) return;

    $$(".treatment[data-treatment]").forEach(function (row) {
      row.addEventListener("click", function () {
        var treatment = row.getAttribute("data-treatment");
        if (!treatment) return;
        select.value = treatment;
        select.dispatchEvent(new Event("change", { bubbles: true }));
      });
    });
  }

  function initBookingForm() {
    var form = $("[data-booking-form]");
    if (!form) return;

    var nameInput = $("#patient-name", form);
    var phoneInput = $("#patient-phone", form);
    var dateInput = $("#appointment-date", form);
    var treatmentInput = $("#appointment-treatment", form);
    var statusEl = $("[data-form-status]", form);
    if (!nameInput || !phoneInput || !dateInput || !treatmentInput) return;

    var inputs = [nameInput, phoneInput, dateInput, treatmentInput];

    function setError(input, message) {
      var field = input.closest(".field");
      if (!field) return;
      var error = field.querySelector(".field__error");
      field.classList.add("has-error");
      input.setAttribute("aria-invalid", "true");
      if (error) {
        error.textContent = message;
        error.hidden = false;
      }
    }

    function clearError(input) {
      var field = input.closest(".field");
      if (!field) return;
      var error = field.querySelector(".field__error");
      field.classList.remove("has-error");
      input.removeAttribute("aria-invalid");
      if (error) {
        error.textContent = "";
        error.hidden = true;
      }
    }

    function digitsOf(value) {
      return value.replace(/\D/g, "");
    }

    function parseDate(value) {
      var parts = value.split("-").map(Number);
      return new Date(parts[0], parts[1] - 1, parts[2]);
    }

    function isPast(value) {
      var chosen = parseDate(value);
      var today = new Date();
      today.setHours(0, 0, 0, 0);
      return chosen < today;
    }

    function isSunday(value) {
      return parseDate(value).getDay() === 0;
    }

    function prettyDate(value) {
      return parseDate(value).toLocaleDateString("en-IN", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric"
      });
    }

    inputs.forEach(function (input) {
      input.addEventListener("input", function () {
        clearError(input);
      });
      input.addEventListener("change", function () {
        clearError(input);
      });
    });

    form.addEventListener("submit", function (event) {
      event.preventDefault();

      inputs.forEach(clearError);
      var invalid = [];

      if (nameInput.value.trim().length < 2) {
        setError(nameInput, "Please enter your full name.");
        invalid.push(nameInput);
      }

      var phone = phoneInput.value.trim();
      var digits = digitsOf(phone);
      if (!phone || digits.length < 10 || digits.length > 15 || /[^0-9+\s().-]/.test(phone)) {
        setError(phoneInput, "Please enter a valid phone number (10–15 digits).");
        invalid.push(phoneInput);
      }

      if (!dateInput.value) {
        setError(dateInput, "Please choose a preferred date.");
        invalid.push(dateInput);
      } else if (isPast(dateInput.value)) {
        setError(dateInput, "Please choose today or a future date.");
        invalid.push(dateInput);
      } else if (isSunday(dateInput.value)) {
        setError(dateInput, "The clinic is closed on Sundays — please choose another day.");
        invalid.push(dateInput);
      }

      if (!treatmentInput.value) {
        setError(treatmentInput, "Please select a treatment.");
        invalid.push(treatmentInput);
      }

      if (invalid.length) {
        if (statusEl) statusEl.textContent = "";
        invalid[0].focus();
        return;
      }

      var message = [
        "Hello Aesthetica, I would like to request an appointment.",
        "",
        "Name: " + nameInput.value.trim(),
        "Phone: " + phone,
        "Preferred date: " + prettyDate(dateInput.value),
        "Treatment: " + treatmentInput.value,
        "",
        "Please confirm availability. Thank you."
      ].join("\n");

      var url = "https://wa.me/" + WHATSAPP_NUMBER + "?text=" + encodeURIComponent(message);
      window.open(url, "_blank", "noopener,noreferrer");

      if (statusEl) {
        statusEl.textContent = "";
        var link = doc.createElement("a");
        link.href = url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = "open WhatsApp";
        statusEl.append(
          "WhatsApp should open in a new tab — press send there to complete your request. If it didn't open, ",
          link,
          "."
        );
      }
    });
  }

  function initAnchors() {
    doc.addEventListener("click", function (event) {
      if (event.defaultPrevented) return;
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

      var link = event.target.closest ? event.target.closest('a[href^="#"]') : null;
      if (!link || link.classList.contains("skip-link")) return;

      var href = link.getAttribute("href");
      if (!href || href === "#") return;

      var target = doc.getElementById(href.slice(1));
      if (!target) return;

      event.preventDefault();

      if (lenis) {
        lenis.scrollTo(target, { duration: 1.35 });
      } else if (target === doc.body || href === "#top") {
        window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
      } else {
        target.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
      }

      if (history.pushState) {
        history.pushState(null, "", href);
      }
    });
  }

  function initMotion() {
    var preloader = $("[data-preloader]");

    if (!hasGSAP || reduceMotion) {
      if (preloader) preloader.style.display = "none";
      doc.documentElement.classList.remove("is-loading");
      return;
    }

    var gsap = window.gsap;
    var ScrollTrigger = window.ScrollTrigger;
    gsap.registerPlugin(ScrollTrigger);

    doc.documentElement.classList.add("is-loading");

    lenis = new window.Lenis({
      duration: 1.15,
      easing: function (t) {
        return Math.min(1, 1.001 - Math.pow(2, -10 * t));
      }
    });

    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add(function (time) {
      lenis.raf(time * 1000);
    });
    gsap.ticker.lagSmoothing(0);

    var heroLines = $$(".hero .line__inner");
    var heroFades = $$("[data-hero-fade]");
    var heroImage = $(".hero__tooth");
    var countEl = $("[data-preloader-count]");
    var barEl = $("[data-preloader-bar]");
    var counter = { value: 0 };
    var finished = false;

    gsap.set(heroLines, { yPercent: 115 });
    gsap.set(heroFades, { opacity: 0, y: 26 });
    if (heroImage) gsap.set(heroImage, { scale: 1.08 });

    function playHero() {
      var tl = gsap.timeline({ defaults: { ease: "power3.out" } });
      if (heroImage) {
        tl.to(heroImage, { scale: 1, duration: 2.1, ease: "power2.out" }, 0);
      }
      tl.to(
        heroLines,
        { yPercent: 0, duration: 1.25, stagger: 0.09, ease: "power4.out" },
        0.1
      ).to(heroFades, { opacity: 1, y: 0, duration: 1, stagger: 0.09 }, 0.45);
    }

    function finish() {
      if (finished) return;
      finished = true;
      doc.documentElement.classList.remove("is-loading");

      if (!preloader) {
        playHero();
        return;
      }

      if (barEl) {
        gsap.to(barEl, { scaleX: 1, duration: 0.45, ease: "power2.inOut" });
      }

      var tl = gsap.timeline({
        onStart: playHero,
        onComplete: function () {
          preloader.style.display = "none";
          ScrollTrigger.refresh();
        }
      });

      tl.to(".preloader__footer, .preloader__line", { opacity: 0, duration: 0.35 }, 0)
        .to(".preloader__content", { y: -26, opacity: 0, duration: 0.5, ease: "power2.in" }, 0)
        .to(preloader, { yPercent: -100, duration: 0.95, ease: "power3.inOut" }, 0.2);
    }

    var countTween = gsap.to(counter, {
      value: 100,
      duration: 1.7,
      ease: "power2.inOut",
      onUpdate: function () {
        if (countEl) {
          countEl.textContent = String(Math.round(counter.value)).padStart(3, "0");
        }
        if (barEl) {
          barEl.style.transform = "scaleX(" + counter.value / 100 + ")";
        }
      }
    });

    var pageLoaded = new Promise(function (resolve) {
      if (doc.readyState === "complete") {
        resolve();
      } else {
        window.addEventListener("load", resolve, { once: true });
      }
    });

    var fontsReady = doc.fonts && doc.fonts.ready ? doc.fonts.ready : Promise.resolve();

    var assetsReady = Promise.race([
      Promise.all([pageLoaded, fontsReady]),
      new Promise(function (resolve) {
        window.setTimeout(resolve, 2600);
      })
    ]);

    Promise.all([assetsReady, countTween]).then(finish);
    window.setTimeout(finish, 5200);

    $$("[data-reveal]").forEach(function (el) {
      gsap.from(el, {
        opacity: 0,
        y: 26,
        duration: 1.05,
        ease: "power3.out",
        scrollTrigger: { trigger: el, start: "top 90%", once: true }
      });
    });

    $$("[data-reveal-stagger]").forEach(function (group) {
      if (!group.children.length) return;
      gsap.from(group.children, {
        opacity: 0,
        y: 24,
        duration: 0.9,
        stagger: 0.08,
        ease: "power3.out",
        scrollTrigger: { trigger: group, start: "top 88%", once: true }
      });
    });

    $$("[data-image-reveal]").forEach(function (el) {
      gsap.from(el, {
        clipPath: "inset(0% 0% 100% 0%)",
        duration: 1.4,
        ease: "power3.inOut",
        scrollTrigger: { trigger: el, start: "top 86%", once: true }
      });

      var img = el.querySelector("img");
      var canScale = img && !img.hasAttribute("data-parallax") && !el.classList.contains("plaque-wrap");
      if (canScale) {
        gsap.from(img, {
          scale: 1.12,
          duration: 1.6,
          ease: "power3.out",
          scrollTrigger: { trigger: el, start: "top 86%", once: true }
        });
      }
    });

    var mm = gsap.matchMedia();
    mm.add("(min-width: 1024px)", function () {
      $$("[data-parallax]").forEach(function (img) {
        var figure = img.closest("figure");
        var target = img.closest(".gallery__media") || img;
        gsap.fromTo(
          target,
          { yPercent: -4.5, scale: 1.14 },
          {
            yPercent: 4.5,
            scale: 1.14,
            ease: "none",
            scrollTrigger: {
              trigger: figure || img,
              start: "top bottom",
              end: "bottom top",
              scrub: 0.6
            }
          }
        );
      });
    });

    initPreview(gsap);

    if (doc.fonts && doc.fonts.ready) {
      doc.fonts.ready.then(function () {
        ScrollTrigger.refresh();
      });
    }

    window.addEventListener("load", function () {
      ScrollTrigger.refresh();
    });
  }

  function initPreview(gsap) {
    var list = $("[data-treatments]");
    var preview = $("[data-preview]");
    if (!list || !preview) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

    var img = $("[data-preview-img]", preview);
    var tag = $("[data-preview-tag]", preview);
    var rows = $$(".treatment", list);
    if (!rows.length) return;

    var activeRow = null;
    var visible = false;
    var previewW = 0;
    var previewH = 0;

    function measure() {
      previewW = preview.offsetWidth;
      previewH = preview.offsetHeight;
    }

    var xTo = gsap.quickTo(preview, "x", { duration: 0.5, ease: "power3" });
    var yTo = gsap.quickTo(preview, "y", { duration: 0.5, ease: "power3" });

    function place(clientX, clientY, immediate) {
      var pad = 20;
      var x = clientX + 36;
      if (x + previewW > window.innerWidth - pad) {
        x = clientX - previewW - 36;
      }
      x = Math.max(pad, Math.min(window.innerWidth - previewW - pad, x));

      var y = clientY - previewH / 2;
      y = Math.max(pad, Math.min(window.innerHeight - previewH - pad, y));

      if (immediate) {
        gsap.set(preview, { x: x, y: y });
      } else {
        xTo(x);
        yTo(y);
      }
    }

    function hide() {
      if (!visible) return;
      visible = false;
      activeRow = null;
      gsap.to(preview, {
        autoAlpha: 0,
        scale: 0.95,
        duration: 0.3,
        ease: "power2.out",
        overwrite: "auto"
      });
    }

    function show(row, event) {
      if (activeRow === row) return;
      activeRow = row;

      var src = row.getAttribute("data-img");
      if (src && img && img.getAttribute("src") !== src) {
        img.src = src;
      }
      if (tag) tag.textContent = row.getAttribute("data-treatment") || "";

      measure();
      place(event.clientX, event.clientY, true);

      if (!visible) {
        visible = true;
        gsap.fromTo(
          preview,
          { autoAlpha: 0, scale: 0.94 },
          {
            autoAlpha: 1,
            scale: 1,
            duration: 0.4,
            ease: "power3.out",
            overwrite: "auto"
          }
        );
      }
    }

    measure();
    window.addEventListener("resize", measure);

    rows.forEach(function (row) {
      row.addEventListener("mouseenter", function (event) {
        show(row, event);
      });
    });

    list.addEventListener("mousemove", function (event) {
      if (!visible) return;
      place(event.clientX, event.clientY, false);
    });

    list.addEventListener("mouseleave", hide);
    window.addEventListener("scroll", hide, { passive: true });
  }

  initYear();
  initDateBounds();
  initHeader();
  initMenu();
  initTreatmentLinks();
  initBookingForm();
  initMotion();
  initAnchors();
})();
