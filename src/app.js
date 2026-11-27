import { assets, imageFor } from './assets.js';
import { hydratePublicCatalogue } from './backend.js';
import { categories, categoryById, depositFor, money, seedProducts, slugify } from './data.js';
import { addToCart, clearCart, getState, orderReference, removeFromCart, saveCustomRequest, saveOrder, saveProduct, setAnnouncement, setUser, signOut, updateCart } from './store.js';

const $app = document.querySelector('#app');
const whatsapp = '27834288374';
const icon = (name) => ({
  menu: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h18M3 17h18"/></svg>',
  bag: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l-1 12H6L5 8Zm4 0a3 3 0 0 1 6 0"/></svg>',
  user: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c.7-4 3.1-6 8-6s7.3 2 8 6"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>',
  plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  minus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg>',
})[name] || '';

const escapeHtml = (value = '') => String(value).replace(/[&<>'"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[character]);
const route = () => location.pathname.replace(/\/+$/, '') || '/';
const prefersReducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const navigate = (path) => {
  const update = () => { history.pushState({}, '', path); render(); window.scrollTo({ top: 0, behavior: 'instant' }); };
  if (document.startViewTransition && !prefersReducedMotion()) document.startViewTransition(update);
  else update();
};
const productOf = (id) => getState().products.find((product) => product.id === id);
const cartLines = () => getState().cart.map((line) => ({ ...line, product: productOf(line.productId) })).filter((line) => line.product);
const cartTotals = () => cartLines().reduce((totals, line) => ({ total: totals.total + line.product.price * line.quantity, deposit: totals.deposit + depositFor(line.product) * line.quantity }), { total: 0, deposit: 0 });
const externalWhatsapp = (message) => `https://wa.me/${whatsapp}?text=${encodeURIComponent(message)}`;
const cartCount = () => getState().cart.reduce((sum, item) => sum + item.quantity, 0);

function button(label, action, className = 'button', extra = '') { return `<button type="button" class="${className}" data-action="${action}" ${extra}>${label}</button>`; }
function link(label, href, className = '', extra = '') { return `<a href="${href}" class="${className}" data-link ${extra}>${label}</a>`; }
function wordmark(className = '') { return assets.logo ? `<a class="brand-logo ${className}" href="/" data-link aria-label="THEVEGASCLOTHING home"><img src="${assets.logo}" alt="THEVEGASCLOTHING" /></a>` : `<a class="wordmark ${className}" href="/" data-link aria-label="THEVEGASCLOTHING home">THEVEGAS<span>CLOTHING</span></a>`; }

function header() {
  const state = getState();
  return `<div class="announcement"><span>${escapeHtml(state.announcement)}</span><span aria-hidden="true">✦</span><span>JOHANNESBURG, SOUTH AFRICA</span></div>
  <header class="site-header">
    <button class="icon-button menu-button" type="button" data-action="menu" aria-label="Open menu">${icon('menu')}</button>
    ${wordmark()}
    <nav class="desktop-nav" aria-label="Primary navigation">
      ${link('HOME', '/')}${link('COLLECTIONS', '/collections/avant-garde')}${link('SHOP', '/shop')}${link('CUSTOM DESIGNS', '/custom-design')}${link('ABOUT', '/about')}
    </nav>
    <div class="header-actions">
      <a class="icon-button account-button" href="/account" data-link aria-label="Your account">${icon('user')}</a>
      <button class="bag-button" type="button" data-action="cart" aria-label="Open shopping bag">${icon('bag')}<span>(${cartCount()})</span></button>
    </div>
  </header>`;
}

function footer() {
  return `<footer class="footer">
    <div>${wordmark('footer-mark')}<p>Independent South African fashion for people who choose expression over expectation.</p></div>
    <div><b>Explore</b>${link('Shop', '/shop')}${link('Avant Garde', '/collections/avant-garde')}${link('Graphic Street Wear', '/collections/graphic-street-wear')}${link('Silhouette Couture', '/collections/silhouette-couture')}</div>
    <div><b>Contact</b><a href="mailto:thevegasclothingbrandkaceytyla@gmail.com">Email us</a><a href="https://wa.me/${whatsapp}" target="_blank" rel="noreferrer">WhatsApp</a><a href="https://www.instagram.com/thevegasclothing.official/" target="_blank" rel="noreferrer">Instagram</a><a href="https://www.tiktok.com/@thevegasclothing_brand" target="_blank" rel="noreferrer">TikTok</a></div>
    <small>© ${new Date().getFullYear()} THEVEGASCLOTHING. All expressions reserved.</small>
  </footer>`;
}

function drawer() {
  const lines = cartLines(); const totals = cartTotals();
  return `<aside id="cart-drawer" class="drawer" aria-label="Shopping bag" aria-hidden="true"><div class="drawer-head"><span class="eyebrow">YOUR BAG (${cartCount()})</span>${button(icon('close'), 'cart', 'icon-button', 'aria-label="Close shopping bag"')}</div>
  <div class="drawer-lines">${lines.length ? lines.map((line) => `<article class="cart-line"><div class="cart-thumb">${imageFor(line.product.image, line.product.name, line.product.category)}</div><div><a href="/products/${line.product.slug}" data-link>${escapeHtml(line.product.name)}</a><small>${escapeHtml(line.size)} / ${escapeHtml(line.colour)}</small><strong>${money(line.product.price)}</strong><div class="quantity"><button data-action="cart-decrease" data-id="${line.id}" aria-label="Reduce quantity">${icon('minus')}</button><span>${line.quantity}</span><button data-action="cart-increase" data-id="${line.id}" aria-label="Increase quantity">${icon('plus')}</button><button class="text-button" data-action="cart-remove" data-id="${line.id}">Remove</button></div></div></article>`).join('') : '<p class="empty">Your bag is waiting for an expression.</p>'}</div>
  <div class="drawer-summary"><div><span>Subtotal</span><strong>${money(totals.total)}</strong></div><div><span>Due to begin</span><strong>${money(totals.deposit)}</strong></div>${link('CHECK OUT', '/checkout', 'button button-full')}${link('View bag', '/cart', 'text-link')}</div></aside><div id="scrim" class="scrim" data-action="cart"></div>`;
}

function mobileMenu() {
  return `<aside id="mobile-menu" class="mobile-menu" aria-hidden="true"><div class="menu-top">${button(icon('close'), 'menu', 'icon-button', 'aria-label="Close menu"')}</div><nav><a href="/" data-link>Home</a><a href="/shop" data-link>Shop all</a><a href="/collections/avant-garde" data-link>Avant Garde</a><a href="/collections/graphic-street-wear" data-link>Graphic Street Wear</a><a href="/collections/silhouette-couture" data-link>Silhouette Couture</a><a href="/custom-design" data-link>Custom designs</a><a href="/about" data-link>About</a></nav><a href="/account" data-link class="menu-account">Account</a></aside>`;
}

function productCard(product, index = 0) {
  const category = categoryById(product.category);
  return `<article class="product-card reveal" style="--delay:${index * 45}ms"><a href="/products/${product.slug}" data-link class="product-image ${product.category}">${imageFor(product.image, product.name, product.category)}${product.stock < 1 ? '<em>Sold out</em>' : ''}</a><div class="product-meta"><div><small>${category.name}</small><a href="/products/${product.slug}" data-link><h3>${escapeHtml(product.name)}</h3></a></div><strong>${money(product.price)}</strong></div></article>`;
}

function runway(products) {
  const looks = products.slice(0, 3);
  if (looks.length < 3) return '';
  return `<section class="runway-section" data-reveal>
    <div class="runway-heading"><div><p class="eyebrow">THEVEGAS / MOTION STUDY 01</p><h2>Step into the<br><i>afterimage.</i></h2></div><p>Move through the edit in three dimensions. Drag the space, choose a look, make it yours.</p></div>
    <div class="runway-shell">
      <div class="runway-stage" data-runway data-look="0" tabindex="0" role="region" aria-label="Interactive three dimensional fashion runway">
        <div class="runway-atmosphere" aria-hidden="true"><i></i><i></i><i></i></div>
        <div class="runway-floor" aria-hidden="true"></div>
        <div class="runway-track" aria-hidden="true"><span>THEVEGAS</span><span>THEVEGAS</span><span>THEVEGAS</span></div>
        ${looks.map((product, index) => `<a class="runway-look look-${index}" href="/products/${product.slug}" data-link aria-label="View ${escapeHtml(product.name)}"><span class="runway-image">${imageFor(product.image, product.name, product.category)}</span><span class="runway-label"><b>0${index + 1}</b><em>${escapeHtml(product.name)}</em><small>${money(product.price)}</small></span></a>`).join('')}
        <div class="runway-hud"><span class="live-dot">LIVE RUNWAY</span><span>DRAG / SWIPE TO ORBIT</span></div>
        <div class="runway-controls"><button type="button" data-action="runway-prev" aria-label="Previous runway look">←</button><span><b data-runway-count>01</b> / 03</span><button type="button" data-action="runway-next" aria-label="Next runway look">→</button></div>
      </div>
    </div>
  </section>`;
}

function home() {
  const products = getState().products.filter((product) => product.published);
  return `<main id="main">
    <section class="hero"><div class="hero-art" data-parallax>${imageFor(assets.hero, 'Campaign image', 'hero-placeholder')}</div><div class="hero-content"><p class="eyebrow">INDEPENDENT SOUTH AFRICAN FASHION</p><h1 data-kinetic>WE DON'T FOLLOW<br><i>TRENDS.</i> WE CREATE<br>OUR OWN.</h1><p>Created for the uncompromising individual. Designed in Johannesburg.</p><div class="hero-actions">${link('DISCOVER COLLECTIONS', '/collections/avant-garde', 'button')}${link('SHOP THE EDIT', '/shop', 'button button-ghost')}</div></div><span class="scroll-cue">SCROLL TO EXPLORE <i></i></span></section>
    <div class="motion-marquee" aria-hidden="true"><div><span>UNFOLD YOURSELF</span><i>✦</i><span>DESIGNED IN JOHANNESBURG</span><i>✦</i><span>UNFOLD YOURSELF</span><i>✦</i><span>DESIGNED IN JOHANNESBURG</span><i>✦</i></div></div>
    <section class="manifesto section-light" data-reveal><p class="eyebrow">THEVEGASCLOTHING / EST. JOHANNESBURG</p><h2>Fashion is a language.<br><i>Make it yours.</i></h2><p>We build pieces around identity, not the moment. Every silhouette begins with an insistence on individuality, made with craft and intention.</p>${link('OUR STORY', '/about', 'text-link ink')}</section>
    ${runway(products)}
    <section class="collections-section" data-reveal><div class="section-intro"><p class="eyebrow">THE THREE EXPRESSIONS</p><h2>Choose your<br><i>point of view.</i></h2></div><div class="collections-grid">${categories.map((category) => `<article class="collection-card ${category.id}"><div class="collection-art">${imageFor(assets.collections[category.id], category.name, category.id)}</div><div class="collection-content"><span>${category.number}</span><h3>${category.name}</h3><p>${category.line}</p>${link(`EXPLORE ${category.name.toUpperCase()}`, `/collections/${category.id}`, 'text-link')}</div></article>`).join('')}</div></section>
    <section class="latest" data-reveal><div class="section-head"><div><p class="eyebrow">LATEST ARRIVALS</p><h2>New <i>expressions.</i></h2></div>${link('VIEW ALL', '/shop', 'text-link')}</div><div class="product-grid">${products.slice(0, 4).map(productCard).join('')}</div></section>
    <section class="feature-split" data-reveal><div class="feature-art">${imageFor(assets.feature, 'Featured THEVEGASCLOTHING design', 'feature-placeholder')}</div><div class="feature-copy"><p class="eyebrow">MADE WITH INTENTION</p><h2>Not mass.<br><i>Meaningful.</i></h2><p>Small runs. Carefully sourced materials. A process that gives every design its own room to speak.</p>${link('SHOP FEATURED PIECES', '/shop?featured=true', 'button button-light')}</div></section>
    <section class="custom-banner"><p class="eyebrow">BESPOKE / MADE FOR YOU</p><h2>YOUR VISION.<br><i>OUR CRAFT.</i></h2><p>Bring us a reference, an idea or a feeling. We’ll turn it into a piece made around you.</p>${link('REQUEST A CUSTOM DESIGN', '/custom-design', 'button')}</section>
    <section class="social"><div class="section-head"><div><p class="eyebrow">FOLLOW THE PROCESS</p><h2>In the <i>making.</i></h2></div><a class="text-link" href="https://www.instagram.com/thevegasclothing.official/" target="_blank" rel="noreferrer">@THEVEGASCLOTHING.OFFICIAL</a></div><div class="social-grid">${[1, 2, 3, 4].map((number) => imageFor(assets.social[number - 1], `Brand social image ${number}`, `social-placeholder tone-${number}`)).join('')}</div></section>
  </main>`;
}

function collectionPage(category) {
  const products = getState().products.filter((product) => product.category === category.id && product.published);
  return `<main id="main"><section class="collection-hero ${category.id}"><div><p class="eyebrow">COLLECTION ${category.number}</p><h1>${category.name}</h1><p>${category.line.toUpperCase()}</p></div><div class="collection-hero-art">${imageFor(assets.collections[category.id], `${category.name} campaign`, category.id)}</div></section><section class="collection-intro"><p>${category.description}</p><span>DESIGNED TO TAKE UP SPACE. MADE TO BE LIVED IN.</span></section><section class="catalogue collection-catalogue"><div class="section-head"><div><p class="eyebrow">THE EDIT</p><h2>${products.length} <i>pieces.</i></h2></div>${link('SHOP ALL', '/shop', 'text-link')}</div><div class="product-grid">${products.map(productCard).join('') || '<p>New pieces are being prepared.</p>'}</div></section><section class="collection-cta"><h2>Have a different<br><i>vision in mind?</i></h2>${link('REQUEST CUSTOM DESIGN', '/custom-design', 'button button-light')}</section></main>`;
}

function shop() {
  const query = new URLSearchParams(location.search); const category = query.get('category') || ''; const text = query.get('q') || ''; const size = query.get('size') || ''; const colour = query.get('colour') || ''; const price = query.get('price') || ''; const available = query.get('availability') || ''; const featured = query.get('featured') || ''; const sort = query.get('sort') || 'newest';
  const matchesPrice = (product) => !price || (price === 'under-2000' && product.price < 2000) || (price === '2000-4000' && product.price >= 2000 && product.price <= 4000) || (price === 'over-4000' && product.price > 4000);
  let products = getState().products.filter((product) => product.published && (!category || product.category === category) && (!text || `${product.name} ${product.tags.join(' ')}`.toLowerCase().includes(text.toLowerCase())) && (!size || product.sizes.includes(size)) && (!colour || product.colours.includes(colour)) && matchesPrice(product) && (!available || product.stock > 0) && (!featured || product.featured));
  products = products.sort((a, b) => sort === 'low' ? a.price - b.price : sort === 'high' ? b.price - a.price : sort === 'name' ? a.name.localeCompare(b.name) : seedProducts.findIndex((item) => item.id === a.id) - seedProducts.findIndex((item) => item.id === b.id));
  const select = (name, label, options, current) => `<label class="filter"><span>${label}</span><select name="${name}"><option value="">All</option>${options.map((item) => `<option value="${escapeHtml(item.value || item)}" ${current === (item.value || item) ? 'selected' : ''}>${escapeHtml(item.label || item)}</option>`).join('')}</select></label>`;
  return `<main id="main" class="shop-page"><section class="page-heading"><p class="eyebrow">THE COMPLETE EDIT</p><h1>Shop <i>expressions.</i></h1><p>Pieces made in considered quantities. Some pieces are made to order.</p></section><section class="catalogue"><form id="filter-form" class="filters"><label class="search"><span>Search</span><input type="search" name="q" value="${escapeHtml(text)}" placeholder="Search the edit" /></label>${select('category', 'Collection', categories.map((item) => ({ value: item.id, label: item.name })), category)}${select('size', 'Size', [...new Set(getState().products.flatMap((item) => item.sizes))], size)}${select('colour', 'Colour', [...new Set(getState().products.flatMap((item) => item.colours))], colour)}${select('price', 'Price', [{ value: 'under-2000', label: 'Under R2 000' }, { value: '2000-4000', label: 'R2 000–R4 000' }, { value: 'over-4000', label: 'Over R4 000' }], price)}${select('availability', 'Availability', [{ value: 'in-stock', label: 'In stock' }], available)}${select('sort', 'Sort by', [{ value: 'newest', label: 'Newest' }, { value: 'low', label: 'Price: low to high' }, { value: 'high', label: 'Price: high to low' }, { value: 'name', label: 'Name' }], sort)}<button class="filter-submit">Apply</button></form><div class="catalogue-meta"><span>${products.length} pieces</span>${(category || text || size || colour || price || available || featured) ? link('CLEAR FILTERS', '/shop', 'text-link') : ''}</div><div class="product-grid">${products.map(productCard).join('') || '<p class="empty">No pieces meet that brief. Try a different filter.</p>'}</div></section></main>`;
}

function productPage(product) {
  const category = categoryById(product.category); const related = getState().products.filter((item) => item.category === product.category && item.id !== product.id && item.published).slice(0, 3);
  const panel = (title, content) => `<details><summary>${title}<span>+</span></summary><div>${content}</div></details>`;
  return `<main id="main" class="product-page"><div class="breadcrumbs">${link('SHOP', '/shop')}<span>/</span>${link(category.name.toUpperCase(), `/collections/${category.id}`)}<span>/</span><span>${escapeHtml(product.name).toUpperCase()}</span></div><section class="product-layout"><div class="gallery"><div class="gallery-main ${product.category}">${imageFor(product.image, product.name, product.category)}</div><div class="gallery-secondary"><div class="${product.category}">${imageFor(product.gallery?.[1], `${product.name} detail`, product.category)}</div><div class="${product.category}">${imageFor(product.gallery?.[2] || product.image, `${product.name} alternate`, product.category)}</div></div></div><div class="product-info"><p class="eyebrow">${category.name} / ${escapeHtml(product.collection)}</p><h1>${escapeHtml(product.name)}</h1><p class="product-price">${money(product.price)}</p><div class="payment-breakdown"><span>Production deposit</span><b>${money(depositFor(product))}</b><small>${product.depositType === 'full' ? 'Full payment for ready-to-ship pieces' : `Remaining ${money(product.price - depositFor(product))} settled before delivery`}</small></div><form id="add-to-cart" data-product="${product.id}"><fieldset><legend>Size</legend><div class="option-row">${product.sizes.map((value, index) => `<label><input type="radio" name="size" value="${escapeHtml(value)}" ${index === 0 ? 'checked' : ''}/><span>${escapeHtml(value)}</span></label>`).join('')}</div></fieldset><fieldset><legend>Colour</legend><div class="option-row">${product.colours.map((value, index) => `<label><input type="radio" name="colour" value="${escapeHtml(value)}" ${index === 0 ? 'checked' : ''}/><span>${escapeHtml(value)}</span></label>`).join('')}</div></fieldset><div class="product-buy"><label class="quantity-input"><span>Qty</span><input name="quantity" type="number" value="1" min="1" max="${product.stock}" /></label><button class="button" ${product.stock < 1 ? 'disabled' : ''}>${product.stock < 1 ? 'SOLD OUT' : 'ADD TO BAG'}</button></div></form><a class="whatsapp-link" target="_blank" rel="noreferrer" href="${externalWhatsapp(`Hello THEVEGASCLOTHING, I would like to enquire about ${product.name}.`)}">WHATSAPP ABOUT THIS PIECE ${icon('arrow')}</a><div class="accordions">${panel('THE DETAILS', `<p>${escapeHtml(product.materials)}. ${escapeHtml(product.name)} is part of the ${escapeHtml(product.collection)} collection.</p>`)}${panel('PRODUCTION & DELIVERY', `<p>Made in ${escapeHtml(product.productionTime)}. We’ll confirm your production slot once your deposit has been verified.</p>`)}${panel('SIZING', '<p>Choose your usual size, or include your measurements in a custom request for made-to-measure guidance.</p>')}</div></div></section><section class="related"><div class="section-head"><div><p class="eyebrow">CONTINUE THE EDIT</p><h2>More <i>${category.name}.</i></h2></div></div><div class="product-grid">${related.map(productCard).join('')}</div></section></main>`;
}

function cartPage() {
  const lines = cartLines(); const totals = cartTotals();
  return `<main id="main" class="cart-page"><section class="page-heading"><p class="eyebrow">YOUR SELECTION</p><h1>Shopping <i>bag.</i></h1></section>${lines.length ? `<div class="cart-layout"><section class="cart-items">${lines.map((line) => `<article class="bag-item"><div class="bag-art ${line.product.category}">${imageFor(line.product.image, line.product.name, line.product.category)}</div><div><p class="eyebrow">${categoryById(line.product.category).name}</p><a href="/products/${line.product.slug}" data-link><h2>${escapeHtml(line.product.name)}</h2></a><p>${escapeHtml(line.size)} / ${escapeHtml(line.colour)}</p><div class="quantity"><button data-action="cart-decrease" data-id="${line.id}" aria-label="Reduce quantity">${icon('minus')}</button><span>${line.quantity}</span><button data-action="cart-increase" data-id="${line.id}" aria-label="Increase quantity">${icon('plus')}</button></div></div><div class="line-price"><strong>${money(line.product.price * line.quantity)}</strong><button class="text-button" data-action="cart-remove" data-id="${line.id}">Remove</button></div></article>`).join('')}</section><aside class="order-summary"><p class="eyebrow">ORDER SUMMARY</p><div><span>Piece total</span><strong>${money(totals.total)}</strong></div><div><span>Due to begin production</span><strong>${money(totals.deposit)}</strong></div><div class="muted"><span>Outstanding balance</span><span>${money(totals.total - totals.deposit)}</span></div>${link('CONTINUE TO CHECKOUT', '/checkout', 'button button-full')}<a class="whatsapp-link" target="_blank" rel="noreferrer" href="${externalWhatsapp(`Hello THEVEGASCLOTHING, I have a bag enquiry: ${lines.map((line) => `${line.quantity}× ${line.product.name}`).join(', ')}.`)}">ORDER VIA WHATSAPP ${icon('arrow')}</a></aside></div>` : `<section class="empty-state"><h2>Your bag is empty.</h2><p>Find a piece that speaks to you.</p>${link('SHOP THE EDIT', '/shop', 'button')}</section>`}</main>`;
}

function checkout() {
  const lines = cartLines(); const totals = cartTotals();
  if (!lines.length) return `<main id="main"><section class="empty-state"><h1>No pieces to check out.</h1>${link('SHOP THE EDIT', '/shop', 'button')}</section></main>`;
  return `<main id="main" class="checkout-page"><section class="page-heading"><p class="eyebrow">SECURE CHECKOUT</p><h1>Begin the <i>process.</i></h1><p>A deposit reserves your production slot. You’ll receive a clear confirmation before any piece enters production.</p></section><form id="checkout-form" class="checkout-layout"><section class="checkout-form"><fieldset><legend>Contact</legend><div class="field-grid"><label>Full name<input required name="name" autocomplete="name" /></label><label>Email<input required type="email" name="email" autocomplete="email" /></label><label>Phone<input required type="tel" name="phone" autocomplete="tel" /></label></div></fieldset><fieldset><legend>Delivery</legend><div class="delivery-choice"><label><input type="radio" name="fulfilment" value="delivery" checked /> Delivery</label><label><input type="radio" name="fulfilment" value="collection" /> Johannesburg collection</label></div><div class="field-grid address-fields"><label>Country<input required name="country" value="South Africa" autocomplete="country-name" /></label><label>Province<input required name="province" autocomplete="address-level1" /></label><label>City<input required name="city" autocomplete="address-level2" /></label><label>Postal code<input required name="postalCode" autocomplete="postal-code" /></label><label class="wide">Street address<input required name="address" autocomplete="street-address" /></label><label class="wide">Delivery instructions<textarea name="instructions" rows="3" placeholder="Gate code, preferred delivery details…"></textarea></label></div></fieldset><fieldset><legend>Payment method</legend><div class="payment-choice"><label><input type="radio" name="paymentMethod" value="payfast" checked /> PayFast secure checkout <small>Available after merchant keys are configured.</small></label><label><input type="radio" name="paymentMethod" value="eft" /> Manual EFT <small>Proof of payment is reviewed before a payment is verified.</small></label><label><input type="radio" name="paymentMethod" value="whatsapp" /> Confirm through WhatsApp <small>Your order is saved before WhatsApp opens.</small></label></div></fieldset><label class="consent"><input type="checkbox" required /> I understand the deposit amount and production timing.</label><button class="button button-full">PLACE ORDER</button></section><aside class="order-summary"><p class="eyebrow">YOUR DEPOSIT</p>${lines.map((line) => `<div class="summary-line"><span>${line.quantity}× ${escapeHtml(line.product.name)}</span><b>${money(line.product.price * line.quantity)}</b></div>`).join('')}<hr/><div><span>Full order value</span><strong>${money(totals.total)}</strong></div><div><span>Amount to pay now</span><strong>${money(totals.deposit)}</strong></div><div class="muted"><span>Remaining balance</span><span>${money(totals.total - totals.deposit)}</span></div></aside></form></main>`;
}

function customDesign() {
  const fields = (label, name, type = 'text', options = '') => options ? `<label>${label}<select name="${name}" required>${options}</select></label>` : `<label>${label}<input name="${name}" type="${type}" required /></label>`;
  return `<main id="main" class="custom-page"><section class="custom-hero"><div><p class="eyebrow">THE BESPOKE STUDIO</p><h1>Your vision.<br><i>Our craft.</i></h1><p>Start with a reference, a silhouette or a conversation. We’ll review every request personally and issue a quotation before work begins.</p></div><div class="custom-steps"><span>01 / Submit your brief</span><span>02 / Receive a quotation</span><span>03 / Approve & pay deposit</span><span>04 / Production begins</span></div></section><section class="request-section"><form id="custom-form" class="custom-form"><div class="form-heading"><p class="eyebrow">CUSTOM DESIGN REQUEST</p><h2>Tell us what<br><i>you imagine.</i></h2></div><div class="field-grid">${fields('Your name', 'name')}${fields('Email', 'email', 'email')}${fields('Phone number', 'phone', 'tel')}${fields('Request type', 'requestType', 'select', '<option value="original">Original design</option><option value="existing">Adapt an existing THEVEGASCLOTHING piece</option>')}${fields('Garment type', 'garmentType', 'select', '<option>Dress</option><option>Top</option><option>Outerwear</option><option>Trousers</option><option>Set</option><option>Other</option>')}${fields('Preferred size', 'size', 'select', '<option>XS</option><option>S</option><option>M</option><option>L</option><option>XL</option><option>Made to measure</option>')}<label>Preferred colour<input name="colour" required placeholder="e.g. black, ivory, custom" /></label><label>Preferred fabric<input name="fabric" placeholder="Optional" /></label><label class="wide">Your vision<textarea required name="vision" rows="5" placeholder="Describe the garment, occasion, mood and must-have details."></textarea></label><label class="wide">Measurements<textarea name="measurements" rows="4" placeholder="Optional — bust, waist, hip, height, etc."></textarea></label><label class="wide">Reference images <input name="references" type="file" accept="image/*" multiple /><small>Up to 5 image references. Files are only uploaded to private storage after Supabase is configured.</small></label></div><label class="consent"><input type="checkbox" required /> I understand this is a request, not a confirmed order.</label><button class="button">SUBMIT DESIGN REQUEST</button></form></section></main>`;
}

function account() {
  const user = getState().user; const orders = getState().orders.filter((order) => !user || order.customer.email === user.email); const requests = getState().customRequests.filter((request) => !user || request.email === user.email);
  if (!user) return `<main id="main" class="account-page"><section class="page-heading"><p class="eyebrow">YOUR THEVEGAS ACCOUNT</p><h1>Keep your<br><i>expression close.</i></h1></section><div class="auth-grid"><form id="sign-in" class="auth-card"><p class="eyebrow">SIGN IN</p><h2>Welcome back.</h2><label>Email<input type="email" name="email" required /></label><label>Password<input type="password" name="password" required minlength="8" /></label><button class="button">SIGN IN</button><button type="button" class="text-button" data-action="recovery">Forgot password?</button></form><form id="register" class="auth-card"><p class="eyebrow">CREATE ACCOUNT</p><h2>Join the process.</h2><label>Full name<input name="name" required /></label><label>Email<input type="email" name="email" required /></label><label>Password<input type="password" name="password" required minlength="8" /></label><button class="button button-light">CREATE ACCOUNT</button></form></div><p class="integration-note">Account authentication is connected when Supabase credentials are added. Until then, this local preview uses a browser-only session.</p></main>`;
  return `<main id="main" class="account-page"><section class="account-head"><div><p class="eyebrow">YOUR ACCOUNT</p><h1>Hello, <i>${escapeHtml(user.name.split(' ')[0])}.</i></h1></div>${button('SIGN OUT', 'sign-out', 'text-button')}</section><div class="account-stats"><div><span>Orders</span><strong>${orders.length}</strong></div><div><span>Custom requests</span><strong>${requests.length}</strong></div><div><span>Outstanding balance</span><strong>${money(orders.reduce((sum, order) => sum + order.balance, 0))}</strong></div></div><section class="account-lists"><div><p class="eyebrow">ORDERS</p>${orders.length ? orders.map((order) => `<article class="account-row"><span>${order.reference}</span><span>${order.status}</span><strong>${money(order.total)}</strong></article>`).join('') : `<p>No orders yet. ${link('Explore the edit', '/shop')}</p>`}</div><div><p class="eyebrow">CUSTOM DESIGNS</p>${requests.length ? requests.map((request) => `<article class="account-row"><span>${escapeHtml(request.garmentType)}</span><span>${request.status.replaceAll('_', ' ')}</span><strong>${new Date(request.createdAt).toLocaleDateString('en-ZA')}</strong></article>`).join('') : `<p>No design requests yet. ${link('Start a brief', '/custom-design')}</p>`}</div></section></main>`;
}

function admin() {
  const state = getState(); const user = state.user;
  if (!user || user.role !== 'admin') return `<main id="main" class="admin-gate"><p class="eyebrow">RESTRICTED AREA</p><h1>Operations<br><i>dashboard.</i></h1><p>Administrator access is controlled by Supabase roles in production.</p><button class="button" data-action="demo-admin">OPEN LOCAL ADMIN PREVIEW</button><small>This development-only preview does not grant access in production.</small></main>`;
  const totals = { orders: state.orders.length, production: state.orders.filter((order) => order.status === 'production').length, requests: state.customRequests.length, revenue: state.orders.reduce((sum, order) => sum + (order.total - order.balance), 0), outstanding: state.orders.reduce((sum, order) => sum + order.balance, 0) };
  return `<main id="main" class="admin-page"><aside class="admin-nav">${wordmark()}<p>ADMINISTRATION</p><a href="#overview">Overview</a><a href="#products">Products</a><a href="#orders">Orders</a><a href="#requests">Custom requests</a><a href="#content">Content</a><button class="text-button" data-action="sign-out">Sign out</button></aside><section class="admin-main"><div class="admin-title"><div><p class="eyebrow">OPERATIONS</p><h1>Good work,<br><i>${escapeHtml(user.name.split(' ')[0])}.</i></h1></div><span>LOCAL PREVIEW</span></div><div id="overview" class="metric-grid"><div><span>Orders</span><b>${totals.orders}</b></div><div><span>In production</span><b>${totals.production}</b></div><div><span>Deposits received</span><b>${money(totals.revenue)}</b></div><div><span>Outstanding</span><b>${money(totals.outstanding)}</b></div><div><span>Custom requests</span><b>${totals.requests}</b></div></div><section id="orders" class="admin-section"><div class="admin-section-head"><div><p class="eyebrow">ORDERS</p><h2>Order queue</h2></div></div>${state.orders.length ? `<div class="admin-table"><div class="admin-table-head"><span>Reference</span><span>Customer</span><span>Status</span><span>Total</span></div>${state.orders.map((order) => `<div><span>${order.reference}</span><span>${escapeHtml(order.customer.name)}</span><select data-order-status="${order.id}"><option ${order.status === 'new' ? 'selected' : ''}>new</option><option ${order.status === 'deposit_required' ? 'selected' : ''}>deposit_required</option><option ${order.status === 'production' ? 'selected' : ''}>production</option><option ${order.status === 'completed' ? 'selected' : ''}>completed</option></select><span>${money(order.total)}</span></div>`).join('')}</div>` : '<p class="empty">No saved orders yet.</p>'}</section><section id="requests" class="admin-section"><p class="eyebrow">CUSTOM REQUESTS</p><h2>Design brief queue</h2>${state.customRequests.length ? `<div class="admin-table"><div class="admin-table-head"><span>Customer</span><span>Brief</span><span>Status</span><span>Received</span></div>${state.customRequests.map((request) => `<div><span>${escapeHtml(request.name)}</span><span>${escapeHtml(request.garmentType)}</span><span>${request.status.replaceAll('_', ' ')}</span><span>${new Date(request.createdAt).toLocaleDateString('en-ZA')}</span></div>`).join('')}</div>` : '<p class="empty">No custom requests yet.</p>'}</section><section id="products" class="admin-section"><div class="admin-section-head"><div><p class="eyebrow">PRODUCTS</p><h2>Current edit</h2></div><button class="button button-small" data-action="new-product">ADD PRODUCT</button></div><div id="product-editor"></div><div class="admin-table"><div class="admin-table-head"><span>Piece</span><span>Category</span><span>Price</span><span>Availability</span></div>${state.products.map((product) => `<div><span>${escapeHtml(product.name)}</span><span>${categoryById(product.category).name}</span><span>${money(product.price)}</span><span>${product.stock} in stock</span></div>`).join('')}</div></section><section id="content" class="admin-section"><p class="eyebrow">SITE CONTENT</p><h2>Announcement</h2><form id="announcement-form" class="inline-form"><input name="announcement" value="${escapeHtml(state.announcement)}" required /><button class="button button-small">SAVE</button></form><p class="integration-note">Campaigns, featured products and social links are database-backed after the Supabase migration and content queries are connected.</p></section></section></main>`;
}

function about() { return `<main id="main" class="about-page"><section class="about-hero"><p class="eyebrow">THEVEGASCLOTHING / JOHANNESBURG</p><h1>Created outside<br><i>the expected.</i></h1><p>THEVEGASCLOTHING is Kacey Tyla’s independent fashion house—built for personal expression, distinctive form and the stories clothes carry when they become yours.</p></section><section class="about-art">${imageFor(assets.story, 'THEVEGASCLOTHING story', 'story-placeholder')}</section><section class="about-copy"><div><p class="eyebrow">OUR POSITION</p><h2>Fashion that<br><i>makes room.</i></h2></div><p>We value originality over noise, material over excess and the patient work behind a memorable silhouette. The studio moves between graphic streetwear, experimental forms and couture-influenced pieces—with custom work at its heart.</p></section><section class="about-contact"><div><p class="eyebrow">WORK WITH US</p><h2>Let’s make<br><i>something personal.</i></h2></div><div>${link('START A CUSTOM REQUEST', '/custom-design', 'button')}&nbsp;<a class="button button-light" href="https://wa.me/${whatsapp}" target="_blank" rel="noreferrer">WHATSAPP THE STUDIO</a></div></section></main>`; }

function confirmation(reference) {
  const order = getState().orders.find((item) => item.reference === reference); if (!order) return `<main id="main"><section class="empty-state"><h1>We couldn’t find that order.</h1>${link('RETURN HOME', '/', 'button')}</section></main>`;
  const message = `Hello THEVEGASCLOTHING, I have placed order ${order.reference}. ${order.lines.map((line) => `${line.quantity}× ${line.name} (${line.size}/${line.colour})`).join(', ')}. Deposit due: ${money(order.deposit)}.`;
  return `<main id="main" class="confirmation"><p class="eyebrow">ORDER SAVED</p><h1>Thank you.<br><i>We have your brief.</i></h1><p>Your order reference is <strong>${order.reference}</strong>. Your deposit of <strong>${money(order.deposit)}</strong> is not marked as paid until confirmed by the payment provider or our team.</p><div class="confirmation-details"><span>Order value <b>${money(order.total)}</b></span><span>Deposit due now <b>${money(order.deposit)}</b></span><span>Balance before delivery <b>${money(order.balance)}</b></span></div>${order.paymentMethod === 'whatsapp' ? `<a class="button" href="${externalWhatsapp(message)}" target="_blank" rel="noreferrer">CONTINUE IN WHATSAPP</a>` : `<p class="integration-note">${order.paymentMethod === 'payfast' ? 'PayFast checkout is enabled when merchant credentials and the secure Edge Functions are deployed.' : 'Our team will send EFT instructions and review any proof of payment manually.'}</p>`}${link('CONTINUE EXPLORING', '/shop', 'text-link')}</main>`;
}

function page() {
  const path = route();
  if (path === '/') return home(); if (path === '/shop') return shop(); if (path === '/cart') return cartPage(); if (path === '/checkout') return checkout(); if (path === '/custom-design') return customDesign(); if (path === '/account') return account(); if (path === '/admin') return admin(); if (path === '/about') return about();
  if (path.startsWith('/collections/')) { const category = categoryById(path.split('/').pop()); return category ? collectionPage(category) : notFound(); }
  if (path.startsWith('/products/')) { const product = getState().products.find((item) => item.slug === path.split('/').pop()); return product ? productPage(product) : notFound(); }
  if (path.startsWith('/order/')) return confirmation(path.split('/').pop()); return notFound();
}
function notFound() { return `<main id="main"><section class="empty-state"><p class="eyebrow">404</p><h1>That page is<br><i>out of the frame.</i></h1>${link('RETURN HOME', '/', 'button')}</section></main>`; }

let stopMotion = () => {};
function render() {
  stopMotion();
  document.title = `${route() === '/' ? 'THEVEGASCLOTHING — Made Different' : 'THEVEGASCLOTHING'} `;
  $app.innerHTML = `${header()}${page()}${footer()}${drawer()}${mobileMenu()}`;
  syncCheckoutDelivery();
  stopMotion = setupMotion();
}
function toggle(id) { const element = document.querySelector(id); const active = element.classList.toggle('open'); element.setAttribute('aria-hidden', String(!active)); if (id === '#cart-drawer') document.querySelector('#scrim').classList.toggle('open', active); document.body.classList.toggle('locked', active); }
function notify(message) { const element = document.createElement('div'); element.className = 'toast'; element.textContent = message; document.body.append(element); setTimeout(() => element.remove(), 2600); }

function shiftRunway(stage, direction) {
  if (!stage) return;
  const next = (Number(stage.dataset.look || 0) + direction + 3) % 3;
  stage.dataset.look = String(next);
  const count = stage.querySelector('[data-runway-count]');
  if (count) count.textContent = `0${next + 1}`;
}

function setupMotion() {
  if (prefersReducedMotion()) return () => {};
  const cleanups = [];
  document.body.classList.add('motion-ready');
  const revealTargets = document.querySelectorAll('[data-reveal], .product-card.reveal');
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (entry.isIntersecting) { entry.target.classList.add('in-view'); observer.unobserve(entry.target); }
    }), { threshold: 0.12, rootMargin: '0px 0px -30px' });
    revealTargets.forEach((target) => observer.observe(target));
    cleanups.push(() => observer.disconnect());
  } else revealTargets.forEach((target) => target.classList.add('in-view'));

  const parallax = document.querySelectorAll('[data-parallax]');
  if (parallax.length) {
    let frame;
    const updateParallax = () => {
      frame = undefined;
      parallax.forEach((element) => {
        const distance = element.getBoundingClientRect().top;
        element.style.setProperty('--parallax-y', `${Math.max(-52, Math.min(42, distance * -0.08))}px`);
      });
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(updateParallax); };
    updateParallax(); window.addEventListener('scroll', onScroll, { passive: true });
    cleanups.push(() => { window.removeEventListener('scroll', onScroll); if (frame) cancelAnimationFrame(frame); });
  }

  document.querySelectorAll('[data-runway]').forEach((stage) => {
    let startX = 0; let startY = 0; let moved = false; let pointerDown = false;
    const setTilt = (event) => {
      const rect = stage.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - 0.5;
      const y = (event.clientY - rect.top) / rect.height - 0.5;
      stage.style.setProperty('--orbit-x', `${x * 9}deg`);
      stage.style.setProperty('--orbit-y', `${y * -6}deg`);
    };
    const resetTilt = () => { stage.style.setProperty('--orbit-x', '0deg'); stage.style.setProperty('--orbit-y', '0deg'); };
    const down = (event) => { pointerDown = true; startX = event.clientX; startY = event.clientY; moved = false; stage.setPointerCapture?.(event.pointerId); };
    const move = (event) => { if (pointerDown && (Math.abs(event.clientX - startX) > 12 || Math.abs(event.clientY - startY) > 12)) moved = true; setTilt(event); };
    const up = (event) => { if (pointerDown && moved && Math.abs(event.clientX - startX) > 42) shiftRunway(stage, event.clientX < startX ? 1 : -1); pointerDown = false; resetTilt(); };
    const keydown = (event) => { if (event.key === 'ArrowRight') shiftRunway(stage, 1); if (event.key === 'ArrowLeft') shiftRunway(stage, -1); };
    stage.addEventListener('pointerleave', resetTilt);
    stage.addEventListener('pointerdown', down); stage.addEventListener('pointermove', move); stage.addEventListener('pointerup', up);
    stage.addEventListener('keydown', keydown);
    cleanups.push(() => { stage.removeEventListener('pointerleave', resetTilt); stage.removeEventListener('pointerdown', down); stage.removeEventListener('pointermove', move); stage.removeEventListener('pointerup', up); stage.removeEventListener('keydown', keydown); });
  });
  return () => cleanups.forEach((cleanup) => cleanup());
}

document.addEventListener('pointerdown', (event) => {
  if (prefersReducedMotion()) return;
  const surface = event.target.closest('button, .button');
  if (!surface || surface.disabled) return;
  const rect = surface.getBoundingClientRect(); const ripple = document.createElement('span');
  ripple.className = 'surface-ripple';
  ripple.style.width = ripple.style.height = `${Math.max(rect.width, rect.height) * 1.8}px`;
  ripple.style.left = `${event.clientX - rect.left}px`; ripple.style.top = `${event.clientY - rect.top}px`;
  surface.append(ripple); ripple.addEventListener('animationend', () => ripple.remove(), { once: true });
});

document.addEventListener('click', (event) => {
  const linkElement = event.target.closest('[data-link]'); if (linkElement && linkElement.origin === location.origin) { event.preventDefault(); navigate(linkElement.getAttribute('href')); return; }
  const actionElement = event.target.closest('[data-action]'); if (!actionElement) return; const action = actionElement.dataset.action; const id = actionElement.dataset.id;
  if (action === 'cart') toggle('#cart-drawer'); if (action === 'menu') toggle('#mobile-menu');
  if (action === 'runway-next') shiftRunway(actionElement.closest('.runway-stage'), 1);
  if (action === 'runway-prev') shiftRunway(actionElement.closest('.runway-stage'), -1);
  if (action === 'cart-remove') { removeFromCart(id); refreshCartInteraction(); notify('Removed from your bag.'); }
  if (action === 'cart-increase') { const line = getState().cart.find((item) => item.id === id); updateCart(id, line.quantity + 1); refreshCartInteraction(); }
  if (action === 'cart-decrease') { const line = getState().cart.find((item) => item.id === id); updateCart(id, line.quantity - 1); refreshCartInteraction(); }
  if (action === 'sign-out') { signOut(); navigate('/'); notify('You have signed out.'); }
  if (action === 'recovery') notify('Password recovery will send through Supabase once email settings are configured.');
  if (action === 'demo-admin') { setUser({ name: 'Studio Administrator', email: 'admin@thevegasclothing.local', role: 'admin' }); render(); }
  if (action === 'new-product') productEditor();
});

document.addEventListener('submit', (event) => {
  const form = event.target;
  if (form.id === 'filter-form') { event.preventDefault(); const params = new URLSearchParams(new FormData(form)); [...params.entries()].forEach(([key, value]) => !value && params.delete(key)); navigate(`/shop${params.toString() ? `?${params}` : ''}`); }
  if (form.id === 'add-to-cart') { event.preventDefault(); const data = new FormData(form); addToCart({ productId: form.dataset.product, size: data.get('size'), colour: data.get('colour'), quantity: Number(data.get('quantity')) }); notify('Added to your bag.'); render(); toggle('#cart-drawer'); }
  if (form.id === 'checkout-form') { event.preventDefault(); const data = Object.fromEntries(new FormData(form)); const lines = cartLines(); const totals = cartTotals(); const ref = orderReference(getState().orders.length); const order = { id: crypto.randomUUID(), reference: ref, createdAt: new Date().toISOString(), status: 'new', paymentStatus: 'pending', paymentMethod: data.paymentMethod, customer: { name: data.name, email: data.email, phone: data.phone }, delivery: { fulfilment: data.fulfilment, country: data.country, province: data.province, city: data.city, postalCode: data.postalCode, address: data.address, instructions: data.instructions }, lines: lines.map((line) => ({ productId: line.productId, name: line.product.name, size: line.size, colour: line.colour, quantity: line.quantity, unitPrice: line.product.price })), total: totals.total, deposit: totals.deposit, balance: totals.total - totals.deposit }; saveOrder(order); clearCart(); navigate(`/order/${ref}`); }
  if (form.id === 'custom-form') { event.preventDefault(); const data = Object.fromEntries(new FormData(form)); const request = { id: crypto.randomUUID(), createdAt: new Date().toISOString(), status: 'pending_review', ...data, references: [...form.elements.references.files].map((file) => file.name) }; saveCustomRequest(request); form.reset(); notify('Your design request is safely saved.'); navigate('/account'); }
  if (form.id === 'sign-in' || form.id === 'register') { event.preventDefault(); const data = Object.fromEntries(new FormData(form)); setUser({ name: data.name || data.email.split('@')[0], email: data.email, role: 'customer' }); navigate('/account'); notify(form.id === 'register' ? 'Account preview created.' : 'Welcome back.'); }
  if (form.id === 'announcement-form') { event.preventDefault(); setAnnouncement(new FormData(form).get('announcement')); notify('Announcement updated.'); render(); }
  if (form.id === 'product-form') { event.preventDefault(); const data = Object.fromEntries(new FormData(form)); const product = { id: crypto.randomUUID(), slug: slugify(data.name), name: data.name, category: data.category, collection: data.collection || 'Unassigned', price: Number(data.price), depositType: data.depositType, depositValue: Number(data.depositValue), sizes: data.sizes.split(',').map((item) => item.trim()).filter(Boolean), colours: data.colours.split(',').map((item) => item.trim()).filter(Boolean), materials: data.materials || 'To be confirmed', productionTime: data.productionTime || 'To be confirmed', stock: Number(data.stock), featured: false, published: true, tags: [] }; saveProduct(product); notify('Product saved to this preview.'); render(); }
});

document.addEventListener('change', (event) => {
  if (event.target.name === 'fulfilment' && event.target.closest('#checkout-form')) syncCheckoutDelivery();
});

function productEditor() { const target = document.querySelector('#product-editor'); if (!target) return; target.innerHTML = `<form id="product-form" class="product-form"><label>Piece name<input name="name" required /></label><label>Category<select name="category">${categories.map((category) => `<option value="${category.id}">${category.name}</option>`).join('')}</select></label><label>Price (ZAR)<input name="price" type="number" min="0" required /></label><label>Stock<input name="stock" type="number" min="0" required value="0" /></label><label>Collection<input name="collection" /></label><label>Deposit<select name="depositType"><option value="percent">Percentage</option><option value="fixed">Fixed</option><option value="full">Full payment</option></select></label><label>Deposit value<input name="depositValue" type="number" min="0" value="50" /></label><label>Sizes <input name="sizes" value="S, M, L" required /></label><label>Colours <input name="colours" value="Black" required /></label><label>Materials <input name="materials" /></label><label>Production time <input name="productionTime" /></label><button class="button button-small">SAVE PRODUCT</button></form>`; target.scrollIntoView({ behavior: 'smooth', block: 'center' }); }

function refreshCartInteraction() { const drawerOpen = document.querySelector('#cart-drawer')?.classList.contains('open'); render(); if (drawerOpen) toggle('#cart-drawer'); }
function syncCheckoutDelivery() { const form = document.querySelector('#checkout-form'); if (!form) return; const collection = form.elements.fulfilment.value === 'collection'; const fields = form.querySelector('.address-fields'); fields?.classList.toggle('disabled', collection); fields?.querySelectorAll('input, textarea').forEach((field) => { field.disabled = collection; field.required = !collection && field.name !== 'instructions'; }); }

window.addEventListener('popstate', render);
render();
hydratePublicCatalogue().then((hydrated) => { if (hydrated) render(); });

function introduceBrand() {
  if (sessionStorage.getItem('tvc-intro-seen')) return;
  const loader = document.createElement('div');
  loader.className = 'intro-loader';
  loader.setAttribute('aria-live', 'polite');
  loader.innerHTML = `<div>${assets.logo ? `<img src="${assets.logo}" alt="THEVEGASCLOTHING" />` : '<strong>THEVEGAS<span>CLOTHING</span></strong>'}<i aria-hidden="true"></i><small>LOADING THE EDIT</small></div>`;
  document.body.append(loader);
  const finish = () => {
    sessionStorage.setItem('tvc-intro-seen', 'true');
    loader.classList.add('is-ready');
    loader.addEventListener('transitionend', () => loader.remove(), { once: true });
  };
  if (document.readyState === 'complete') requestAnimationFrame(finish);
  else window.addEventListener('load', finish, { once: true });
}
introduceBrand();
