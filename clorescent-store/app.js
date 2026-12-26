import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getFirestore, collection, getDocs, addDoc, deleteDoc, doc, updateDoc, getDoc } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";

const firebaseConfig = {
apiKey: "AIzaSyCJdUrbSiXXHZqzLEmm74QKUBtD-dPdyFY",
authDomain: "clorescent-store.firebaseapp.com",
projectId: "clorescent-store",
storageBucket: "clorescent-store.appspot.com",
messagingSenderId: "5631023569",
appId: "1:5631023569:web:0315b7fb099dcb32bce8f0",
measurementId: "G-RRVHYV8VR9"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

const IMGBB_API_KEY = "22231f98b027d891d0bc09bad6f73fcd";

// EMAILJS CREDENTIALS
const EMAILJS_SERVICE_ID = "service_43hk2ip";
const EMAILJS_TEMPLATE_ID = "template_r9gkvo6";
const EMAILJS_PUBLIC_KEY = "hl6W_FfJWT9geIBZJ";

let cart = [];
let allProductsList = [];
let allOrdersList = [];
let filteredOrdersList = [];
let currentOrdersPage = 1;
const ordersPerPage = 5;
let currentSelectedOrder = null;
let activeStatusFilter = "all";
let activeBrandFilter = "all";
let selectedProductForDetails = null;

const isStorePage = document.getElementById("product-container") !== null;
const isAdminPage = document.getElementById("admin-login-card") !== null;

function showNotification(title, message, isError = false) {
const toast = document.getElementById("toast-notification");
const toastTitle = document.getElementById("toast-title");
const toastMsg = document.getElementById("toast-message");
const toastIcon = document.getElementById("toast-icon");
const toastCloseBtn = document.getElementById("toast-close-btn");

if (!toast) return;

toastTitle.innerText = title;
toastMsg.innerText = message;

if (isError) {
toastIcon.className = "toast-icon error";
toastIcon.innerHTML = '<i class="fa-solid fa-circle-xmark"></i>';
} else {
toastIcon.className = "toast-icon";
toastIcon.innerHTML = '<i class="fa-solid fa-circle-check"></i>';
}

toast.style.display = "flex";
toastCloseBtn.onclick = function() { toast.style.display = "none"; };
window.onclick = function(e) { if (e.target === toast) toast.style.display = "none"; };
}

async function uploadToImgBB(file) {
const formData = new FormData();
formData.append("image", file);

const uploadUrl = "https://api.imgbb.com/1/upload?key=" + IMGBB_API_KEY;
const response = await fetch(uploadUrl, { method: "POST", body: formData });
const data = await response.json();
if (data.success) return data.data.url;
else throw new Error("Failed to upload image");
}

if (isStorePage) {
fetchStoreProducts();
setupCartControls();
setupFilterButtons();
setupSearchInput();
setupFaqAccordion();
setupDetailsModal();
setupAdvancedCheckout();
setupLocalAddressCascade();
setupOrderTracking(); // BAGO: Track Order
}

// ==========================================
// 1. STOREFRONT: TRACK ORDER FUNCTION
// ==========================================
function setupOrderTracking() {
const openBtn = document.getElementById("open-track-btn");
const modal = document.getElementById("track-order-modal");
const closeBtn = document.getElementById("close-track-modal");
const searchBtn = document.getElementById("track-search-btn");
const input = document.getElementById("track-input");
const resultContainer = document.getElementById("track-result-container");

if (!openBtn || !modal) return;

openBtn.onclick = () => {
modal.style.display = "flex";
if (resultContainer) resultContainer.innerHTML = "";
if (input) input.value = "";
};
if (closeBtn) closeBtn.onclick = () => modal.style.display = "none";

if (searchBtn) {
searchBtn.onclick = async () => {
const query = input ? input.value.trim().toLowerCase() : "";
if (!query) {
if (resultContainer) resultContainer.innerHTML = '<p style="color: #ff4655; font-size: 13px;">Maglagay muna ng Order ID o Email.</p>';
return;
}

if (resultContainer) resultContainer.innerHTML = '<p style="color: #00f0ff; font-size: 13px;">Searching order...</p>';

try {
const snapshot = await getDocs(collection(db, "orders"));
const matches = [];

snapshot.forEach(docSnap => {
const data = docSnap.data();
const fullId = docSnap.id.toLowerCase();
const shortId = fullId.slice(0, 8);
const email = (data.customer && data.customer.email) ? data.customer.email.toLowerCase() : "";

if (fullId === query || shortId === query || email === query) {
matches.push({ id: docSnap.id, ...data });
}
});

if (matches.length === 0) {
resultContainer.innerHTML = '<p style="color: #ff4655; font-size: 13px;">Walang nahanap na order. I-check ang Order ID o Email.</p>';
return;
}

resultContainer.innerHTML = matches.map(order => {
const status = order.status || "Pending for Approval";
let badgeColor = "#e3a833";
if (status === "Pending for Payment") badgeColor = "#f39c12";
if (status === "Payment Received" || status === "Approved") badgeColor = "#00f0ff";
if (status === "Shipped") badgeColor = "#3498db";
if (status === "Completed") badgeColor = "#2ecc71";
if (status === "Declined") badgeColor = "#ff4655";

return `
<div style="background: #141f29; border: 1px solid #23313d; border-left: 3px solid ${badgeColor}; border-radius: 6px; padding: 14px; margin-bottom: 10px;">
<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
<strong style="color: #fff; font-size: 13px;">#${order.id.slice(0, 8).toUpperCase()}</strong>
<span style="background: rgba(255,255,255,0.08); color: ${badgeColor}; padding: 3px 8px; border-radius: 4px; font-size: 11px; font-weight: bold; text-transform: uppercase;">${status}</span>
</div>
<p style="margin: 2px 0; font-size: 12px; color: #8b978f;">Customer: <strong style="color: #ece8e1;">${order.customer?.name || 'N/A'}</strong></p>
<p style="margin: 2px 0; font-size: 12px; color: #8b978f;">Total: <strong style="color: #00f0ff;">₱${Number(order.total).toLocaleString()}</strong></p>
<p style="margin: 2px 0; font-size: 11px; color: #8b978f;">Placed: ${order.createdAt || 'N/A'}</p>
</div>
`;
}).join("");

} catch (err) {
console.error("Track Order Error:", err);
resultContainer.innerHTML = '<p style="color: #ff4655; font-size: 13px;">Error fetching order status.</p>';
}
};
}
}

// ==========================================
// 2. LOCAL PHILIPPINE ADDRESS CASCADE
// ==========================================
async function setupLocalAddressCascade() {
const regionSelect = document.getElementById("cust-region");
const provinceSelect = document.getElementById("cust-province");
const citySelect = document.getElementById("cust-city");
const brgySelect = document.getElementById("cust-brgy");

if (!regionSelect) return;

let regionsData = [];
let provincesData = [];
let citiesData = [];
let barangaysData = [];

try {
const [regRes, provRes, cityRes, brgyRes] = await Promise.all([
fetch("./region.json"),
fetch("./province.json"),
fetch("./city.json"),
fetch("./barangay.json")
]);

regionsData = await regRes.json();
provincesData = await provRes.json();
citiesData = await cityRes.json();
barangaysData = await brgyRes.json();

regionSelect.innerHTML = '<option value="">Select Region...</option>';
regionsData.sort((a, b) => a.region_name.localeCompare(b.region_name)).forEach(reg => {
const opt = document.createElement("option");
opt.value = reg.region_code;
opt.textContent = reg.region_name;
opt.setAttribute("data-name", reg.region_name);
regionSelect.appendChild(opt);
});
} catch (err) {
console.error("Error loading JSON address files:", err);
regionSelect.innerHTML = '<option value="">Error loading regions</option>';
return;
}

regionSelect.addEventListener("change", function() {
const selectedRegionCode = regionSelect.value;

provinceSelect.innerHTML = '<option value="">Select Province...</option>';
citySelect.innerHTML = '<option value="">Select City First...</option>';
brgySelect.innerHTML = '<option value="">Select Barangay First...</option>';

citySelect.disabled = true;
brgySelect.disabled = true;

if (!selectedRegionCode) {
provinceSelect.disabled = true;
return;
}

const filteredProvinces = provincesData.filter(p => p.region_code === selectedRegionCode);

if (filteredProvinces.length === 0) {
provinceSelect.innerHTML = '<option value="NCR">Metro Manila (NCR)</option>';
provinceSelect.disabled = false;
provinceSelect.dispatchEvent(new Event("change"));
} else {
filteredProvinces.sort((a, b) => a.province_name.localeCompare(b.province_name)).forEach(prov => {
const opt = document.createElement("option");
opt.value = prov.province_code;
opt.textContent = prov.province_name;
opt.setAttribute("data-name", prov.province_name);
provinceSelect.appendChild(opt);
});
provinceSelect.disabled = false;
}
});

provinceSelect.addEventListener("change", function() {
const selectedRegionCode = regionSelect.value;
const selectedProvinceCode = provinceSelect.value;

citySelect.innerHTML = '<option value="">Select City / Municipality...</option>';
brgySelect.innerHTML = '<option value="">Select Barangay First...</option>';

brgySelect.disabled = true;

if (!selectedProvinceCode) {
citySelect.disabled = true;
return;
}

let filteredCities = [];
if (selectedProvinceCode === "NCR") {
filteredCities = citiesData.filter(c => c.region_code === selectedRegionCode);
} else {
filteredCities = citiesData.filter(c => c.province_code === selectedProvinceCode);
}

citySelect.innerHTML = '<option value="">Select City / Municipality...</option>';
filteredCities.sort((a, b) => a.city_name.localeCompare(b.city_name)).forEach(city => {
const opt = document.createElement("option");
opt.value = city.city_code;
opt.textContent = city.city_name;
opt.setAttribute("data-name", city.city_name);
citySelect.appendChild(opt);
});
citySelect.disabled = false;
});

citySelect.addEventListener("change", function() {
const selectedCityCode = citySelect.value;

brgySelect.innerHTML = '<option value="">Select Barangay...</option>';

if (!selectedCityCode) {
brgySelect.disabled = true;
return;
}

const filteredBarangays = barangaysData.filter(b => b.city_code === selectedCityCode);

filteredBarangays.sort((a, b) => a.brgy_name.localeCompare(b.brgy_name)).forEach(brgy => {
const opt = document.createElement("option");
opt.value = brgy.brgy_name;
opt.textContent = brgy.brgy_name;
brgySelect.appendChild(opt);
});
brgySelect.disabled = false;
});
}

function setupSearchInput() {
const searchInput = document.getElementById("search-input");
if (!searchInput) return;

searchInput.addEventListener("input", function(e) {
const query = e.target.value.toLowerCase().trim();
filterAndRenderStorefront(query);
});
}

function filterAndRenderStorefront(searchQuery = "") {
let filtered = allProductsList.slice();

if (activeBrandFilter !== "all") {
filtered = filtered.filter(p => {
const brandMatch = p.brand && p.brand.toLowerCase() === activeBrandFilter.toLowerCase();
const nameMatch = p.name && p.name.toLowerCase().includes(activeBrandFilter.toLowerCase());
return brandMatch || nameMatch;
});
}

if (searchQuery !== "") {
filtered = filtered.filter(p => {
const nameMatch = p.name && p.name.toLowerCase().includes(searchQuery);
const descMatch = p.description && p.description.toLowerCase().includes(searchQuery);
const brandMatch = p.brand && p.brand.toLowerCase().includes(searchQuery);
return nameMatch || descMatch || brandMatch;
});
}

renderProducts(filtered);
}

function setupFaqAccordion() {
const faqQuestions = document.querySelectorAll(".faq-question");
faqQuestions.forEach(function(question) {
question.addEventListener("click", function() {
const faqItem = question.parentElement;
document.querySelectorAll(".faq-item").forEach(function(item) {
if (item !== faqItem) item.classList.remove("active");
});
faqItem.classList.toggle("active");
});
});
}

async function fetchStoreProducts() {
const container = document.getElementById("product-container");
if (!container) return;
container.innerHTML = '<p style="text-align: center; color: #00f0ff;">Loading Fragrances...</p>';

try {
const querySnapshot = await getDocs(collection(db, "products"));

if (querySnapshot.empty) {
await seedInitialProducts();
return fetchStoreProducts();
}

allProductsList = [];
querySnapshot.forEach(function(docSnap) {
allProductsList.push(Object.assign({ id: docSnap.id }, docSnap.data()));
});

filterAndRenderStorefront();
} catch (err) {
console.error(err);
container.innerHTML = '<p style="color: #ff4655;">Error loading products.</p>';
}
}

function renderProducts(productsToDisplay) {
const container = document.getElementById("product-container");
if (!container) return;
container.innerHTML = "";

if (productsToDisplay.length === 0) {
container.innerHTML = '<p style="text-align: center; color: #8b978f; grid-column: 1/-1;">No fragrances found matching your search.</p>';
return;
}

productsToDisplay.forEach(function(product) {
const stock = product.stock !== undefined ? product.stock : 10;
const sold = product.sold !== undefined ? product.sold : 0;
const imgUrl = product.image || "https://via.placeholder.com/200";
const descText = product.description || "";
const formattedPrice = Number(product.price).toLocaleString();

const card = document.createElement("div");
card.className = "product-card";

let buttonHtml = "";
if (stock > 0) {
buttonHtml = '<button class="add-to-cart" data-id="' + product.id + '"><i class="fa-solid fa-cart-plus"></i> Add to Cart</button>';
} else {
buttonHtml = '<button class="add-to-cart btn-preorder" data-id="' + product.id + '" style="background: rgba(227, 168, 51, 0.15); color: #e3a833; border: 1px solid #e3a833; font-weight: bold; cursor: pointer;"><i class="fa-solid fa-clock"></i> Pre-Order Now</button>';
}

const stockBadge = stock > 0
? '<span class="stock-count"><i class="fa-solid fa-boxes-stacked"></i> Stock: ' + stock + '</span>'
: '<span class="stock-count" style="color: #e3a833;"><i class="fa-solid fa-hourglass-half"></i> Pre-Order</span>';

card.innerHTML =
'<img src="' + imgUrl + '" alt="' + product.name + '">' +
'<h3>' + product.name + '</h3>' +
'<p>' + descText + '</p>' +
'<div class="product-stats">' +
stockBadge +
'<span class="sold-count"><i class="fa-solid fa-fire"></i> Sold: ' + sold + '</span>' +
'</div>' +
'<div class="price">₱' + formattedPrice + '</div>' +
'<button class="btn-view-details" data-id="' + product.id + '" style="margin-bottom: 8px; background: rgba(0, 240, 255, 0.15); color: #00f0ff; border: 1px solid #00f0ff; padding: 6px; border-radius: 4px; font-weight: bold; cursor: pointer;"><i class="fa-solid fa-eye"></i> View Details</button>' +
buttonHtml;

container.appendChild(card);
});

document.querySelectorAll(".btn-view-details").forEach(function(btn) {
btn.addEventListener("click", function(e) {
const prodId = e.target.closest("button").getAttribute("data-id");
openDetailsModal(prodId);
});
});

document.querySelectorAll(".add-to-cart").forEach(function(btn) {
btn.addEventListener("click", function(e) {
const prodId = e.target.closest("button").getAttribute("data-id");
const prod = allProductsList.find(p => p.id === prodId);
if (prod) addToCart(prod, 1);
});
});
}

function openDetailsModal(prodId) {
selectedProductForDetails = allProductsList.find(p => p.id === prodId);
if (!selectedProductForDetails) return;

const modal = document.getElementById("product-details-modal");
if (!modal) return;

document.getElementById("detail-img").src = selectedProductForDetails.image || "https://via.placeholder.com/200";
document.getElementById("detail-brand").innerText = selectedProductForDetails.brand || "OTHER";
document.getElementById("detail-name").innerText = selectedProductForDetails.name;
document.getElementById("detail-desc").innerText = selectedProductForDetails.description || "";

const stock = selectedProductForDetails.stock !== undefined ? selectedProductForDetails.stock : 10;
const sold = selectedProductForDetails.sold !== undefined ? selectedProductForDetails.sold : 0;

document.getElementById("detail-stock").innerHTML = stock > 0
? "Stock: " + stock
: '<span style="color: #e3a833; font-weight: bold;">Pre-Order Available</span>';
document.getElementById("detail-sold").innerText = "Sold: " + sold;
document.getElementById("detail-price").innerText = "₱" + Number(selectedProductForDetails.price).toLocaleString();

const qtyInput = document.getElementById("detail-qty-input");
if (qtyInput) qtyInput.value = 1;

const addCartBtn = document.getElementById("detail-add-cart-btn");
if (addCartBtn) {
if (stock <= 0) {
addCartBtn.disabled = false;
addCartBtn.innerText = "Pre-Order Now";
addCartBtn.style.background = "#e3a833";
addCartBtn.style.color = "#0f1923";
} else {
addCartBtn.disabled = false;
addCartBtn.innerText = "Add to Cart";
addCartBtn.style.background = "#00f0ff";
addCartBtn.style.color = "#0f1923";
}
}

modal.style.display = "flex";
}

function setupDetailsModal() {
const modal = document.getElementById("product-details-modal");
const closeBtn = document.getElementById("close-details-modal");
const minusBtn = document.getElementById("qty-minus-btn");
const plusBtn = document.getElementById("qty-plus-btn");
const qtyInput = document.getElementById("detail-qty-input");
const addCartBtn = document.getElementById("detail-add-cart-btn");

if (closeBtn && modal) closeBtn.onclick = () => modal.style.display = "none";

if (minusBtn && qtyInput) {
minusBtn.onclick = () => {
let val = parseInt(qtyInput.value) || 1;
if (val > 1) qtyInput.value = val - 1;
};
}

if (plusBtn && qtyInput) {
plusBtn.onclick = () => {
let val = parseInt(qtyInput.value) || 1;
const maxStock = selectedProductForDetails ? (selectedProductForDetails.stock || 0) : 0;
if (maxStock > 0 && val >= maxStock) {
showNotification("MAX STOCK REACHED", "Only " + maxStock + " bottles available in current stock.");
} else {
qtyInput.value = val + 1;
}
};
}

if (addCartBtn) {
addCartBtn.onclick = () => {
if (selectedProductForDetails) {
const qty = qtyInput ? (parseInt(qtyInput.value) || 1) : 1;
addToCart(selectedProductForDetails, qty);
if (modal) modal.style.display = "none";
}
};
}
}

function setupFilterButtons() {
const filterBtns = document.querySelectorAll(".filter-btn");
filterBtns.forEach(function(btn) {
btn.addEventListener("click", function(e) {
filterBtns.forEach(function(b) { b.classList.remove("active"); });
e.target.classList.add("active");

activeBrandFilter = e.target.getAttribute("data-brand");
const searchInput = document.getElementById("search-input");
const query = searchInput ? searchInput.value.toLowerCase().trim() : "";
filterAndRenderStorefront(query);
});
});
}

function addToCart(product, quantity = 1) {
const existingIndex = cart.findIndex(item => item.id === product.id);
const maxStock = product.stock !== undefined ? product.stock : 10;
const isPreOrder = maxStock <= 0;

if (existingIndex > -1) {
if (!isPreOrder && (cart[existingIndex].quantity + quantity > maxStock)) {
showNotification("STOCK LIMIT", "You have already reached the maximum available inventory for this fragrance.");
return;
}
cart[existingIndex].quantity += quantity;
} else {
cart.push({
id: product.id,
name: (isPreOrder ? "[PRE-ORDER] " : "") + product.name,
cleanName: product.name,
price: Number(product.price),
image: product.image || "https://via.placeholder.com/200",
quantity: quantity,
isPreOrder: isPreOrder
});
}

updateCartUI();
showNotification(
isPreOrder ? "PRE-ORDER ADDED" : "ADDED TO CART",
`${quantity}x ${product.name} added to cart!`,
false
);
}

function updateCartUI() {
const countElem = document.getElementById("cart-count");
const totalCartItems = cart.reduce((sum, item) => sum + item.quantity, 0);
if (countElem) countElem.innerText = totalCartItems;

const cartContainer = document.getElementById("cart-items");
if (!cartContainer) return;
cartContainer.innerHTML = "";

let total = 0;
cart.forEach(function(item, index) {
const itemTotal = item.price * item.quantity;
total += itemTotal;
const div = document.createElement("div");
div.className = "cart-item";
div.innerHTML =
'<div>' +
'<strong>' + item.name + '</strong> (x' + item.quantity + ')<br>' +
'<small style="color: #00f0ff;">₱' + itemTotal.toLocaleString() + '</small>' +
'</div>' +
'<span class="remove-item" data-index="' + index + '"><i class="fa-solid fa-xmark"></i></span>';
cartContainer.appendChild(div);
});

const totalElem = document.getElementById("cart-total");
if (totalElem) totalElem.innerText = "₱" + total.toLocaleString();

document.querySelectorAll(".remove-item").forEach(function(btn) {
btn.addEventListener("click", function(e) {
const index = e.target.closest(".remove-item").getAttribute("data-index");
cart.splice(index, 1);
updateCartUI();
});
});
}

function setupCartControls() {
const cartModal = document.getElementById("cart-modal");
const cartBtn = document.getElementById("cart-btn");
const closeCart = document.getElementById("close-cart");
const checkoutBtn = document.getElementById("checkout-btn");

// SIGURADUHING NAKATAGO SA SIMULA
if (cartModal) cartModal.style.display = "none";

if (cartBtn && cartModal) cartBtn.addEventListener("click", function() { cartModal.style.display = "block"; });
if (closeCart && cartModal) closeCart.addEventListener("click", function() { cartModal.style.display = "none"; });

if (checkoutBtn) {
checkoutBtn.addEventListener("click", function() {
if (cart.length === 0) {
showNotification("CART EMPTY", "Your shopping bag is empty. Explore our collection first!", true);
return;
}
if (cartModal) cartModal.style.display = "none";
openCheckoutModal();
});
}
}

function renderCheckoutOrderItems() {
const itemsContainer = document.getElementById("checkout-order-items");
const totalPriceElem = document.getElementById("checkout-total-price");

if (!itemsContainer) return;
itemsContainer.innerHTML = "";
let total = 0;

cart.forEach((item, index) => {
const itemTotal = item.price * item.quantity;
total += itemTotal;

const shippingStatus = item.isPreOrder ? "Pre-order item (Ships in 7-14 days)" : "In Stock • Ready to ship";
const statusColor = item.isPreOrder ? "#e3a833" : "#00f0ff";

const card = document.createElement("div");
card.className = "checkout-item-card";
card.innerHTML = `
<img src="${item.image || 'https://via.placeholder.com/200'}" alt="${item.name}" class="checkout-item-img">
<div class="checkout-item-info">
<h4>${item.name}</h4>
<p style="color: ${statusColor}; font-size: 11px; margin: 2px 0; font-weight: 600;">${shippingStatus}</p>
<div class="checkout-qty-controls">
<button type="button" class="checkout-qty-btn checkout-minus-btn" data-index="${index}">-</button>
<span class="checkout-qty-val">${item.quantity}</span>
<button type="button" class="checkout-qty-btn checkout-plus-btn" data-index="${index}">+</button>
</div>
</div>
<div class="checkout-item-right">
<button type="button" class="btn-remove-checkout-item" data-index="${index}">Remove</button>
<div>
<span class="checkout-item-price-unit">₱${item.price.toLocaleString()} each</span>
<div class="checkout-item-price-total">₱${itemTotal.toLocaleString()}</div>
</div>
</div>
`;
itemsContainer.appendChild(card);
});

if (totalPriceElem) totalPriceElem.innerText = "₱" + total.toLocaleString();

document.querySelectorAll(".checkout-minus-btn").forEach(btn => {
btn.addEventListener("click", function() {
const idx = parseInt(btn.getAttribute("data-index"));
if (cart[idx].quantity > 1) {
cart[idx].quantity--;
} else {
cart.splice(idx, 1);
}
updateCartUI();
if (cart.length === 0) {
const modal = document.getElementById("checkout-modal");
if (modal) modal.style.display = "none";
showNotification("CART EMPTY", "All items have been removed from your cart.");
} else {
renderCheckoutOrderItems();
}
});
});

document.querySelectorAll(".checkout-plus-btn").forEach(btn => {
btn.addEventListener("click", function() {
const idx = parseInt(btn.getAttribute("data-index"));
const prod = allProductsList.find(p => p.id === cart[idx].id);
const maxStock = prod ? (prod.stock || 0) : 0;

if (cart[idx].isPreOrder || cart[idx].quantity < maxStock) {
cart[idx].quantity++;
updateCartUI();
renderCheckoutOrderItems();
} else {
showNotification("MAX STOCK", "You have reached the maximum available inventory for this fragrance.");
}
});
});

document.querySelectorAll(".btn-remove-checkout-item").forEach(btn => {
btn.addEventListener("click", function() {
const idx = parseInt(btn.getAttribute("data-index"));
cart.splice(idx, 1);
updateCartUI();
if (cart.length === 0) {
const modal = document.getElementById("checkout-modal");
if (modal) modal.style.display = "none";
showNotification("CART EMPTY", "All items removed from checkout.");
} else {
renderCheckoutOrderItems();
}
});
});
}

function openCheckoutModal() {
const modal = document.getElementById("checkout-modal");
if (!modal) return;

renderCheckoutOrderItems();
modal.style.display = "flex";
}

function setupAdvancedCheckout() {
const modal = document.getElementById("checkout-modal");
const closeBtn = document.getElementById("close-checkout-modal");
const form = document.getElementById("checkout-form");

if (closeBtn && modal) closeBtn.onclick = () => modal.style.display = "none";

document.querySelectorAll(".option-card").forEach(card => {
card.addEventListener("click", function() {
const input = card.querySelector("input");
if (!input) return;
const name = input.name;

document.querySelectorAll(`input[name="${name}"]`).forEach(inp => {
const parent = inp.closest(".option-card");
if (parent) parent.classList.remove("active");
});
card.classList.add("active");
input.checked = true;
});
});

if (form) {
form.addEventListener("submit", async function(e) {
e.preventDefault();

const name = document.getElementById("cust-name").value;
const email = document.getElementById("cust-email").value;
const phone = document.getElementById("cust-phone").value;
const street = document.getElementById("cust-street").value;

const regionSelect = document.getElementById("cust-region");
const provinceSelect = document.getElementById("cust-province");
const citySelect = document.getElementById("cust-city");
const brgySelect = document.getElementById("cust-brgy");

const region = regionSelect.options[regionSelect.selectedIndex] ? regionSelect.options[regionSelect.selectedIndex].text : "";
const province = provinceSelect.options[provinceSelect.selectedIndex] ? provinceSelect.options[provinceSelect.selectedIndex].text : "";
const city = citySelect.options[citySelect.selectedIndex] ? citySelect.options[citySelect.selectedIndex].text : "";
const brgy = brgySelect.options[brgySelect.selectedIndex] ? brgySelect.options[brgySelect.selectedIndex].text : "";

const landmarkInput = document.getElementById("cust-landmark");
const landmark = landmarkInput ? landmarkInput.value : "";

// SPECIAL INSTRUCTIONS FIELD
const instructionsInput = document.getElementById("cust-instructions");
const specialInstructions = instructionsInput ? instructionsInput.value.trim() : "None";

const deliveryInput = document.querySelector('input[name="delivery_type"]:checked');
const deliveryType = deliveryInput ? deliveryInput.value : "LBC Express";

// PAYMENT METHOD (E-Wallet / Bank Transfer Only)
const paymentMethod = "E-Wallet / Bank Transfer (GCash, Maya, MariBank)";

const totalAmount = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
const totalItemsCount = cart.reduce((sum, item) => sum + item.quantity, 0);

const hasPreOrder = cart.some(i => i.isPreOrder);

const orderData = {
customer: {
name,
email,
phone,
address: `${street}, Brgy. ${brgy}, ${city}, ${province}, ${region} [ZIP/Landmark: ${landmark}]`
},
items: cart,
total: totalAmount,
itemCount: totalItemsCount,
deliveryType,
paymentMethod,
specialInstructions,
hasPreOrder: hasPreOrder,
status: "Pending for Approval",
timestamp: Date.now(),
createdAt: new Date().toLocaleString()
};

showNotification("PROCESSING", "Submitting your order...", false);

try {
const docRef = await addDoc(collection(db, "orders"), orderData);

if (modal) modal.style.display = "none";
const currentCartBackup = cart.slice();
cart = [];
updateCartUI();
form.reset();

showOrderSuccessModal(docRef.id, orderData, currentCartBackup);

} catch (err) {
console.error("Checkout Error:", err);
showNotification("ORDER ERROR", "Failed to submit order. Please try again.", true);
}
});
}
}

function showOrderSuccessModal(orderId, orderData, purchasedItems) {
const successModal = document.getElementById("order-success-modal");
if (!successModal) return;

document.getElementById("success-order-id").innerText = "ORDER #" + orderId.slice(0, 8).toUpperCase();

const itemsList = document.getElementById("success-items-list");
itemsList.innerHTML = "";

purchasedItems.forEach(item => {
const div = document.createElement("div");
div.innerHTML = `
<span><strong>${item.name}</strong> × ${item.quantity}</span>
<span>₱${(item.price * item.quantity).toLocaleString()}</span>
`;
itemsList.appendChild(div);
});

document.getElementById("success-total-price").innerText = "₱" + Number(orderData.total).toLocaleString() + " PHP";

const continueBtn = document.getElementById("btn-continue-shopping");
if (continueBtn) {
continueBtn.onclick = () => successModal.style.display = "none";
}

successModal.style.display = "flex";
}

// EMAILJS REST API AUTOMATIC EMAIL TRIGGER
async function sendOrderConfirmationEmail(order) {
if (!order.customer || !order.customer.email) {
console.warn("No customer email found to send confirmation.");
return;
}

const itemsSummary = order.items
? order.items.map(i => `${i.name} (x${i.quantity || 1}) - ₱${Number(i.price * (i.quantity || 1)).toLocaleString()}`).join("<br>")
: "Curated Fragrances";

const notesSummary = order.specialInstructions && order.specialInstructions !== "None"
? `<br><br><strong>Customer Note:</strong> ${order.specialInstructions}`
: "";

const emailData = {
service_id: EMAILJS_SERVICE_ID,
template_id: EMAILJS_TEMPLATE_ID,
user_id: EMAILJS_PUBLIC_KEY,
template_params: {
to_email: order.customer.email,
customer_name: order.customer.name || "Valued Connoisseur",
order_id: order.id.slice(0, 8).toUpperCase(),
total_amount: Number(order.total).toLocaleString(),
items_summary: itemsSummary + notesSummary
}
};

try {
const response = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
method: "POST",
headers: {
"Content-Type": "application/json"
},
body: JSON.stringify(emailData)
});

if (response.ok) {
showNotification("EMAIL DISPATCHED", `Confirmation sent directly to ${order.customer.email}`, false);
} else {
const errText = await response.text();
console.error("EmailJS REST Error:", errText);
showNotification("EMAIL ERROR", "Could not send automated email.", true);
}
} catch (err) {
console.error("Fetch Email Error:", err);
showNotification("EMAIL FAILED", "Network issue during email dispatch.", true);
}
}

// ==========================================
// 3. ADMIN PANEL OPERATIONS
// ==========================================
if (isAdminPage) {
const loginCard = document.getElementById("admin-login-card");
const dashboardView = document.getElementById("admin-dashboard-view");
const loginForm = document.getElementById("admin-login-form");
const loginError = document.getElementById("login-error");
const logoutBtn = document.getElementById("logout-btn");

setupAdminSidebarNavigation();
setupOrderStatusTabs();
setupOrderReviewModal();

onAuthStateChanged(auth, function(user) {
if (user) {
if (loginCard) loginCard.style.display = "none";
if (dashboardView) dashboardView.style.display = "block";
fetchAdminProducts();
fetchAdminOrders();
setupAddProductForm();
setupEditProductForm();
} else {
if (loginCard) loginCard.style.display = "flex";
if (dashboardView) dashboardView.style.display = "none";
}
});

if (loginForm) {
loginForm.addEventListener("submit", async function(e) {
e.preventDefault();
if (loginError) loginError.innerText = "";
const email = document.getElementById("login-email").value;
const password = document.getElementById("login-password").value;

try {
await signInWithEmailAndPassword(auth, email, password);
loginForm.reset();
showNotification("WELCOME BACK", "Authenticated as Administrator.", false);
} catch (err) {
console.error(err);
if (loginError) loginError.innerText = "Invalid Admin Credentials!";
}
});
}

if (logoutBtn) {
logoutBtn.addEventListener("click", async function() {
await signOut(auth);
showNotification("LOGGED OUT", "Session ended securely.", false);
});
}
}

function setupAdminSidebarNavigation() {
const menuBtns = document.querySelectorAll(".menu-btn");
const tabSections = document.querySelectorAll(".admin-tab-section");

menuBtns.forEach(function(btn) {
btn.addEventListener("click", function() {
menuBtns.forEach(function(b) { b.classList.remove("active"); });
tabSections.forEach(function(s) { s.classList.remove("active"); });

btn.classList.add("active");
const targetId = btn.getAttribute("data-target");
const targetElem = document.getElementById(targetId);
if (targetElem) targetElem.classList.add("active");
});
});
}

function setupOrderStatusTabs() {
const tabs = document.querySelectorAll(".order-tab-btn");
tabs.forEach(function(tab) {
tab.addEventListener("click", function() {
tabs.forEach(function(t) { t.classList.remove("active"); });
tab.classList.add("active");

activeStatusFilter = tab.getAttribute("data-status");
currentOrdersPage = 1;
applyOrderFilter();
});
});
}

function applyOrderFilter() {
if (activeStatusFilter === "all") {
filteredOrdersList = allOrdersList.slice();
} else {
filteredOrdersList = allOrdersList.filter(function(o) {
const st = o.status || "Pending for Approval";
if (activeStatusFilter === "Pending for Approval" && st === "Pending") return true;
if (activeStatusFilter === "Payment Received" && st === "Approved") return true;
return st === activeStatusFilter;
});
}
renderOrdersPage();
setupPaginationControls();
}

async function fetchAdminOrders() {
const ordersContainer = document.getElementById("orders-list-container");
if (!ordersContainer) return;

try {
const querySnapshot = await getDocs(collection(db, "orders"));

if (querySnapshot.empty) {
ordersContainer.innerHTML = '<p style="color: #8b978f; padding: 20px;">No customer orders placed yet.</p>';
return;
}

allOrdersList = [];
let totalSales = 0;

querySnapshot.forEach(function(docSnap) {
const data = docSnap.data();
const orderObj = Object.assign({ id: docSnap.id }, data);
allOrdersList.push(orderObj);

if (data.status === "Approved" || data.status === "Payment Received" || data.status === "Shipped" || data.status === "Completed") {
totalSales += Number(data.total || 0);
}
});

allOrdersList.sort(function(a, b) { return (b.timestamp || 0) - (a.timestamp || 0); });

const statOrders = document.getElementById("stat-total-orders");
const statSales = document.getElementById("stat-total-sales");
if (statOrders) statOrders.innerText = allOrdersList.length;
if (statSales) statSales.innerText = "₱" + totalSales.toLocaleString();

applyOrderFilter();

} catch (err) {
console.error("Error fetching orders: ", err);
ordersContainer.innerHTML = '<p style="color: #ff4655;">Error loading orders history.</p>';
}
}

function renderOrdersPage() {
const ordersContainer = document.getElementById("orders-list-container");
if (!ordersContainer) return;
ordersContainer.innerHTML = "";

const startIndex = (currentOrdersPage - 1) * ordersPerPage;
const endIndex = startIndex + ordersPerPage;
const paginatedOrders = filteredOrdersList.slice(startIndex, endIndex);

if (paginatedOrders.length === 0) {
ordersContainer.innerHTML = '<p style="color: #8b978f; padding: 20px;">No orders found in this view.</p>';
return;
}

paginatedOrders.forEach(function(order) {
const itemNames = order.items ? order.items.map(function(i) { return i.name + " (x" + (i.quantity || 1) + ")"; }).join(", ") : "Fragrance bottles";
const status = order.status || "Pending for Approval";

let badgeColor = "#e3a833";
if (status === "Pending for Payment") badgeColor = "#f39c12";
if (status === "Payment Received" || status === "Approved") badgeColor = "#00f0ff";
if (status === "Shipped") badgeColor = "#3498db";
if (status === "Completed") badgeColor = "#2ecc71";
if (status === "Declined") badgeColor = "#ff4655";

const custName = order.customer ? order.customer.name : "Guest Customer";
const preOrderBadge = order.hasPreOrder ? '<span style="background: rgba(227, 168, 51, 0.2); color: #e3a833; padding: 2px 6px; border-radius: 4px; font-size: 10px; font-weight: bold; margin-left: 6px;">PRE-ORDER</span>' : '';

const card = document.createElement("div");
card.className = "order-card-admin";
card.innerHTML =
'<div class="order-info">' +
'<h4>Order ID: #' + order.id.slice(0, 8).toUpperCase() + preOrderBadge + '</h4>' +
'<p><strong>Customer:</strong> ' + custName + '</p>' +
'<p><strong>Items (' + order.itemCount + '):</strong> ' + itemNames + '</p>' +
'<p><small><i class="fa-regular fa-clock"></i> ' + (order.createdAt || 'N/A') + '</small></p>' +
'<p><strong>Total Amount:</strong> <span style="color: #00f0ff; font-weight: bold;">₱' + Number(order.total).toLocaleString() + '</span></p>' +
'</div>' +
'<div class="order-actions">' +
'<span class="order-status-badge" style="background: rgba(255,255,255,0.08); color: ' + badgeColor + '; border: 1px solid ' + badgeColor + '; padding: 4px 10px; border-radius: 4px; font-size: 11px; font-weight: bold;">' + status + '</span>' +
'<button class="btn-review-order" data-id="' + order.id + '" style="background: #00f0ff; color: #0f1923; border: none; padding: 6px 14px; border-radius: 4px; font-weight: bold; cursor: pointer;"><i class="fa-solid fa-eye"></i> Manage Order</button>' +
'</div>';
ordersContainer.appendChild(card);
});

document.querySelectorAll(".btn-review-order").forEach(function(btn) {
btn.addEventListener("click", function(e) {
const orderId = e.target.closest("button").getAttribute("data-id");
openReviewModal(orderId);
});
});

const totalPages = Math.ceil(filteredOrdersList.length / ordersPerPage) || 1;
const pageInd = document.getElementById("page-indicator");
if (pageInd) pageInd.innerText = "Page " + currentOrdersPage + " of " + totalPages;
}

function openReviewModal(orderId) {
currentSelectedOrder = allOrdersList.find(function(o) { return o.id === orderId; });
if (!currentSelectedOrder) return;

const modal = document.getElementById("order-review-modal");
if (!modal) return;

const body = document.getElementById("order-review-body");

let itemsHtml = "";
if (currentSelectedOrder.items) {
itemsHtml = currentSelectedOrder.items.map(function(i) {
return '<li>' + i.name + ' (x' + (i.quantity || 1) + ') - ₱' + Number(i.price * (i.quantity || 1)).toLocaleString() + '</li>';
}).join("");
}

const cust = currentSelectedOrder.customer || {};
const currentStatus = currentSelectedOrder.status || "Pending for Approval";

if (body) {
body.innerHTML = `
<div class="review-details-list">
<div class="review-item-row"><span>Order ID:</span> <strong>#${currentSelectedOrder.id.slice(0, 8).toUpperCase()}</strong></div>
<div class="review-item-row"><span>Customer Name:</span> <strong>${cust.name || 'N/A'}</strong></div>
<div class="review-item-row"><span>Contact Info:</span> <strong>${cust.phone || 'N/A'} | ${cust.email || 'N/A'}</strong></div>
<div class="review-item-row"><span>Delivery Address:</span> <strong>${cust.address || 'N/A'}</strong></div>
<div class="review-item-row"><span>Courier Selected:</span> <strong>${currentSelectedOrder.deliveryType || 'Standard Dispatch'}</strong></div>
<div class="review-item-row"><span>Payment Channel:</span> <strong>${currentSelectedOrder.paymentMethod || 'E-Wallet / Bank'}</strong></div>
<div class="review-item-row"><span>Special Note:</span> <strong style="color: #e3a833;">${currentSelectedOrder.specialInstructions || 'None'}</strong></div>
<div class="review-item-row"><span>Date Placed:</span> <strong>${currentSelectedOrder.createdAt || 'N/A'}</strong></div>
</div>

<!-- STATUS DROPDOWN SELECTOR -->
<div style="margin: 15px 0; padding: 12px; background: #141f29; border: 1px solid #00f0ff; border-radius: 6px;">
<label for="admin-status-select" style="color: #00f0ff; font-size: 12px; font-weight: bold; text-transform: uppercase; display: block; margin-bottom: 6px;">
<i class="fa-solid fa-pen"></i> Update Order Status:
</label>
<div style="display: flex; gap: 8px;">
<select id="admin-status-select" style="flex: 1; background: #0f1923; border: 1px solid #23313d; color: #fff; padding: 8px; border-radius: 4px; outline: none;">
<option value="Pending for Approval" ${currentStatus === "Pending for Approval" || currentStatus === "Pending" ? "selected" : ""}>Pending for Approval</option>
<option value="Pending for Payment" ${currentStatus === "Pending for Payment" ? "selected" : ""}>Pending for Payment</option>
<option value="Payment Received" ${currentStatus === "Payment Received" || currentStatus === "Approved" ? "selected" : ""}>Payment Received</option>
<option value="Shipped" ${currentStatus === "Shipped" ? "selected" : ""}>Shipped</option>
<option value="Completed" ${currentStatus === "Completed" ? "selected" : ""}>Completed</option>
<option value="Declined" ${currentStatus === "Declined" ? "selected" : ""}>Declined</option>
</select>
<button type="button" id="btn-save-order-status" style="background: #00f0ff; color: #0f1923; border: none; padding: 8px 14px; border-radius: 4px; font-weight: bold; cursor: pointer;">
Save
</button>
</div>
</div>

<div class="review-items-box">
<strong style="color: #00f0ff;"><i class="fa-solid fa-list-check"></i> Fragrance Breakdown:</strong>
<ul>${itemsHtml}</ul>
</div>

<div style="text-align: right; margin-top: 15px; font-size: 1.2rem;">
<strong>Grand Total:</strong> <span style="color: #00f0ff; font-weight: 800;">₱${Number(currentSelectedOrder.total).toLocaleString()}</span>
</div>
`;

const saveStatusBtn = document.getElementById("btn-save-order-status");
const statusSelect = document.getElementById("admin-status-select");

if (saveStatusBtn && statusSelect) {
saveStatusBtn.onclick = async () => {
const newStatus = statusSelect.value;
await updateOrderStatus(currentSelectedOrder.id, newStatus);
currentSelectedOrder.status = newStatus;
modal.style.display = "none";
};
}
}

modal.style.display = "flex";
}

function setupOrderReviewModal() {
const modal = document.getElementById("order-review-modal");
const closeBtn = document.getElementById("close-order-review");
const approveBtn = document.getElementById("modal-approve-btn");
const declineBtn = document.getElementById("modal-decline-btn");

if (closeBtn && modal) closeBtn.onclick = function() { modal.style.display = "none"; };

if (approveBtn) {
approveBtn.onclick = async function() {
if (currentSelectedOrder) {
await approveOrderAndDeductStock(currentSelectedOrder);
if (modal) modal.style.display = "none";
}
};
}

if (declineBtn) {
declineBtn.onclick = async function() {
if (currentSelectedOrder) {
await updateOrderStatus(currentSelectedOrder.id, "Declined");
if (modal) modal.style.display = "none";
}
};
}
}

async function approveOrderAndDeductStock(order) {
if (order.status === "Approved" || order.status === "Payment Received") {
showNotification("ALREADY APPROVED", "This order has already been verified and processed.");
return;
}

showNotification("PROCESSING", "Approving order and sending notification...", false);

try {
if (order.items && order.items.length > 0) {
for (let item of order.items) {
const prodRef = doc(db, "products", item.id);
const prodSnap = await getDoc(prodRef);

if (prodSnap.exists()) {
const prodData = prodSnap.data();
const currentStock = prodData.stock !== undefined ? prodData.stock : 10;
const currentSold = prodData.sold !== undefined ? prodData.sold : 0;
const qtyOrdered = item.quantity || 1;

const newStock = Math.max(0, currentStock - qtyOrdered);
const newSold = currentSold + qtyOrdered;

await updateDoc(prodRef, {
stock: newStock,
sold: newSold
});
}
}
}

await updateDoc(doc(db, "orders", order.id), { status: "Approved" });

// Trigger Automated Email via EmailJS
await sendOrderConfirmationEmail(order);

showNotification("ORDER APPROVED", "Order approved! Confirmation email dispatched.", false);
fetchAdminOrders();
fetchAdminProducts();

} catch (err) {
console.error("Deduct Stock / Approval Error:", err);
showNotification("ERROR", "Failed to approve order or update records.", true);
}
}

async function updateOrderStatus(orderId, newStatus) {
try {
await updateDoc(doc(db, "orders", orderId), { status: newStatus });
showNotification("ORDER UPDATED", "Order #" + orderId.slice(0, 8).toUpperCase() + " set to " + newStatus + ".", false);
fetchAdminOrders();
} catch (err) {
console.error(err);
showNotification("ERROR", "Failed to update order status.", true);
}
}

function setupPaginationControls() {
const prevBtn = document.getElementById("prev-page-btn");
const nextBtn = document.getElementById("next-page-btn");
if (!prevBtn || !nextBtn) return;

const totalPages = Math.ceil(filteredOrdersList.length / ordersPerPage) || 1;

prevBtn.disabled = currentOrdersPage === 1;
nextBtn.disabled = currentOrdersPage === totalPages;

prevBtn.onclick = function() {
if (currentOrdersPage > 1) {
currentOrdersPage--;
renderOrdersPage();
setupPaginationControls();
}
};

nextBtn.onclick = function() {
if (currentOrdersPage < totalPages) {
currentOrdersPage++;
renderOrdersPage();
setupPaginationControls();
}
};
}

async function fetchAdminProducts() {
const container = document.getElementById("admin-product-container");
if (!container) return;
container.innerHTML = '<p style="color: #00f0ff;">Loading Fragrance Inventory...</p>';

try {
const querySnapshot = await getDocs(collection(db, "products"));
container.innerHTML = "";

querySnapshot.forEach(function(docSnap) {
const product = docSnap.data();
const id = docSnap.id;
const stock = product.stock !== undefined ? product.stock : 10;
const sold = product.sold !== undefined ? product.sold : 0;
const imgUrl = product.image || "https://via.placeholder.com/200";
const brandText = product.brand || "Other";

const stockText = stock > 0 ? stock : `<span style="color: #e3a833; font-weight: bold;">0 (Pre-Order Mode)</span>`;

const card = document.createElement("div");
card.className = "product-card";
card.innerHTML =
'<img src="' + imgUrl + '" alt="' + product.name + '">' +
'<h3>' + product.name + '</h3>' +
'<p><small>Brand: ' + brandText + '</small></p>' +
'<div class="product-stats">' +
'<span class="stock-count">Stock: ' + stockText + '</span>' +
'<span class="sold-count">Sold: ' + sold + '</span>' +
'</div>' +
'<div class="price">₱' + Number(product.price).toLocaleString() + '</div>' +
'<button class="btn-edit" ' +
'data-id="' + id + '" ' +
'data-name="' + product.name + '" ' +
'data-brand="' + brandText + '" ' +
'data-price="' + product.price + '" ' +
'data-desc="' + (product.description || '') + '" ' +
'data-img="' + imgUrl + '" ' +
'data-stock="' + stock + '" ' +
'data-sold="' + sold + '">' +
'<i class="fa-solid fa-pen-to-square"></i> Edit Fragrance' +
'</button>' +
'<button class="btn-delete" data-id="' + id + '">' +
'<i class="fa-solid fa-trash"></i> Delete Product' +
'</button>';
container.appendChild(card);
});

document.querySelectorAll(".btn-delete").forEach(function(btn) {
btn.addEventListener("click", async function(e) {
const id = e.target.closest("button").getAttribute("data-id");
if (confirm("Are you sure you want to permanently remove this fragrance from the database?")) {
await deleteDoc(doc(db, "products", id));
showNotification("DELETED", "Fragrance successfully removed.", false);
fetchAdminProducts();
}
});
});

document.querySelectorAll(".btn-edit").forEach(function(btn) {
btn.addEventListener("click", function(e) {
const button = e.target.closest("button");
document.getElementById("edit-prod-id").value = button.getAttribute("data-id");
document.getElementById("edit-prod-name").value = button.getAttribute("data-name");
document.getElementById("edit-prod-brand").value = button.getAttribute("data-brand");
document.getElementById("edit-prod-price").value = button.getAttribute("data-price");
document.getElementById("edit-prod-desc").value = button.getAttribute("data-desc");

const editStockInput = document.getElementById("edit-prod-stock");
if (editStockInput) editStockInput.value = button.getAttribute("data-stock");

const editSoldInput = document.getElementById("edit-prod-sold");
if (editSoldInput) editSoldInput.value = button.getAttribute("data-sold");

const currentImgInput = document.getElementById("edit-prod-img-current");
if (currentImgInput) currentImgInput.value = button.getAttribute("data-img");

const editModal = document.getElementById("edit-modal");
if (editModal) editModal.style.display = "flex";
});
});

} catch (err) {
console.error(err);
}
}

function setupAddProductForm() {
const addForm = document.getElementById("add-product-form");
if (!addForm) return;

addForm.addEventListener("submit", async function(e) {
e.preventDefault();

const name = document.getElementById("prod-name").value;
const brand = document.getElementById("prod-brand").value;
const price = Number(document.getElementById("prod-price").value);
const description = document.getElementById("prod-desc").value;
const fileInput = document.getElementById("prod-img-file");
const stockInput = document.getElementById("prod-stock");
const soldInput = document.getElementById("prod-sold");

let imageUrl = "https://via.placeholder.com/200";

showNotification("UPLOADING", "Uploading bottle image to ImgBB...", false);

try {
if (fileInput && fileInput.files[0]) {
imageUrl = await uploadToImgBB(fileInput.files[0]);
}

const newProduct = {
name: name,
brand: brand,
price: price,
description: description,
image: imageUrl,
stock: stockInput ? Number(stockInput.value) : 10,
sold: soldInput ? Number(soldInput.value) : 0
};

await addDoc(collection(db, "products"), newProduct);

addForm.reset();
showNotification("SUCCESS", "New fragrance listed successfully!", false);
fetchAdminProducts();
} catch (err) {
console.error("Upload/Add error:", err);
showNotification("ERROR", "Failed to upload image or register fragrance.", true);
}
});
}

function setupEditProductForm() {
const editModal = document.getElementById("edit-modal");
const closeBtn = document.getElementById("close-edit");
const editForm = document.getElementById("edit-product-form");

if (closeBtn && editModal) closeBtn.onclick = () => editModal.style.display = "none";

if (editForm) {
editForm.addEventListener("submit", async function(e) {
e.preventDefault();

const id = document.getElementById("edit-prod-id").value;
const fileInput = document.getElementById("edit-prod-img-file");
const currentImgInput = document.getElementById("edit-prod-img-current");
const stockInput = document.getElementById("edit-prod-stock");
const soldInput = document.getElementById("edit-prod-sold");

let imageUrl = currentImgInput ? currentImgInput.value : "";

showNotification("SAVING", "Synchronizing perfume updates...", false);

try {
if (fileInput && fileInput.files[0]) {
imageUrl = await uploadToImgBB(fileInput.files[0]);
}

const updatedData = {
name: document.getElementById("edit-prod-name").value,
brand: document.getElementById("edit-prod-brand").value,
price: Number(document.getElementById("edit-prod-price").value),
description: document.getElementById("edit-prod-desc").value,
image: imageUrl,
stock: stockInput ? Number(stockInput.value) : 10,
sold: Number(soldInput ? soldInput.value : 0)
};

await updateDoc(doc(db, "products", id), updatedData);
showNotification("UPDATED", "Fragrance updated successfully!", false);
if (editModal) editModal.style.display = "none";
fetchAdminProducts();
} catch (err) {
console.error("Update error:", err);
showNotification("ERROR", "Failed to update fragrance listing.", true);
}
});
}
}

async function seedInitialProducts() {
const sampleProducts = [
{
name: "Hawas Ice For Him",
brand: "Rasasi",
price: 1900,
stock: 15,
sold: 8,
description: "Aromatic, fresh, and fruity Eau de Parfum for men.",
image: "https://via.placeholder.com/200"
}
];

for (let i = 0; i < sampleProducts.length; i++) {
await addDoc(collection(db, "products"), sampleProducts[i]);
}
}