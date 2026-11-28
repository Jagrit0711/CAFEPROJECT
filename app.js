/* Shared helpers, INR currency formatting, live sync + landing page menu. */
(function () {
  const defaultConfig = {
    name: 'Marmalade',
    city: 'Bengaluru',
    addressLine1: '14 Gulmohar Lane',
    addressLine2: 'Indiranagar, Bengaluru 560038',
    phoneDisplay: '+91 80 4123 2021',
    hoursDisplay: '8am — 9pm',
    hoursShort: '8—9',
    hoursPill: 'Open till 9',
    openHour: 8,
    closeHour: 21,
    currency: 'INR',
    locale: 'en-IN',
    taxRate: 0.05,
    taxLabel: 'GST 5%',
    featuredSlug: 'ghee-banana-bread',
    categories: ['Coffee', 'Chai & Coolers', 'Bakery', 'All-day'],
    categoryColors: {
      Coffee: '#E96A3A',
      'Chai & Coolers': '#84956F',
      Bakery: '#F6C453',
      'All-day': '#E9B8A9'
    }
  };

  const config = Object.assign({}, defaultConfig, window.MARMALADE_CONFIG || {});

  const wholeMoney = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  });

  const exactMoney = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

  const statusLabels = {
    new: 'just placed',
    preparing: 'being made',
    ready: 'ready for you',
    completed: 'completed',
    cancelled: 'cancelled'
  };

  function formatMoney(paise) {
    const value = Math.round(Number(paise) || 0);
    return value % 100 === 0 ? wholeMoney.format(value / 100) : exactMoney.format(value / 100);
  }

  function escapeHtml(text) {
    return String(text == null ? '' : text)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#039;');
  }

  function orderDate(value) {
    if (!value) return '';
    const date = new Date(String(value).replace(' ', 'T'));
    if (Number.isNaN(date.getTime())) return String(value);
    return date.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
  }

  function orderTime(value) {
    if (!value) return '';
    const date = new Date(String(value).replace(' ', 'T'));
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  }

  function timeAgo(value) {
    if (!value) return '';
    const date = new Date(String(value).replace(' ', 'T'));
    if (Number.isNaN(date.getTime())) return '';
    const seconds = Math.max(1, Math.floor((Date.now() - date.getTime()) / 1000));
    if (seconds < 60) return 'just now';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return minutes + ' min ago';
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return hours + ' hr ago';
    const days = Math.floor(hours / 24);
    if (days === 1) return 'yesterday';
    if (days < 7) return days + ' days ago';
    return orderDate(value);
  }

  const syncChannel = typeof BroadcastChannel !== 'undefined'
    ? new BroadcastChannel('marmalade-sync')
    : null;

  function notifyOrdersChanged() {
    if (syncChannel) {
      try {
        syncChannel.postMessage({ type: 'orders-changed', at: Date.now() });
      } catch {
        // Ignore broadcast failures.
      }
    }
  }

  function subscribeOrders(handler) {
    if (typeof handler !== 'function') return function () {};
    let eventSource = null;

    if (typeof EventSource !== 'undefined') {
      eventSource = new EventSource('/api/events');
      eventSource.addEventListener('order-created', handler);
      eventSource.addEventListener('order-updated', handler);
    }

    const onMessage = function (event) {
      if (event.data && event.data.type === 'orders-changed') handler();
    };
    if (syncChannel) syncChannel.addEventListener('message', onMessage);

    return function () {
      if (eventSource) eventSource.close();
      if (syncChannel) syncChannel.removeEventListener('message', onMessage);
    };
  }

  window.MARMALADE = {
    config,
    formatMoney,
    escapeHtml,
    orderDate,
    orderTime,
    timeAgo,
    statusLabels,
    notifyOrdersChanged,
    subscribeOrders
  };

  /* Mobile nav */
  const menuToggle = document.getElementById('menuToggle');
  const mobileNav = document.getElementById('mobileNav');
  if (menuToggle && mobileNav) {
    menuToggle.addEventListener('click', function () {
      const open = mobileNav.classList.toggle('is-open');
      menuToggle.setAttribute('aria-expanded', String(open));
      menuToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    });

    mobileNav.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        mobileNav.classList.remove('is-open');
        menuToggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  /* Header shadow on scroll */
  const header = document.getElementById('siteHeader');
  function onScroll() {
    if (header) header.classList.toggle('is-scrolled', window.scrollY > 10);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* Gentle reveal */
  const revealItems = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && revealItems.length) {
    const observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    revealItems.forEach(function (item) { observer.observe(item); });
  } else {
    revealItems.forEach(function (item) { item.classList.add('is-visible'); });
  }

  /* Landing page menu + live DB sync */
  const menuGrid = document.getElementById('menuGrid');
  if (menuGrid) {
    let activeCategory = 'All';
    let menuList = Array.isArray(window.MARMALADE_MENU) ? window.MARMALADE_MENU.slice() : [];

    function syncFeaturedAndCount(items) {
      const featured = items.find(function (item) {
        return item.slug === config.featuredSlug;
      }) || items[0];

      const featuredName = document.getElementById('heroFeaturedName');
      const featuredPrice = document.getElementById('heroFeaturedPrice');
      const storyMenuCount = document.getElementById('storyMenuCount');

      if (featured && featuredName) featuredName.textContent = featured.name;
      if (featured && featuredPrice) featuredPrice.textContent = formatMoney(featured.price_paise);
      if (storyMenuCount) storyMenuCount.textContent = String(items.length);
    }

    function renderMenu(category) {
      activeCategory = category || 'All';
      const items = menuList.filter(function (item) {
        return activeCategory === 'All' || item.category === activeCategory;
      });

      menuGrid.innerHTML = items.map(function (item) {
        const badge = item.badge
          ? '<span class="menu-badge">' + escapeHtml(item.badge) + '</span>'
          : '';
        return '' +
          '<article class="menu-card" data-category="' + escapeHtml(item.category) + '">' +
            '<div class="menu-card__image">' +
              '<img src="' + escapeHtml(item.image) + '" alt="' + escapeHtml(item.name) + '">' +
              badge +
              '<a class="quick-add" href="chat.html?add=' + encodeURIComponent(item.slug) + '" aria-label="Add ' + escapeHtml(item.name) + ' to your order">' +
                '<svg class="icon"><use href="#i-plus"/></svg>' +
              '</a>' +
            '</div>' +
            '<div class="menu-card__body">' +
              '<div class="menu-card__top">' +
                '<h3>' + escapeHtml(item.name) + '</h3>' +
                '<span class="price">' + formatMoney(item.price_paise) + '</span>' +
              '</div>' +
              '<p>' + escapeHtml(item.description) + '</p>' +
              '<div class="menu-card__foot">' +
                '<span class="menu-cat">' + escapeHtml(item.emoji) + ' ' + escapeHtml(item.category) + '</span>' +
                '<a class="text-link text-link--small" href="chat.html?add=' + encodeURIComponent(item.slug) + '">Add to order <svg class="icon"><use href="#i-arrow"/></svg></a>' +
              '</div>' +
            '</div>' +
          '</article>';
      }).join('');
    }

    syncFeaturedAndCount(menuList);
    renderMenu('All');

    fetch('/api/menu')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (data && Array.isArray(data.menu) && data.menu.length) {
          menuList = data.menu;
          syncFeaturedAndCount(menuList);
          renderMenu(activeCategory);
        }
      })
      .catch(function () {});

    async function refreshHomeStats() {
      try {
        const res = await fetch('/api/public/summary');
        if (!res.ok) return;
        const data = await res.json();
        const count = data ? Number(data.order_count || 0) : 0;
        const storyOrders = document.getElementById('storyOrders');
        const heroProofText = document.getElementById('heroProofText');
        if (storyOrders) storyOrders.textContent = String(count);
        if (heroProofText) {
          heroProofText.innerHTML = count > 0
            ? '<strong>' + count + '</strong> real order' + (count === 1 ? '' : 's') + ' served in Indiranagar'
            : 'Brewed &amp; baked fresh daily in Indiranagar';
        }
      } catch {
        // Ignore offline stats fetch.
      }
    }

    refreshHomeStats();
    subscribeOrders(refreshHomeStats);

    const filter = document.getElementById('menuFilter');
    if (filter) {
      filter.addEventListener('click', function (event) {
        const button = event.target.closest('[data-filter]');
        if (!button) return;
        filter.querySelectorAll('.filter-chip').forEach(function (chip) {
          chip.classList.toggle('is-active', chip === button);
        });
        renderMenu(button.dataset.filter);
      });
    }
  }
})();
