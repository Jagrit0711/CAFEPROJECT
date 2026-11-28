/* ==========================================================================
   Zuup — interactions
   ========================================================================== */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Header + scroll progress ---------- */
  var header = document.getElementById("site-header");
  var progressBar = document.querySelector(".scroll-progress span");
  var ticking = false;

  function onScroll() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () {
      var scrollTop = window.scrollY || document.documentElement.scrollTop;
      var maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      var pct = maxScroll > 0 ? (scrollTop / maxScroll) * 100 : 0;

      if (header) header.classList.toggle("is-scrolled", scrollTop > 8);
      if (progressBar) progressBar.style.width = pct.toFixed(2) + "%";
      ticking = false;
    });
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---------- Mobile menu ---------- */
  var menu = document.getElementById("mobile-menu");
  var menuToggle = document.querySelector(".menu-toggle");
  var menuClose = menu ? menu.querySelector(".mobile-menu__close") : null;

  function openMenu() {
    if (!menu || !menuToggle) return;
    menu.showModal();
    document.body.classList.add("menu-open");
    menuToggle.setAttribute("aria-expanded", "true");
    if (menuClose) menuClose.focus();
  }

  function closeMenu(returnFocus) {
    if (!menu || !menu.open) return;
    menu.close();
    if (returnFocus && menuToggle) menuToggle.focus();
  }

  if (menu && menuToggle) {
    menuToggle.addEventListener("click", function () {
      if (menu.open) {
        closeMenu(true);
      } else {
        openMenu();
      }
    });

    menu.querySelectorAll("[data-menu-close]").forEach(function (el) {
      el.addEventListener("click", function () {
        closeMenu(false);
      });
    });

    menu.addEventListener("close", function () {
      document.body.classList.remove("menu-open");
      menuToggle.setAttribute("aria-expanded", "false");
    });

    // Close when the viewport grows past the mobile breakpoint.
    var breakpoint = window.matchMedia("(min-width: 1081px)");
    var onBreakpoint = function (event) {
      if (event.matches) closeMenu(false);
    };
    if (breakpoint.addEventListener) {
      breakpoint.addEventListener("change", onBreakpoint);
    } else if (breakpoint.addListener) {
      breakpoint.addListener(onBreakpoint);
    }
  }

  /* ---------- Active section in primary nav ---------- */
  var navLinks = Array.prototype.slice.call(document.querySelectorAll(".nav a[href^='#']"));
  var sections = navLinks
    .map(function (link) {
      var id = link.getAttribute("href").slice(1);
      var section = document.getElementById(id);
      return section ? { id: id, section: section, link: link } : null;
    })
    .filter(Boolean);

  if (sections.length && "IntersectionObserver" in window) {
    var activeObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          var current = sections.find(function (item) {
            return item.section === entry.target;
          });
          if (!current) return;
          navLinks.forEach(function (link) {
            if (link === current.link) {
              link.setAttribute("aria-current", "true");
            } else {
              link.removeAttribute("aria-current");
            }
          });
        });
      },
      { rootMargin: "-38% 0px -52% 0px", threshold: 0 }
    );

    sections.forEach(function (item) {
      activeObserver.observe(item.section);
    });
  }

  /* ---------- Reveal on scroll ---------- */
  var revealEls = Array.prototype.slice.call(document.querySelectorAll("[data-reveal]"));

  if (reduceMotion || !("IntersectionObserver" in window)) {
    revealEls.forEach(function (el) {
      el.classList.add("is-in");
    });
  } else {
    var revealObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-in");
            revealObserver.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 }
    );

    revealEls.forEach(function (el) {
      revealObserver.observe(el);
    });
  }

  /* ---------- Count-up stats ---------- */
  var stats = document.querySelector(".stats");

  function countUp(el) {
    var target = parseInt(el.getAttribute("data-count"), 10);
    var suffix = el.getAttribute("data-suffix") || "";
    var duration = 1000;
    var start = null;

    function tick(now) {
      if (start === null) start = now;
      var progress = Math.min((now - start) / duration, 1);
      var eased = 1 - Math.pow(1 - progress, 3);
      el.textContent = Math.round(target * eased) + suffix;
      if (progress < 1) {
        window.requestAnimationFrame(tick);
      }
    }

    window.requestAnimationFrame(tick);
  }

  if (stats && !reduceMotion && "IntersectionObserver" in window) {
    var statsObserver = new IntersectionObserver(
      function (entries, observer) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          stats.querySelectorAll(".stat__value[data-count]").forEach(countUp);
          observer.disconnect();
        });
      },
      { threshold: 0.35 }
    );

    statsObserver.observe(stats);
  }

  /* ---------- Poster tilt ---------- */
  var poster = document.getElementById("poster");
  var canHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  if (poster && canHover && !reduceMotion) {
    var visual = poster.closest(".hero__visual");

    if (visual) {
      visual.addEventListener("pointermove", function (event) {
        var rect = poster.getBoundingClientRect();
        var x = (event.clientX - rect.left) / rect.width - 0.5;
        var y = (event.clientY - rect.top) / rect.height - 0.5;
        poster.style.setProperty("--ry", (x * 6).toFixed(2) + "deg");
        poster.style.setProperty("--rx", (-y * 5).toFixed(2) + "deg");
      });

      visual.addEventListener("pointerleave", function () {
        poster.style.setProperty("--ry", "0deg");
        poster.style.setProperty("--rx", "0deg");
      });
    }
  }
})();
