/* The order history page, live-synced with SQLite and Cafe HQ. */
(function () {
  const helpers = window.MARMALADE;
  const formatMoney = helpers.formatMoney;
  const escapeHtml = helpers.escapeHtml;
  const statusLabels = helpers.statusLabels;

  const state = {
    orders: [],
    filter: 'all'
  };

  const el = {
    list: document.getElementById('ordersList'),
    filters: document.getElementById('orderFilters'),
    refresh: document.getElementById('refreshOrders'),
    summaryOrders: document.getElementById('summaryOrders'),
    summaryTreats: document.getElementById('summaryTreats'),
    summaryFavourite: document.getElementById('summaryFavourite')
  };

  function dateLabel(value) {
    if (!value) return '';
    const date = new Date(String(value).replace(' ', 'T'));
    if (Number.isNaN(date.getTime())) return String(value);
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);
    const same = function (a, b) {
      return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
    };
    const time = date.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
    if (same(date, today)) return 'Today · ' + time;
    if (same(date, yesterday)) return 'Yesterday · ' + time;
    return date.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }) + ' · ' + time;
  }

  function statusStep(status) {
    const steps = ['new', 'preparing', 'ready', 'completed'];
    if (status === 'cancelled') return -1;
    return steps.indexOf(status);
  }

  function progressHtml(status) {
    if (status === 'cancelled') {
      return '<div class="order-progress order-progress--cancelled"><span>Order cancelled — no charge made.</span></div>';
    }
    const active = statusStep(status);
    const labels = ['Placed', 'Making', 'Ready', 'Done'];
    return '<div class="order-progress">' + labels.map(function (label, index) {
      const done = index <= active;
      const showCheck = index < active || status === 'completed';
      return '<div class="progress-step' + (done ? ' is-done' : '') + (index === active ? ' is-current' : '') + '">' +
        '<span class="progress-dot">' + (showCheck ? '<svg class="icon"><use href="#i-check"/></svg>' : index + 1) + '</span>' +
        '<span>' + label + '</span>' +
      '</div>';
    }).join('') + '</div>';
  }

  function orderCard(order) {
    const items = order.items || [];
    const itemCount = items.reduce(function (sum, line) { return sum + line.quantity; }, 0);
    const note = order.note ? '<span class="order-note">“' + escapeHtml(order.note) + '”</span>' : '';
    return '<article class="order-card reveal is-visible">' +
      '<header class="order-card__head">' +
        '<div class="order-card__identity">' +
          '<span class="order-code">' + escapeHtml(order.order_code) + '</span>' +
          '<span class="status-pill status--' + escapeHtml(order.status) + '">' + escapeHtml(statusLabels[order.status] || order.status) + '</span>' +
        '</div>' +
        '<time>' + escapeHtml(dateLabel(order.created_at)) + '</time>' +
      '</header>' +
      '<div class="order-card__body">' +
        '<div class="order-card__items">' + items.map(function (line) {
          return '<div class="order-line"><span class="order-line__qty">' + line.quantity + '×</span><span class="order-line__name">' + escapeHtml(line.item_name) + '</span><span class="order-line__price">' + formatMoney(line.line_total_paise) + '</span></div>';
        }).join('') + '</div>' +
        '<div class="order-card__meta">' +
          '<span><strong>' + escapeHtml(order.customer_name) + '</strong> · ' + escapeHtml(order.order_type === 'takeaway' ? 'takeaway' : 'dine in') + '</span>' +
          '<span>' + itemCount + ' item' + (itemCount === 1 ? '' : 's') + '</span>' +
          note +
        '</div>' +
      '</div>' +
      progressHtml(order.status) +
      '<footer class="order-card__foot">' +
        '<div class="order-total"><span>Total</span><strong>' + formatMoney(order.total_paise) + '</strong></div>' +
        '<button class="btn btn--outline btn--small" type="button" data-reorder="' + order.id + '">Order this again <svg class="icon"><use href="#i-arrow"/></svg></button>' +
      '</footer>' +
    '</article>';
  }

  function renderSummary() {
    const activeOrders = state.orders.filter(function (order) { return order.status !== 'cancelled'; });
    if (!activeOrders.length) {
      el.summaryOrders.textContent = '0';
      el.summaryTreats.textContent = '0';
      el.summaryFavourite.textContent = '—';
      return;
    }

    let treats = 0;
    const itemCounts = {};
    activeOrders.forEach(function (order) {
      (order.items || []).forEach(function (line) {
        treats += line.quantity;
        itemCounts[line.item_name] = (itemCounts[line.item_name] || 0) + line.quantity;
      });
    });

    const favourite = Object.entries(itemCounts).sort(function (a, b) { return b[1] - a[1]; })[0];
    el.summaryOrders.textContent = String(activeOrders.length);
    el.summaryTreats.textContent = String(treats);
    el.summaryFavourite.textContent = favourite ? favourite[0] : '—';
  }

  function visibleOrders() {
    if (state.filter === 'active') {
      return state.orders.filter(function (order) {
        return ['new', 'preparing', 'ready'].includes(order.status);
      });
    }
    if (state.filter === 'completed') {
      return state.orders.filter(function (order) { return order.status === 'completed'; });
    }
    return state.orders;
  }

  function render() {
    renderSummary();
    const orders = visibleOrders();

    if (!orders.length) {
      el.list.innerHTML = '<div class="orders-empty">' +
        '<div class="empty-illustration empty-illustration--big" aria-hidden="true"><span>☕</span><span>🫖</span><span>✳</span></div>' +
        '<h3>No orders here yet</h3>' +
        '<p>' + (state.orders.length ? 'Nothing matches this filter. Try another one.' : 'Your first Marmalade order is waiting to happen. Ask Nib for recommendations.') + '</p>' +
        '<a class="btn btn--primary" href="chat.html">Start an order <svg class="icon"><use href="#i-chat"/></svg></a>' +
      '</div>';
      return;
    }

    el.list.innerHTML = orders.map(orderCard).join('');
  }

  async function loadOrders(silent) {
    if (!silent) {
      el.list.innerHTML = '<div class="orders-loading">Finding your receipts…</div>';
    }
    try {
      const response = await fetch('/api/orders?limit=100');
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load orders.');
      state.orders = data.orders || [];
      render();
    } catch (error) {
      el.list.innerHTML = '<div class="orders-empty"><h3>The till is being shy</h3><p>' + escapeHtml(error.message) + '</p><button class="btn btn--primary" type="button" onclick="location.reload()">Try again</button></div>';
    }
  }

  el.filters.addEventListener('click', function (event) {
    const button = event.target.closest('[data-status]');
    if (!button) return;
    state.filter = button.dataset.status;
    el.filters.querySelectorAll('.filter-chip').forEach(function (chip) {
      chip.classList.toggle('is-active', chip === button);
    });
    render();
  });

  el.refresh.addEventListener('click', function () { loadOrders(false); });

  el.list.addEventListener('click', function (event) {
    const button = event.target.closest('[data-reorder]');
    if (!button) return;
    window.location.href = 'chat.html?reorder=' + encodeURIComponent(button.dataset.reorder);
  });

  helpers.subscribeOrders(function () { loadOrders(true); });
  loadOrders(false);
})();
