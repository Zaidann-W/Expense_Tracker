// ========================================
//  EXPENSE TRACKER - APP.JS
// ========================================

(function () {
  'use strict';

  const STORAGE_KEY = 'expenseflow_data';

  const CATEGORIES = {
    expense: [
      { id: 'food', name: 'Makanan & Minuman', abbr: 'MK' },
      { id: 'transport', name: 'Transportasi', abbr: 'TR' },
      { id: 'shopping', name: 'Belanja', abbr: 'BL' },
      { id: 'bills', name: 'Tagihan', abbr: 'TG' },
      { id: 'health', name: 'Kesehatan', abbr: 'KS' },
      { id: 'education', name: 'Pendidikan', abbr: 'PD' },
      { id: 'entertainment', name: 'Hiburan', abbr: 'HB' },
      { id: 'social', name: 'Sosial', abbr: 'SO' },
      { id: 'other_expense', name: 'Lainnya', abbr: 'LN' }
    ],
    income: [
      { id: 'salary', name: 'Gaji', abbr: 'GJ' },
      { id: 'freelance', name: 'Freelance', abbr: 'FL' },
      { id: 'investment', name: 'Investasi', abbr: 'IV' },
      { id: 'gift', name: 'Hadiah', abbr: 'HD' },
      { id: 'other_income', name: 'Lainnya', abbr: 'LN' }
    ]
  };

  const CHART_COLORS = [
    '#6d5cff', '#22d3ee', '#34d399', '#fbbf24',
    '#f87171', '#a78bfa', '#fb923c', '#2dd4bf', '#f472b6'
  ];

  // State
  let transactions = [];
  let currentType = 'expense';
  let editingId = null;
  let deletingId = null;
  let activeFilter = 'all';
  let searchQuery = '';
  let monthFilter = '';
  let editType = 'expense';

  const $ = (s) => document.querySelector(s);
  const $$ = (s) => document.querySelectorAll(s);

  const dom = {
    form: $('#expenseForm'),
    inputName: $('#inputName'),
    inputAmount: $('#inputAmount'),
    inputCategory: $('#inputCategory'),
    inputDate: $('#inputDate'),
    inputNote: $('#inputNote'),
    btnTypeExpense: $('#btnTypeExpense'),
    btnTypeIncome: $('#btnTypeIncome'),

    totalBalance: $('#totalBalance'),
    totalIncome: $('#totalIncome'),
    totalExpense: $('#totalExpense'),

    expenseList: $('#expenseList'),
    searchInput: $('#searchInput'),
    monthFilter: $('#monthFilter'),
    btnClearMonth: $('#btnClearMonth'),

    weeklyChart: $('#weeklyChart'),
    donutSvg: $('#donutSvg'),
    donutTotal: $('#donutTotal'),
    categoryLegend: $('#categoryLegend'),

    editModal: $('#editModal'),
    editName: $('#editName'),
    editAmount: $('#editAmount'),
    editCategory: $('#editCategory'),
    editDate: $('#editDate'),
    editNote: $('#editNote'),
    editBtnTypeExpense: $('#editBtnTypeExpense'),
    editBtnTypeIncome: $('#editBtnTypeIncome'),
    btnCloseEdit: $('#btnCloseEdit'),
    btnCancelEdit: $('#btnCancelEdit'),
    btnSaveEdit: $('#btnSaveEdit'),

    deleteModal: $('#deleteModal'),
    deleteName: $('#deleteName'),
    btnCloseDelete: $('#btnCloseDelete'),
    btnCancelDelete: $('#btnCancelDelete'),
    btnConfirmDelete: $('#btnConfirmDelete'),

    toastContainer: $('#toastContainer'),
    headerDate: $('#headerDate')
  };

  // Utils
  function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function formatCurrency(amount) {
    return 'Rp ' + new Intl.NumberFormat('id-ID').format(amount);
  }

  function formatDate(dateStr) {
    const date = new Date(dateStr + 'T00:00:00');
    return date.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  }

  function formatDateRelative(dateStr) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const date = new Date(dateStr + 'T00:00:00');
    date.setHours(0, 0, 0, 0);
    const diff = Math.floor((today - date) / 86400000);

    if (diff === 0) return 'Hari Ini';
    if (diff === 1) return 'Kemarin';
    if (diff <= 6) return `${diff} hari lalu`;
    return formatDate(dateStr);
  }

  function getCategoryInfo(categoryId) {
    const all = [...CATEGORIES.expense, ...CATEGORIES.income];
    return all.find((c) => c.id === categoryId) || { name: categoryId, abbr: '??' };
  }

  function getTodayDate() {
    return new Date().toISOString().split('T')[0];
  }

  function setHeaderDate() {
    const d = new Date();
    dom.headerDate.textContent = d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  }

  function escapeHtml(str) {
    const d = document.createElement('div');
    d.textContent = str;
    return d.innerHTML;
  }

  // SVG Icons
  const icons = {
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>',
    empty: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>'
  };

  // Storage
  function saveData() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions)); }
    catch (e) { console.error('Save error:', e); }
  }

  function loadData() {
    try {
      const d = localStorage.getItem(STORAGE_KEY);
      transactions = d ? JSON.parse(d) : [];
    } catch (e) {
      transactions = [];
    }
  }

  // Toast
  function showToast(msg, type = 'success') {
    const t = document.createElement('div');
    t.className = `toast toast--${type}`;
    t.textContent = msg;
    dom.toastContainer.appendChild(t);
    setTimeout(() => t.remove(), 3000);
  }

  // Categories
  function populateCategories(select, type) {
    select.innerHTML = '<option value="">Pilih Kategori</option>';
    CATEGORIES[type].forEach((c) => {
      const o = document.createElement('option');
      o.value = c.id;
      o.textContent = c.name;
      select.appendChild(o);
    });
  }

  // Type toggle
  function setType(type) {
    currentType = type;
    dom.btnTypeExpense.className = 'type-toggle__btn' + (type === 'expense' ? ' active--expense' : '');
    dom.btnTypeIncome.className = 'type-toggle__btn' + (type === 'income' ? ' active--income' : '');
    populateCategories(dom.inputCategory, type);
  }

  function setEditType(type) {
    editType = type;
    dom.editBtnTypeExpense.className = 'type-toggle__btn' + (type === 'expense' ? ' active--expense' : '');
    dom.editBtnTypeIncome.className = 'type-toggle__btn' + (type === 'income' ? ' active--income' : '');
    populateCategories(dom.editCategory, type);
  }

  // Summary
  function updateSummary() {
    let income = 0, expense = 0;
    transactions.forEach((t) => {
      if (t.type === 'income') income += t.amount;
      else expense += t.amount;
    });
    dom.totalBalance.textContent = formatCurrency(income - expense);
    dom.totalIncome.textContent = formatCurrency(income);
    dom.totalExpense.textContent = formatCurrency(expense);
  }

  // Filter
  function getFiltered() {
    let list = [...transactions];
    if (activeFilter !== 'all') list = list.filter((t) => t.type === activeFilter);
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      list = list.filter((t) =>
        t.name.toLowerCase().includes(q) ||
        getCategoryInfo(t.category).name.toLowerCase().includes(q) ||
        (t.note && t.note.toLowerCase().includes(q))
      );
    }
    if (monthFilter) list = list.filter((t) => t.date.startsWith(monthFilter));
    list.sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0));
    return list;
  }

  // Render list
  function renderList() {
    const filtered = getFiltered();

    if (!filtered.length) {
      dom.expenseList.innerHTML = `
        <div class="empty-state">
          <div class="empty-state__icon">${icons.empty}</div>
          <div class="empty-state__title">Belum ada transaksi</div>
          <div class="empty-state__desc">${searchQuery || monthFilter ? 'Tidak ditemukan transaksi yang cocok' : 'Tambahkan transaksi pertama Anda'}</div>
        </div>`;
      return;
    }

    const groups = {};
    filtered.forEach((t) => {
      if (!groups[t.date]) groups[t.date] = [];
      groups[t.date].push(t);
    });

    let html = '';
    Object.keys(groups).sort((a, b) => b.localeCompare(a)).forEach((date) => {
      const items = groups[date];
      const exp = items.reduce((s, t) => s + (t.type === 'expense' ? t.amount : 0), 0);
      const inc = items.reduce((s, t) => s + (t.type === 'income' ? t.amount : 0), 0);

      let totText = '';
      if (exp > 0) totText += `-${formatCurrency(exp)}`;
      if (inc > 0) totText += `${totText ? '  ' : ''}+${formatCurrency(inc)}`;

      html += `<div class="date-group">
        <div class="date-group__header">
          <span class="date-group__date">${formatDateRelative(date)}</span>
          <div class="date-group__line"></div>
          <span class="date-group__total">${totText}</span>
        </div>
        <div class="expense-list">`;

      items.forEach((t, i) => {
        const cat = getCategoryInfo(t.category);
        const prefix = t.type === 'expense' ? '-' : '+';
        html += `
          <div class="expense-item expense-item--${t.type}" style="animation-delay:${i * 0.04}s">
            <div class="expense-item__icon">${cat.abbr}</div>
            <div class="expense-item__info">
              <div class="expense-item__name">${escapeHtml(t.name)}</div>
              <div class="expense-item__meta">
                <span class="expense-item__category">${cat.name}</span>
                ${t.note ? `<span>· ${escapeHtml(t.note)}</span>` : ''}
              </div>
            </div>
            <div class="expense-item__amount">${prefix}${formatCurrency(t.amount)}</div>
            <div class="expense-item__actions">
              <button class="btn-action btn-action--edit" onclick="app.edit('${t.id}')" title="Edit">${icons.edit}</button>
              <button class="btn-action btn-action--delete" onclick="app.del('${t.id}')" title="Hapus">${icons.trash}</button>
            </div>
          </div>`;
      });

      html += '</div></div>';
    });

    dom.expenseList.innerHTML = html;
  }

  // Add
  function addTransaction(e) {
    e.preventDefault();
    const name = dom.inputName.value.trim();
    const amount = parseInt(dom.inputAmount.value);
    const category = dom.inputCategory.value;
    const date = dom.inputDate.value;
    const note = dom.inputNote.value.trim();

    if (!name || !amount || !category || !date) {
      showToast('Lengkapi semua field!', 'error');
      return;
    }

    transactions.push({
      id: generateId(), type: currentType,
      name, amount, category, date, note,
      createdAt: Date.now()
    });

    saveData();
    updateSummary();
    renderList();
    renderCharts();
    dom.form.reset();
    dom.inputDate.value = getTodayDate();
    setType('expense');
    showToast('Transaksi berhasil ditambahkan');
  }

  // Edit
  function openEdit(id) {
    const t = transactions.find((x) => x.id === id);
    if (!t) return;
    editingId = id;
    setEditType(t.type);
    dom.editName.value = t.name;
    dom.editAmount.value = t.amount;
    dom.editCategory.value = t.category;
    dom.editDate.value = t.date;
    dom.editNote.value = t.note || '';
    dom.editModal.classList.add('active');
  }

  function saveEdit() {
    if (!editingId) return;
    const name = dom.editName.value.trim();
    const amount = parseInt(dom.editAmount.value);
    const category = dom.editCategory.value;
    const date = dom.editDate.value;
    const note = dom.editNote.value.trim();

    if (!name || !amount || !category || !date) {
      showToast('Lengkapi semua field!', 'error');
      return;
    }

    const idx = transactions.findIndex((t) => t.id === editingId);
    if (idx === -1) return;
    transactions[idx] = { ...transactions[idx], type: editType, name, amount, category, date, note };
    saveData(); updateSummary(); renderList(); renderCharts();
    closeEdit();
    showToast('Transaksi diperbarui');
  }

  function closeEdit() { dom.editModal.classList.remove('active'); editingId = null; }

  // Delete
  function openDelete(id) {
    const t = transactions.find((x) => x.id === id);
    if (!t) return;
    deletingId = id;
    dom.deleteName.textContent = `"${t.name}" (${formatCurrency(t.amount)})`;
    dom.deleteModal.classList.add('active');
  }

  function confirmDelete() {
    if (!deletingId) return;
    transactions = transactions.filter((t) => t.id !== deletingId);
    saveData(); updateSummary(); renderList(); renderCharts();
    closeDelete();
    showToast('Transaksi dihapus', 'info');
  }

  function closeDelete() { dom.deleteModal.classList.remove('active'); deletingId = null; }

  // Charts
  function renderCharts() {
    renderWeekly();
    renderCategory();
  }

  function renderWeekly() {
    const today = new Date();
    const dayNames = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
    const days = [];

    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const ds = d.toISOString().split('T')[0];
      const val = transactions.filter((t) => t.date === ds && t.type === 'expense').reduce((s, t) => s + t.amount, 0);
      days.push({ label: dayNames[d.getDay()], value: val });
    }

    const max = Math.max(...days.map((d) => d.value), 1);
    dom.weeklyChart.innerHTML = days.map((d) => {
      const h = Math.max((d.value / max) * 150, 4);
      return `<div class="chart-bar-wrapper">
        <div class="chart-bar" style="height:${h}px">
          <div class="chart-bar__tooltip">${formatCurrency(d.value)}</div>
        </div>
        <span class="chart-label">${d.label}</span>
      </div>`;
    }).join('');
  }

  function renderCategory() {
    const expenses = transactions.filter((t) => t.type === 'expense');
    const totals = {};
    expenses.forEach((t) => { totals[t.category] = (totals[t.category] || 0) + t.amount; });

    const sorted = Object.entries(totals).sort((a, b) => b[1] - a[1]);
    const total = sorted.reduce((s, [, v]) => s + v, 0);
    dom.donutTotal.textContent = expenses.length;

    if (!sorted.length) {
      dom.donutSvg.innerHTML = '<circle cx="70" cy="70" r="50" fill="none" stroke="rgba(255,255,255,0.05)" stroke-width="18"/>';
      dom.categoryLegend.innerHTML = '<span style="color:var(--text-muted);font-size:13px">Belum ada data</span>';
      return;
    }

    const r = 50, circ = 2 * Math.PI * r;
    let offset = 0;
    let svg = '';

    sorted.forEach(([, amount], i) => {
      const pct = amount / total;
      const dash = pct * circ;
      const color = CHART_COLORS[i % CHART_COLORS.length];
      svg += `<circle cx="70" cy="70" r="${r}" fill="none" stroke="${color}" stroke-width="18"
        stroke-dasharray="${dash} ${circ - dash}" stroke-dashoffset="${-offset}"
        transform="rotate(-90 70 70)" style="transition:all 0.6s"/>`;
      offset += dash;
    });

    dom.donutSvg.innerHTML = svg;
    dom.categoryLegend.innerHTML = sorted.map(([catId, amount], i) => {
      const cat = getCategoryInfo(catId);
      const pct = ((amount / total) * 100).toFixed(1);
      return `<div class="legend-item">
        <div class="legend-color" style="background:${CHART_COLORS[i % CHART_COLORS.length]}"></div>
        <span class="legend-name">${cat.name}</span>
        <span class="legend-value">${pct}%</span>
      </div>`;
    }).join('');
  }

  // Bottom nav
  function setupNav() {
    $$('.bottom-nav__item').forEach((btn) => {
      btn.addEventListener('click', () => {
        $$('.bottom-nav__item').forEach((n) => n.classList.remove('active'));
        btn.classList.add('active');
        $$('.tab-section').forEach((s) => s.classList.remove('active'));
        const target = document.getElementById(btn.dataset.tab);
        if (target) target.classList.add('active');
      });
    });
  }

  // Events
  function setupEvents() {
    dom.form.addEventListener('submit', addTransaction);
    dom.btnTypeExpense.addEventListener('click', () => setType('expense'));
    dom.btnTypeIncome.addEventListener('click', () => setType('income'));
    dom.editBtnTypeExpense.addEventListener('click', () => setEditType('expense'));
    dom.editBtnTypeIncome.addEventListener('click', () => setEditType('income'));

    $$('.filter-chip').forEach((c) => {
      c.addEventListener('click', () => {
        $$('.filter-chip').forEach((x) => x.classList.remove('active'));
        c.classList.add('active');
        activeFilter = c.dataset.filter;
        renderList();
      });
    });

    dom.searchInput.addEventListener('input', (e) => { searchQuery = e.target.value; renderList(); });
    dom.monthFilter.addEventListener('change', (e) => { monthFilter = e.target.value; renderList(); });
    dom.btnClearMonth.addEventListener('click', () => { dom.monthFilter.value = ''; monthFilter = ''; renderList(); });

    dom.btnCloseEdit.addEventListener('click', closeEdit);
    dom.btnCancelEdit.addEventListener('click', closeEdit);
    dom.btnSaveEdit.addEventListener('click', saveEdit);
    dom.btnCloseDelete.addEventListener('click', closeDelete);
    dom.btnCancelDelete.addEventListener('click', closeDelete);
    dom.btnConfirmDelete.addEventListener('click', confirmDelete);

    dom.editModal.addEventListener('click', (e) => { if (e.target === dom.editModal) closeEdit(); });
    dom.deleteModal.addEventListener('click', (e) => { if (e.target === dom.deleteModal) closeDelete(); });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { closeEdit(); closeDelete(); }
    });

    setupNav();
  }

  // Init
  function init() {
    loadData();
    setHeaderDate();
    dom.inputDate.value = getTodayDate();
    populateCategories(dom.inputCategory, 'expense');
    setupEvents();
    updateSummary();
    renderList();
    renderCharts();
  }

  window.app = { edit: openEdit, del: openDelete };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
