import { shoeSizes, shoeEditorial } from './shoe-details.js';
import { productMedia } from './product-media.js';

const get = (id) => document.getElementById(id);
get('results').textContent = 'Đang tải danh mục…';
const catalog = await loadProducts();
const products = catalog ?? [];
const brands = [...new Set(products.map(({ brand }) => brand))]
  .map((brand) => ({ brand, image: products.find((product) => product.brand === brand).image }));

async function loadProducts() {
  try {
    const response = await fetch('/api/products', { signal: AbortSignal.timeout(6000) });
    if (!response.ok) throw new Error('Catalog unavailable');
    const rows = await response.json();
    return Array.isArray(rows) ? rows : null;
  } catch {
    return null;
  }
}
const dialog = get('dialog');
const input = document.querySelector('.search input');
const categories = { all: 'Tất cả', nam: 'Nam', nu: 'Nữ', 'tre-em': 'Trẻ em', sale: 'Giảm giá' };
const sports = {
  'chay-bo': 'Chạy bộ', 'bong-da': 'Bóng đá', 'tap-luyen': 'Tập luyện',
  'ngoai-troi': 'Ngoài trời', 'bong-ro': 'Bóng rổ', 'quan-vot': 'Quần vợt',
  golf: 'Đánh gôn', pickleball: 'Pickleball', 'di-bo': 'Giày đi bộ',
  dep: 'Dép & dép xỏ ngón', originals: 'Originals', sneakers: 'Sneakers', 'sneaker-den': 'Sneaker đen',
};
const sportMatches = (product, sport) => !sport || product.category === sport
  || (sport === 'giay-the-thao' && !['sneakers', 'originals', 'dep'].includes(product.category))
  || (sport === 'sneakers' && product.category === 'originals')
  || (sport === 'sneaker-den' && ['sneakers', 'originals'].includes(product.category) && product.color.startsWith('Đen'));
const audience = { nam: 'Nam', nu: 'Nữ', 'tre-em': 'Trẻ em', unisex: 'Unisex' };
const navigation = get('navigation');
const storagePrefix = 'sole-district-';
const icons = {
  menu: 'M3 6h18M3 12h18M3 18h18',
  'search-button': 'M21 21l-5-5m2-6a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',
  favorites: 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1 7.8 7.8 8.8-8.8a5.5 5.5 0 0 0 0-7.8Z',
  bag: 'M5 7h14l2 14H3L5 7Zm4 2V6a3 3 0 0 1 6 0v3',
  account: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
};
const icon = (name) => `<svg aria-hidden="true" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[name]}"/></svg>`;
const money = (value) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value);
const normalized = (value) => String(value).toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replaceAll('đ', 'd');

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);

function readList(key) {
  try {
    const data = JSON.parse(localStorage.getItem(storagePrefix + key));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

const state = {
  category: 'all', sport: '', brand: '', query: '', favoritesOnly: false,
  favorites: readList('favorites'),
  bag: readList('bag').filter((item) => item
    && Number.isSafeInteger(item.quantity) && item.quantity > 0
    && products.some(({ id, sizes }) => id === item.id && Array.isArray(sizes) && sizes.includes(item.size))),
};

function persist(key, value) {
  try { localStorage.setItem(storagePrefix + key, JSON.stringify(value)); } catch { /* Session state still works. */ }
}

function render() {
  const query = normalized(state.query);
  const visible = products.filter((product) => {
    const categoryMatches = state.category === 'all'
      || product.audience === state.category
      || (product.audience === 'unisex' && ['nam', 'nu'].includes(state.category))
      || (state.category === 'sale' && product.originalPrice > product.price);
    return categoryMatches && sportMatches(product, state.sport) && (!state.brand || product.brand === state.brand)
      && (!state.favoritesOnly || state.favorites.includes(product.id))
      && normalized(`${escapeHtml(product.brand)} ${escapeHtml(product.name)} ${escapeHtml(product.color)} ${escapeHtml(product.id)} ${sports[product.category]}`).includes(query);
  });
  const sort = get('sort').value;
  if (sort !== 'featured') visible.sort((a, b) => sort === 'asc' ? a.price - b.price : b.price - a.price);
  get('filters').querySelectorAll('[data-category]').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.category === state.category && !state.favoritesOnly));
  });
  get('brand').value = state.brand;
  get('sport').value = state.sport;
  get('favorites').setAttribute('aria-pressed', String(state.favoritesOnly));
  const count = state.bag.reduce((total, item) => total + item.quantity, 0);
  get('bag-count').hidden = count === 0;
  get('bag-count').textContent = count;
  get('results').textContent = catalog
    ? `${state.favoritesOnly ? 'Yêu thích · ' : ''}${visible.length} sản phẩm`
    : 'Chưa tải được danh mục. Hãy kiểm tra MongoDB rồi tải lại trang.';
  const emptyMessage = state.category === 'tre-em' && !products.some((product) => product.audience === 'tre-em')
    ? 'Urban Sole chưa có sản phẩm dành cho trẻ em.'
    : 'Không tìm thấy sản phẩm phù hợp.';
  get('products').innerHTML = visible.length ? visible.map((product) => `
    <article class="product">
      <button class="product-media" data-product="${escapeHtml(product.id)}" aria-label="Xem ${escapeHtml(product.name)}"><img src="${escapeHtml(product.image)}" alt="" loading="lazy"></button>
      <button class="favorite icon-button" data-favorite="${escapeHtml(product.id)}" aria-label="Yêu thích ${escapeHtml(product.name)}" aria-pressed="${state.favorites.includes(product.id)}">${icon('favorites')}</button>
      <div class="product-info"><span>${money(product.price)} ${product.originalPrice ? `<del>${money(product.originalPrice)}</del>` : ''}</span><strong>${escapeHtml(product.brand)} ${escapeHtml(product.name)}</strong><small>${sports[product.category]} · ${escapeHtml(product.color)} · ${audience[product.audience]}${product.soldOut ? ' · Hết hàng tại nguồn' : ''}</small></div>
      <button class="product-details-button" data-product="${escapeHtml(product.id)}" aria-label="Chi tiết ${escapeHtml(product.brand)} ${escapeHtml(product.name)}">Chi tiết <span aria-hidden="true">↗</span></button>
    </article>`).join('') : `<p class="empty">${emptyMessage}</p>`;
}

function show(content) {
  dialog.classList.remove('shoe-dialog');
  get('dialog-content').innerHTML = content;
  if (!dialog.open) dialog.showModal();
}

async function accountRequest(path, body) {
  const options = { signal: AbortSignal.timeout(12000) };
  if (body) Object.assign(options, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  const response = await fetch('/api/' + path, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.message);
  return data;
}

let user = null;
let checkoutAfterAuth = false;
let submitting = false;
let authChanged = false;
function setUser(value) {
  user = value;
  get('account').setAttribute('aria-label', user ? 'Tài khoản' : 'Đăng nhập');
}

function showAccount(mode = 'login') {
  if (user) {
    show(`<h2 id="dialog-title">Tài khoản</h2><p>${escapeHtml(user.name)} · ${escapeHtml(user.email)}</p>
      <form id="logout" class="account-form"><p role="alert" hidden></p><button class="cta">Đăng xuất</button></form>`);
    return;
  }
  const registering = mode === 'register';
  show(`<h2 id="dialog-title">${registering ? 'Đăng ký' : 'Đăng nhập'}</h2>
    <form class="account-form" id="${mode}">
      ${registering ? '<label>Họ tên <input name="name" autocomplete="name" required minlength="2" maxlength="80"></label>' : ''}
      <label>Email <input type="email" name="email" autocomplete="email" required maxlength="254"></label>
      <label>Mật khẩu <input type="password" name="password" autocomplete="${registering ? 'new-password' : 'current-password'}" required minlength="8" maxlength="128"></label>
      <p role="alert" hidden></p><button class="cta">${registering ? 'Tạo tài khoản' : 'Đăng nhập'}</button>
      <button class="text-button" type="button" data-auth-mode="${registering ? 'login' : 'register'}">${registering ? 'Đã có tài khoản? Đăng nhập' : 'Chưa có tài khoản? Đăng ký'}</button>
    </form>`);
}

function bagTotal() {
  return state.bag.reduce((sum, item) => sum + products.find(({ id }) => id === item.id).price * item.quantity, 0);
}

function showCheckout() {
  if (submitting || !state.bag.length) return;
  if (!user) {
    checkoutAfterAuth = true;
    showAccount();
    return;
  }
  show(`<h2 id="dialog-title">Đặt hàng</h2>
    <form id="checkout" class="account-form">
      <label>Người nhận <input name="name" value="${escapeHtml(user.name)}" autocomplete="shipping name" required minlength="2" maxlength="80"></label>
      <label>Số điện thoại <input type="tel" name="phone" autocomplete="shipping tel" required pattern="(?:\\+84|0)[0-9]{9}"></label>
      <label>Địa chỉ giao hàng <textarea name="address" autocomplete="shipping street-address" required minlength="8" maxlength="300"></textarea></label>
      <p>Thanh toán khi nhận hàng (COD)<br><strong>Tổng tiền sản phẩm: ${money(bagTotal())}</strong></p>
      <p role="alert" hidden></p>
      <button class="cta">Xác nhận đặt hàng</button>
    </form>`);
}

get('account').addEventListener('click', () => {
  checkoutAfterAuth = false;
  showAccount();
});
accountRequest('auth').then(({ user: account }) => {
  if (!authChanged) setUser(account);
}).catch(() => {});
dialog.addEventListener('cancel', (event) => {
  if (submitting) event.preventDefault();
});
dialog.addEventListener('close', () => { checkoutAfterAuth = false; });
dialog.addEventListener('click', (event) => {
  const button = event.target.closest('[data-auth-mode], [data-checkout]');
  if (!button || submitting) return;
  if (button.hasAttribute('data-checkout')) showCheckout();
  else showAccount(button.dataset.authMode);
});
dialog.addEventListener('submit', async (event) => {
  const form = event.target;
  if (submitting && form.method === 'dialog') {
    event.preventDefault();
    return;
  }
  if (!['login', 'register', 'logout', 'checkout'].includes(form.id)) return;
  event.preventDefault();
  if (submitting) return;
  submitting = true;
  const alert = form.querySelector('[role="alert"]');
  const button = form.querySelector('button');
  button.disabled = true;
  alert.hidden = true;
  try {
    const body = Object.fromEntries(new FormData(form));
    if (form.id === 'checkout') {
      Object.assign(body, { items: state.bag, expectedTotal: bagTotal() });
      const fingerprint = JSON.stringify([user.email, body]);
      const saved = readList('checkout-request')[0];
      // Keep the retry key across reloads without storing delivery details in localStorage.
      const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(fingerprint));
      const fingerprintHash = Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('');
      body.requestId = saved?.fingerprint === fingerprintHash ? saved.id : crypto.randomUUID();
      persist('checkout-request', [{ fingerprint: fingerprintHash, id: body.requestId }]);
      const order = await accountRequest('paymentcod', body);
      state.bag = [];
      persist('bag', state.bag);
      persist('checkout-request', []);
      render();
      show(`<h2 id="dialog-title">Đặt hàng thành công</h2>
        <p>Mã đơn: <code class="order-id">${escapeHtml(order.id)}</code></p>
        <p>Tổng tiền: <strong>${money(order.total)}</strong></p>
        <p>Đơn đang chờ xử lý. Bạn thanh toán khi nhận hàng.</p>`);
    } else {
      authChanged = true;
      setUser((await accountRequest(form.id, body)).user);
      if (checkoutAfterAuth && user) {
        checkoutAfterAuth = false;
        submitting = false;
        showCheckout();
      } else {
        showAccount();
      }
    }
  } catch (error) {
    alert.textContent = error instanceof TypeError || error.name === 'TimeoutError'
      ? 'Chưa kết nối được máy chủ. Vui lòng thử lại.' : error.message;
    alert.hidden = false;
  } finally {
    submitting = false;
    button.disabled = false;
  }
});

function showProduct(product) {
  const sizes = shoeSizes(product);
  const editorial = shoeEditorial[product.id];
  const media = productMedia[product.id];
  const photos = media?.photos?.length ? media.photos : [product.image];
  const name = `${escapeHtml(product.brand)} ${escapeHtml(product.name)}`;
  const originalSize = (size) => `${escapeHtml(product.sizeUnit)} ${escapeHtml(size.source)}`;
  const sizing = sizes.length && !product.soldOut ? `<form id="add-to-bag" data-id="${escapeHtml(product.id)}">
    <fieldset><legend>Chọn kích cỡ</legend><div class="sizes">${sizes.map((size) => `<label><input type="radio" name="size" value="${escapeHtml(size.source)}" required><span>${size.eu ? `EU ${escapeHtml(size.eu)}` : originalSize(size)}</span></label>`).join('')}</div></fieldset>
    <button class="cta dark">THÊM VÀO TÚI <span aria-hidden="true">→</span></button></form>`
    : `<p>${product.soldOut ? 'Sản phẩm đã hết hàng.' : 'Chưa có kích cỡ để đặt hàng.'}</p>`;
  const details = [
    ['Thương hiệu', product.brand], ['Nhu cầu', sports[product.category]], ['Đối tượng', audience[product.audience]],
    ['Màu sản phẩm', product.color], ['Mã sản phẩm', product.id.toUpperCase()], ...(editorial?.specs ?? []),
  ];
  show(`<div class="detail"><div class="shoe-gallery">
    <img id="shoe-gallery-image" src="${escapeHtml(photos[0])}" alt="${name} · ảnh 1">
    ${photos.length > 1 ? `<div class="shoe-thumbnails" role="group" aria-label="Ảnh sản phẩm">
      ${photos.map((photo, index) => `<button type="button" data-shoe-photo="${escapeHtml(photo)}" data-photo-alt="${name} · ảnh ${index + 1}" aria-label="Xem ảnh ${index + 1}" aria-pressed="${index === 0}"><img src="${escapeHtml(photo)}" loading="lazy" alt="" width="54" height="54"></button>`).join('')}
    </div>` : ''}</div>
    <div><p>${escapeHtml(product.brand)} · ${escapeHtml(sports[product.category])}</p><h2 id="dialog-title">${escapeHtml(product.name)}</h2>
    <p>${money(product.price)} ${product.originalPrice ? `<del>${money(product.originalPrice)}</del>` : ''}</p>
    <p>Màu: ${escapeHtml(product.color)}</p>
    ${sizing}<button type="button" class="text-button" data-size-guide>Hướng dẫn chọn size ↓</button></div></div>
    <div class="shoe-sections">
      <details open><summary>Mô tả</summary><p>${escapeHtml(editorial?.description || media?.description || 'Chưa có mô tả cho mẫu này.')}</p></details>
      <details><summary>Thông tin chi tiết</summary><dl class="shoe-specs">${details.map(([label, value]) => `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`).join('')}</dl></details>
      <details id="size-guide"><summary>Hướng dẫn cách chọn size giày</summary>
        <ol><li>Đứng trên tờ giấy đặt trên nền phẳng, mang loại tất bạn thường dùng.</li>
          <li>Đánh dấu điểm sau gót và đầu ngón dài nhất. Đo khoảng cách giữa hai điểm bằng cm.</li>
          <li>Đo cả hai chân và dùng số đo dài hơn để tra bảng của hãng. Nếu nằm giữa hai cỡ, kiểm tra khuyến nghị của mẫu giày.</li></ol>
        ${sizes.length ? `<div class="size-table"><table><caption>Các cỡ ghi nhận cho mẫu này</caption>
          <thead><tr><th scope="col">Cỡ EU</th><th scope="col">Cỡ tại nguồn</th><th scope="col">${product.brand === 'ASICS' ? 'CM theo bảng hãng' : 'Chiều dài tham khảo (cm)'}</th></tr></thead>
          <tbody>${sizes.map((size) => `<tr><td>${escapeHtml(size.eu ?? '—')}</td><td>${originalSize(size)}</td><td>${size.cm == null ? '—' : size.cm.toLocaleString('vi-VN')}</td></tr>`).join('')}</tbody>
        </table></div>` : '<p>Chưa có bảng kích cỡ cho mẫu này.</p>'}
      </details>
    </div>`);
  dialog.classList.add('shoe-dialog');
}

dialog.addEventListener('click', (event) => {
  const photo = event.target.closest('[data-shoe-photo]');
  if (photo) {
    const image = get('shoe-gallery-image');
    image.src = photo.dataset.shoePhoto;
    image.alt = photo.dataset.photoAlt;
    dialog.querySelector('[data-shoe-photo][aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
    photo.setAttribute('aria-pressed', 'true');
    return;
  }
  if (!event.target.closest('[data-size-guide]')) return;
  const guide = get('size-guide');
  guide.open = true;
  guide.querySelector('summary').focus({ preventScroll: true });
  guide.scrollIntoView({ block: 'start' });
});

function showBag() {
  if (!catalog) {
    show('<h2 id="dialog-title">Túi hàng</h2><p>Chưa tải được danh mục để hiển thị túi hàng.</p>');
    return;
  }
  const total = bagTotal();
  show(`<h2 id="dialog-title">Túi hàng</h2>${state.bag.length ? state.bag.map((item, index) => {
    const product = products.find(({ id }) => id === item.id);
    const eu = shoeSizes(product).find((size) => size.source === item.size)?.eu;
    const label = eu ? `EU ${eu}` : `${product.sizeUnit} ${item.size}`;
    return `<article class="bag-item"><img src="${escapeHtml(product.image)}" alt=""><div><strong>${escapeHtml(product.brand)} ${escapeHtml(product.name)}</strong><p>${escapeHtml(label)} · SL ${item.quantity}</p><p>${money(product.price * item.quantity)}</p></div><button data-remove="${index}" aria-label="Xóa ${escapeHtml(product.name)} cỡ ${escapeHtml(label)}">Xóa</button></article>`;
  }).join('') + `<p><strong>Tổng cộng: ${money(total)}</strong></p><button class="cta" data-checkout>Đặt hàng</button>` : '<p class="empty">Túi hàng của bạn đang trống.</p>'}`);
}

function browse({ category = 'all', sport = '', brand = '', query = '', favoritesOnly = false } = {}) {
  Object.assign(state, { category, sport, brand, query, favoritesOnly });
  input.value = query;
  get('menu').setAttribute('aria-expanded', 'false');
  navigation.classList.remove('is-open');
  showShoeMenu();
  render();
  get('catalog').focus({ preventScroll: true });
  get('catalog').scrollIntoView();
}

const categoryButton = (id) => `<button data-category="${id}">${categories[id]}</button>`;
const adultShoes = ['originals', 'bong-da', 'chay-bo', 'tap-luyen', 'ngoai-troi', 'bong-ro', 'golf', 'quan-vot', 'pickleball', 'sneakers', 'sneaker-den', 'di-bo'];
const { dep: _slides, ...shoeOptions } = { ...sports, 'giay-the-thao': 'Giày thể thao' };
navigation.innerHTML = ['nam', 'nu', 'tre-em'].map((category) => {
  const options = category === 'tre-em' ? ['giay-the-thao', 'bong-da'] : adultShoes;
  return `<div class="nav-group">
    <button class="nav-trigger" aria-expanded="false" aria-controls="shoes-${category}">${categories[category]}</button>
    <div class="shoe-menu" id="shoes-${category}" hidden>
      <div class="shoe-menu-content">
        <button class="shoe-menu-title" data-category="${category}" aria-label="Xem tất cả giày ${categories[category]}">Giày</button>
      <ul>${options.map((sport) => `<li><button data-category="${category}" data-sport="${sport}">${shoeOptions[sport]}</button></li>`).join('')}</ul>
      </div>
    </div>
  </div>`;
}).join('') + categoryButton('sale');

const navGroups = [...navigation.querySelectorAll('.nav-group')];
let activeShoeMenu;
function showShoeMenu(group) {
  activeShoeMenu = group;
  for (const item of navGroups) {
    const open = item === group;
    item.querySelector('.nav-trigger').setAttribute('aria-expanded', String(open));
    item.querySelector('.shoe-menu').hidden = !open;
  }
}

const desktopNavigation = matchMedia('(min-width: 921px) and (hover: hover) and (pointer: fine)');
let openedByHover = false;
for (const group of navGroups) {
  group.addEventListener('pointerenter', (event) => {
    if (!desktopNavigation.matches || event.pointerType !== 'mouse' || activeShoeMenu === group) return;
    openedByHover = true;
    showShoeMenu(group);
  });
  group.querySelector('.nav-trigger').addEventListener('click', (event) => {
    const keepOpen = group !== activeShoeMenu || (openedByHover && event.detail > 0);
    openedByHover = false;
    showShoeMenu(keepOpen ? group : undefined);
  });
}
navigation.addEventListener('pointerleave', () => {
  if (openedByHover && !activeShoeMenu?.querySelector('.shoe-menu').contains(document.activeElement)) showShoeMenu();
});
navigation.addEventListener('focusout', (event) => {
  if (!navigation.contains(event.relatedTarget)) showShoeMenu();
});
navigation.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  if (activeShoeMenu) {
    const trigger = activeShoeMenu.querySelector('.nav-trigger');
    showShoeMenu();
    trigger.focus();
  } else if (navigation.classList.contains('is-open')) {
    get('menu').click();
    get('menu').focus();
  }
});
get('filters').innerHTML = Object.keys(categories).map(categoryButton).join('');
const sportOptions = Object.entries(shoeOptions);
get('sport').innerHTML = '<option value="">Tất cả</option>' + sportOptions.map(([id, name]) => `<option value="${id}">${name}</option>`).join('');
get('collections').innerHTML = brands.map(({ brand, image }) => `<button class="tile" data-brand="${escapeHtml(brand)}"><img src="${escapeHtml(image)}" alt="" loading="lazy"><span><strong>${escapeHtml(brand)}</strong><span aria-hidden="true">↗</span></span></button>`).join('');
get('brand').innerHTML = '<option value="">Tất cả</option>' + brands.map(({ brand }) => `<option>${escapeHtml(brand)}</option>`).join('');
for (const key of Object.keys(icons)) get(key).insertAdjacentHTML('afterbegin', icon(key));

document.querySelector('.search').addEventListener('submit', (event) => {
  event.preventDefault();
  browse({ query: input.value.trim() });
});
get('sort').addEventListener('change', render);
get('sport').addEventListener('change', (event) => {
  state.sport = event.target.value;
  render();
});
get('brand').addEventListener('change', (event) => {
  state.brand = event.target.value;
  render();
});
get('menu').addEventListener('click', () => {
  const open = navigation.classList.toggle('is-open');
  if (!open) showShoeMenu();
  get('menu').setAttribute('aria-expanded', String(open));
});
get('favorites').addEventListener('click', () => browse({ favoritesOnly: !state.favoritesOnly }));
get('bag').addEventListener('click', showBag);

document.addEventListener('click', (event) => {
  if (activeShoeMenu && !event.target.closest('.nav-group, #menu')) showShoeMenu();
  const element = event.target.closest('[data-category], [data-sport], [data-brand], [data-product], [data-favorite], [data-remove]');
  if (!element) return;
  const { category, sport, brand, product, favorite, remove } = element.dataset;
  if (category || sport || brand) {
    event.preventDefault();
    if (element.closest('#filters')) {
      state.category = category;
      render();
    } else {
      browse({ category, sport, brand });
    }
  } else if (product) {
    event.preventDefault();
    const item = products.find(({ id }) => id === product);
    if (item) showProduct(item);
    else show('<h2 id="dialog-title">Sản phẩm</h2><p>Chưa có thông tin sản phẩm để hiển thị.</p>');
  } else if (favorite) {
    state.favorites = state.favorites.includes(favorite) ? state.favorites.filter((id) => id !== favorite) : [...state.favorites, favorite];
    persist('favorites', state.favorites);
    render();
    (document.querySelector(`[data-favorite="${favorite}"]`) || get('favorites')).focus({ preventScroll: true });
  } else if (remove !== undefined) {
    state.bag.splice(Number(remove), 1);
    persist('bag', state.bag);
    render();
    showBag();
    dialog.querySelector('[data-remove], .close').focus();
  }
});

let noticeTimer;
dialog.addEventListener('submit', (event) => {
  if (event.target.id !== 'add-to-bag') return;
  event.preventDefault();
  const id = event.target.dataset.id;
  const size = new FormData(event.target).get('size');
  const item = state.bag.find((entry) => entry.id === id && entry.size === size);
  if (item) item.quantity += 1;
  else state.bag.push({ id, size, quantity: 1 });
  persist('bag', state.bag);
  dialog.close();
  render();
  (get('products').querySelector(`[data-product="${id}"]`) || get('bag')).focus({ preventScroll: true });
  clearTimeout(noticeTimer);
  get('notice').hidden = false;
  get('notice').textContent = 'Đã thêm vào túi hàng.';
  noticeTimer = setTimeout(() => { get('notice').hidden = true; }, 2800);
});

render();
