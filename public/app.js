const state = {
  menu: [],
  categories: [],
  activeCategory: "All",
  search: "",
  cart: JSON.parse(localStorage.getItem("bitedash-cart") || "[]")
};

const elements = {
  loader: document.querySelector("#loader"),
  navToggle: document.querySelector("#navToggle"),
  navLinks: document.querySelector("#navLinks"),
  themeToggle: document.querySelector("#themeToggle"),
  cartOpenBtn: document.querySelector("#cartOpenBtn"),
  heroCartBtn: document.querySelector("#heroCartBtn"),
  cartCloseBtn: document.querySelector("#cartCloseBtn"),
  cartDrawer: document.querySelector("#cartDrawer"),
  overlay: document.querySelector("#overlay"),
  categoryFilters: document.querySelector("#categoryFilters"),
  menuGrid: document.querySelector("#menuGrid"),
  searchInput: document.querySelector("#searchInput"),
  cartItems: document.querySelector("#cartItems"),
  cartCount: document.querySelector("#cartCount"),
  subtotalText: document.querySelector("#subtotalText"),
  deliveryText: document.querySelector("#deliveryText"),
  platformText: document.querySelector("#platformText"),
  totalText: document.querySelector("#totalText"),
  drawerTotalText: document.querySelector("#drawerTotalText"),
  clearCartBtn: document.querySelector("#clearCartBtn"),
  checkoutForm: document.querySelector("#checkoutForm"),
  ordersList: document.querySelector("#ordersList"),
  clearOrdersBtn: document.querySelector("#clearOrdersBtn"),
  successModal: document.querySelector("#successModal"),
  successMessage: document.querySelector("#successMessage"),
  successCloseBtn: document.querySelector("#successCloseBtn"),
  toast: document.querySelector("#toast")
};

const money = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0
});

async function fetchJson(url, options = {}) {
  const response = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: "Request failed." }));
    throw new Error(error.message || "Request failed.");
  }

  if (response.status === 204) {
    return null;
  }

  return response.json();
}

function saveCart() {
  localStorage.setItem("bitedash-cart", JSON.stringify(state.cart));
}

function showToast(message) {
  elements.toast.textContent = message;
  elements.toast.classList.add("show");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => {
    elements.toast.classList.remove("show");
  }, 2400);
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => {
    const map = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    };
    return map[char];
  });
}

function cartTotals() {
  const subtotal = state.cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const deliveryFee = subtotal === 0 || subtotal >= 499 ? 0 : 39;
  const platformFee = subtotal === 0 ? 0 : Math.round(subtotal * 0.02);

  return {
    subtotal,
    deliveryFee,
    platformFee,
    total: subtotal + deliveryFee + platformFee
  };
}

function cartQuantity() {
  return state.cart.reduce((sum, item) => sum + item.quantity, 0);
}

async function loadMenu() {
  const params = new URLSearchParams();

  if (state.activeCategory !== "All") {
    params.set("category", state.activeCategory);
  }

  if (state.search) {
    params.set("search", state.search);
  }

  const data = await fetchJson(`/api/menu?${params.toString()}`);
  state.menu = data.items;
  state.categories = data.categories;
  renderCategories();
  renderMenu();
}

function renderCategories() {
  elements.categoryFilters.innerHTML = state.categories
    .map((category) => {
      const activeClass = category === state.activeCategory ? "active" : "";
      return `<button class="filter-button ${activeClass}" type="button" data-category="${escapeHtml(category)}">${escapeHtml(category)}</button>`;
    })
    .join("");
}

function renderMenu() {
  if (!state.menu.length) {
    elements.menuGrid.innerHTML = `<div class="empty-state">No food matched your search. Try another craving.</div>`;
    return;
  }

  elements.menuGrid.innerHTML = state.menu
    .map(
      (item) => `
        <article class="food-card">
          <img class="food-image" src="${escapeHtml(item.image)}" alt="${escapeHtml(item.name)}" loading="lazy" />
          <div class="food-body">
            <div class="food-meta">
              <span>${escapeHtml(item.category)}</span>
              <span>${escapeHtml(item.time)} | ${item.rating}/5</span>
            </div>
            <h3>${escapeHtml(item.name)}</h3>
            <p>${escapeHtml(item.description)}</p>
            <div class="food-footer">
              <span class="price">${money.format(item.price)}</span>
              <button class="primary-button" type="button" data-add="${item.id}">Add to cart</button>
            </div>
          </div>
        </article>
      `
    )
    .join("");
}

function renderCart() {
  const totals = cartTotals();
  elements.cartCount.textContent = cartQuantity();
  elements.subtotalText.textContent = money.format(totals.subtotal);
  elements.deliveryText.textContent = totals.deliveryFee === 0 ? "Free" : money.format(totals.deliveryFee);
  elements.platformText.textContent = money.format(totals.platformFee);
  elements.totalText.textContent = money.format(totals.total);
  elements.drawerTotalText.textContent = money.format(totals.total);

  if (!state.cart.length) {
    elements.cartItems.innerHTML = `<div class="empty-state">Your cart is empty. Add something from the menu.</div>`;
    return;
  }

  elements.cartItems.innerHTML = state.cart
    .map(
      (item) => `
        <article class="cart-item">
          <div>
            <h3>${escapeHtml(item.name)}</h3>
            <p>${money.format(item.price)} each</p>
          </div>
          <div class="cart-controls">
            <div class="qty-row">
              <button class="qty-button" type="button" data-decrease="${item.id}" aria-label="Decrease ${escapeHtml(item.name)}">-</button>
              <strong>${item.quantity}</strong>
              <button class="qty-button" type="button" data-increase="${item.id}" aria-label="Increase ${escapeHtml(item.name)}">+</button>
            </div>
            <button class="remove-button" type="button" data-remove="${item.id}">Remove</button>
          </div>
        </article>
      `
    )
    .join("");
}

async function renderOrders() {
  const orders = await fetchJson("/api/orders");

  if (!orders.length) {
    elements.ordersList.innerHTML = `<div class="empty-state">No orders yet. Placed orders will appear here.</div>`;
    return;
  }

  elements.ordersList.innerHTML = orders
    .map((order) => {
      const created = new Date(order.createdAt).toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short"
      });

      return `
        <article class="order-card">
          <div class="order-top">
            <div>
              <h3>Order #${order.id}</h3>
              <p>${escapeHtml(order.customer.name)} | ${created} | ETA ${escapeHtml(order.eta || "30 min")}</p>
              <p>${escapeHtml(order.customer.address)}</p>
            </div>
            <select class="status-select" data-order-status="${order.id}" aria-label="Update order status">
              ${["Preparing", "Out for delivery", "Delivered"]
                .map((status) => `<option value="${status}" ${status === order.status ? "selected" : ""}>${status}</option>`)
                .join("")}
            </select>
          </div>
          <div class="order-items">
            ${order.items.map((item) => `<span>${item.quantity} x ${escapeHtml(item.name)}</span>`).join("")}
          </div>
          <strong>Total: ${money.format(order.total)}</strong>
        </article>
      `;
    })
    .join("");
}

function openCart() {
  elements.cartDrawer.classList.add("open");
  elements.overlay.classList.add("show");
  elements.cartDrawer.setAttribute("aria-hidden", "false");
  document.body.classList.add("drawer-open");
}

function closeCart() {
  elements.cartDrawer.classList.remove("open");
  elements.overlay.classList.remove("show");
  elements.cartDrawer.setAttribute("aria-hidden", "true");
  document.body.classList.remove("drawer-open");
}

function showSuccess(order) {
  elements.successMessage.textContent = `Order #${order.id} is confirmed. Estimated delivery: ${order.eta}.`;
  elements.successModal.classList.add("show");
  document.body.classList.add("modal-open");
}

function closeSuccess() {
  elements.successModal.classList.remove("show");
  document.body.classList.remove("modal-open");
  document.querySelector("#orders").scrollIntoView({ behavior: "smooth" });
}

function addToCart(id) {
  const food = state.menu.find((item) => item.id === Number(id));
  const existing = state.cart.find((item) => item.id === Number(id));

  if (!food) {
    return;
  }

  if (existing) {
    existing.quantity += 1;
  } else {
    state.cart.push({
      id: food.id,
      name: food.name,
      price: food.price,
      quantity: 1
    });
  }

  saveCart();
  renderCart();
  showToast(`${food.name} added to cart.`);
}

function updateQuantity(id, change) {
  const item = state.cart.find((cartItem) => cartItem.id === Number(id));

  if (!item) {
    return;
  }

  item.quantity += change;

  if (item.quantity <= 0) {
    state.cart = state.cart.filter((cartItem) => cartItem.id !== Number(id));
  }

  saveCart();
  renderCart();
}

function removeFromCart(id) {
  state.cart = state.cart.filter((item) => item.id !== Number(id));
  saveCart();
  renderCart();
}

function setTheme(theme) {
  document.body.classList.toggle("dark", theme === "dark");
  localStorage.setItem("bitedash-theme", theme);
}

elements.navToggle.addEventListener("click", () => {
  elements.navLinks.classList.toggle("open");
});

elements.navLinks.addEventListener("click", () => {
  elements.navLinks.classList.remove("open");
});

elements.themeToggle.addEventListener("click", () => {
  setTheme(document.body.classList.contains("dark") ? "light" : "dark");
});

elements.cartOpenBtn.addEventListener("click", openCart);
elements.heroCartBtn.addEventListener("click", openCart);
elements.cartCloseBtn.addEventListener("click", closeCart);
elements.overlay.addEventListener("click", closeCart);

elements.categoryFilters.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-category]");

  if (!button) {
    return;
  }

  state.activeCategory = button.dataset.category;
  await loadMenu();
});

elements.menuGrid.addEventListener("click", (event) => {
  const button = event.target.closest("[data-add]");

  if (button) {
    addToCart(button.dataset.add);
  }
});

elements.searchInput.addEventListener("input", async (event) => {
  state.search = event.target.value.trim();
  await loadMenu();
});

elements.cartItems.addEventListener("click", (event) => {
  const increase = event.target.closest("[data-increase]");
  const decrease = event.target.closest("[data-decrease]");
  const remove = event.target.closest("[data-remove]");

  if (increase) {
    updateQuantity(increase.dataset.increase, 1);
  }

  if (decrease) {
    updateQuantity(decrease.dataset.decrease, -1);
  }

  if (remove) {
    removeFromCart(remove.dataset.remove);
  }
});

elements.clearCartBtn.addEventListener("click", () => {
  state.cart = [];
  saveCart();
  renderCart();
  showToast("Cart cleared.");
});

elements.checkoutForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!state.cart.length) {
    showToast("Add items before placing an order.");
    openCart();
    return;
  }

  try {
    const formData = new FormData(elements.checkoutForm);
    const customer = Object.fromEntries(formData.entries());
    const order = await fetchJson("/api/orders", {
      method: "POST",
      body: JSON.stringify({
        customer,
        items: state.cart.map((item) => ({ id: item.id, quantity: item.quantity }))
      })
    });

    state.cart = [];
    saveCart();
    elements.checkoutForm.reset();
    renderCart();
    closeCart();
    await renderOrders();
    showSuccess(order);
  } catch (error) {
    showToast(error.message);
  }
});

elements.ordersList.addEventListener("change", async (event) => {
  const select = event.target.closest("[data-order-status]");

  if (!select) {
    return;
  }

  await fetchJson(`/api/orders/${select.dataset.orderStatus}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status: select.value })
  });
  showToast("Order status updated.");
});

elements.clearOrdersBtn.addEventListener("click", async () => {
  await fetchJson("/api/orders", { method: "DELETE" });
  await renderOrders();
  showToast("Orders cleared.");
});

elements.successCloseBtn.addEventListener("click", closeSuccess);

window.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeCart();
    elements.successModal.classList.remove("show");
    document.body.classList.remove("modal-open");
  }
});

async function init() {
  try {
    setTheme(localStorage.getItem("bitedash-theme") || "light");
    renderCart();
    await loadMenu();
    await renderOrders();
  } catch (error) {
    showToast(error.message);
  } finally {
    window.setTimeout(() => elements.loader.classList.add("hidden"), 450);
  }
}

init();
