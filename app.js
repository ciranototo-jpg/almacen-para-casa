'use strict';

// ALMACÉN DE CASA

const $ = id => document.getElementById(id);

const STORE = 'almacen_casa_web_v1';
const RECIPE_STORE = STORE + '_recipes';

function readData(key) {
  try {
    return JSON.parse(localStorage.getItem(key) || '[]');
  } catch {
    return [];
  }
}

let products = readData(STORE + '_products');
let shopping = readData(STORE + '_shopping');
let recipes = readData(RECIPE_STORE);

let activeCategory = 'Todos';
let scanner = null;
let scanLock = false;

const save = () => {
  try {
    localStorage.setItem(STORE + '_products', JSON.stringify(products));
    localStorage.setItem(STORE + '_shopping', JSON.stringify(shopping));
    localStorage.setItem(RECIPE_STORE, JSON.stringify(recipes));
  } catch {
    toast('No se pudieron guardar los datos.');
  }
};

const newId = () =>
  (crypto.randomUUID ? crypto.randomUUID() :
    Date.now().toString(36) + Math.random().toString(36).slice(2));

const esc = value =>
  String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[char]);

function toast(message) {
  const el = $('toast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 2500);
}

// NAVEGACIÓN

function showView(view) {
  document.querySelectorAll('.view').forEach(section => {
    section.classList.toggle('hidden', section.id !== view);
  });

  document.querySelectorAll('.tab').forEach(button => {
    button.classList.toggle('active', button.dataset.view === view);
  });
}

document.querySelectorAll('.tab').forEach(button => {
  button.addEventListener('click', () => showView(button.dataset.view));
});

$('homeAdd')?.addEventListener('click', () => openProduct());
$('addProduct')?.addEventListener('click', () => openProduct());
$('seeProducts')?.addEventListener('click', () => showView('products'));

// PRODUCTOS

function openProduct(product = null) {
  $('productForm')?.reset();

  $('productId').value = product?.id || '';
  $('dialogTitle').textContent = product ? 'Editar producto' : 'Nuevo producto';

  $('pName').value = product?.name || '';
  $('pQty').value = product?.qty ?? 1;
  $('pUnit').value = product?.unit || 'unidades';
  $('pMin').value = product?.min ?? 1;
  $('pCategory').value = product?.category || 'Alimentos';
  $('pExpiry').value = product?.expiry || '';
  $('pNotes').value = product?.notes || '';

  $('productDialog')?.showModal();
}

$('productForm')?.addEventListener('submit', event => {
  event.preventDefault();

  const id = $('productId').value;

  const product = {
    id: id || newId(),
    name: $('pName').value.trim(),
    qty: Number($('pQty').value),
    unit: $('pUnit').value,
    min: Number($('pMin').value || 0),
    category: $('pCategory').value,
    expiry: $('pExpiry').value,
    notes: $('pNotes').value.trim()
  };

  if (!product.name || !Number.isFinite(product.qty)) {
    toast('Revisá los datos del producto.');
    return;
  }

  if (id) {
    products = products.map(item => item.id === id ? product : item);
  } else {
    products.push(product);
  }

  save();
  $('productDialog')?.close();
  render();
  toast(id ? 'Producto actualizado' : 'Producto agregado');
});

function dateStatus(date) {
  if (!date) return null;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const expiry = new Date(date + 'T00:00:00');
  return Math.ceil((expiry - today) / 86400000);
}

function renderProducts() {
  const query = ($('search')?.value || '').toLowerCase();

  const list = products.filter(product =>
    (activeCategory === 'Todos' || product.category === activeCategory) &&
    product.name.toLowerCase().includes(query)
  );

  $('productList').classList.toggle('empty', !list.length);

  $('productList').innerHTML = list.length
    ? list.map(product => {
        const low = product.qty <= product.min;
        const days = dateStatus(product.expiry);

        let tags = low
          ? '<span class="pill warn">Stock bajo</span>'
          : '';

        if (days !== null && days <= 7) {
          tags += `<span class="pill ${days < 0 ? 'danger' : 'warn'}">
            ${days < 0 ? 'Vencido' :
              days === 0 ? 'Vence hoy' : `Vence en ${days} días`}
          </span>`;
        }

        return `
          <article class="product-card">
            <div class="product-main">
              <strong>${esc(product.name)}</strong>
              <div class="product-meta">
                ${esc(product.category)} · ${product.qty} ${esc(product.unit)}
                ${product.expiry ? ' · Vence: ' + esc(product.expiry) : ''}
              </div>
              ${tags}
            </div>
            <div class="card-actions">
              <button class="icon-btn" data-edit="${esc(product.id)}">✏️</button>
              <button class="icon-btn" data-delete="${esc(product.id)}">🗑️</button>
            </div>
          </article>
        `;
      }).join('')
    : 'No se encontraron productos.';
}

function renderAlerts() {
  const alerts = [];

  products.forEach(product => {
    if (product.qty <= product.min) {
      alerts.push({
        type: 'Stock bajo',
        text: `${product.name}: quedan ${product.qty} ${product.unit}`
      });
    }

    const days = dateStatus(product.expiry);

    if (days !== null && days <= 7) {
      alerts.push({
        type: 'Vencimiento',
        text: `${product.name}: ${
          days < 0 ? 'está vencido' :
          days === 0 ? 'vence hoy' : `vence en ${days} días`
        }`
      });
    }
  });

  $('alerts').classList.toggle('empty', !alerts.length);

  $('alerts').innerHTML = alerts.length
    ? alerts.map(alert => `
        <div class="alert-card">
          <div>
            <strong>${esc(alert.type)}</strong>
            <div class="product-meta">${esc(alert.text)}</div>
          </div>
          <span>⚠️</span>
        </div>
      `).join('')
    : 'Todavía no hay avisos.';
}

function render() {
  $('totalCount').textContent = products.length;
  $('lowCount').textContent =
    products.filter(p => p.qty <= p.min).length;

  $('expiryCount').textContent =
    products.filter(p => {
      const days = dateStatus(p.expiry);
      return days !== null && days <= 7;
    }).length;

  renderProducts();
  renderAlerts();
  renderShopping();
  renderRecipes();
}

$('search')?.addEventListener('input', renderProducts);

$('filters')?.addEventListener('click', event => {
  const button = event.target.closest('[data-category]');
  if (!button) return;

  activeCategory = button.dataset.category;

  document.querySelectorAll('.chip').forEach(chip => {
    chip.classList.toggle('selected', chip === button);
  });

  renderProducts();
});

// COMPRAS

function renderShopping() {
  $('shoppingList').classList.toggle('empty', !shopping.length);

  $('shoppingList').innerHTML = shopping.length
    ? shopping.map(item => `
        <div class="shopping-item ${item.done ? 'done' : ''}">
          <label>
            <input type="checkbox"
              data-check="${esc(item.id)}"
              ${item.done ? 'checked' : ''}>
            <span class="item-name">${esc(item.name)}</span>
          </label>
          <button class="icon-btn" data-remove="${esc(item.id)}">✕</button>
        </div>
      `).join('')
    : 'Tu lista está vacía.';
}

$('shoppingForm')?.addEventListener('submit', event => {
  event.preventDefault();

  const name = $('shoppingInput').value.trim();
  if (!name) return;

  shopping.push({
    id: newId(),
    name,
    done: false
  });

  $('shoppingInput').value = '';

  save();
  renderShopping();
  toast('Agregado a Compras');
});

// ACCIONES DE PRODUCTOS Y COMPRAS

document.addEventListener('click', event => {
  const edit = event.target.closest('[data-edit]');
  const del = event.target.closest('[data-delete]');
  const remove = event.target.closest('[data-remove]');

  if (edit) {
    const product = products.find(p => p.id === edit.dataset.edit);
    if (product) openProduct(product);
  }

  if (del && confirm('¿Eliminar este producto?')) {
    products = products.filter(p => p.id !== del.dataset.delete);
    save();
    render();
    toast('Producto eliminado');
  }

  if (remove) {
    shopping = shopping.filter(item => item.id !== remove.dataset.remove);
    save();
    renderShopping();
  }

  const check = event.target.closest('[data-check]');

  if (check) {
    const item = shopping.find(x => x.id === check.dataset.check);
    if (item) item.done = check.checked;
    save();
    renderShopping();
  }
});

// CERRAR VENTANAS

document.querySelectorAll('[data-close]').forEach(button => {
  button.addEventListener('click', () => {
    const dialog = $(button.dataset.close);
    if (dialog?.open) dialog.close();
  });
});

// LECTOR QR

async function stopScanner() {
  if (scanner) {
    try {
      await scanner.stop();
    } catch {}

    try {
      scanner.clear();
    } catch {}

    scanner = null;
  }

  scanLock = false;
}

$('scanOpen')?.addEventListener('click', async () => {
  if (!window.isSecureContext) {
    toast('Necesitás abrir la página con HTTPS para usar la cámara.');
    return;
  }

  if (!window.Html5Qrcode) {
    toast('No se pudo cargar el lector QR. Revisá tu conexión.');
    return;
  }

  $('scannerDialog')?.showModal();
  $('scanStatus').textContent = 'Solicitando permiso de cámara...';

  scanner = new Html5Qrcode('reader');

  try {
    await scanner.start(
      { facingMode: 'environment' },
      {
        fps: 10,
        qrbox: { width: 230, height: 230 }
      },
      async decoded => {
        if (scanLock) return;

        scanLock = true;
        $('scanStatus').textContent = '¡Código leído!';

        await stopScanner();
        $('scannerDialog')?.close();

        handleQR(decoded);
      },
      () => {}
    );

    $('scanStatus').textContent = 'Apuntá la cámara al código QR.';
  } catch {
    $('scanStatus').textContent =
      'No se pudo iniciar la cámara. Revisá los permisos del navegador.';

    toast('No se pudo acceder a la cámara.');
    await stopScanner();
  }
});

$('scannerDialog')?.addEventListener('close', stopScanner);

function handleQR(raw) {
  const data = raw.trim();

  try {
    const object = JSON.parse(data);

    if (object && typeof object === 'object') {
      const name = object.name || object.nombre || object.producto;

      if (name) {
        openProduct({
          name: String(name),
          qty: Number(object.qty ?? object.cantidad ?? 1),
          unit: object.unit || object.unidad || 'unidades',
          min: Number(object.min ?? 1),
          category: object.category || object.categoria || 'Otros',
          expiry: object.expiry || object.vencimiento || '',
          notes: object.notes || object.notas || ''
        });

        toast('Revisá los datos y guardá el producto.');
        return;
      }
    }
  } catch {}

  openProduct({
    name: data.slice(0, 70),
    qty: 1,
    unit: 'unidades',
    min: 1,
    category: 'Otros'
  });

  toast('Revisá los datos y guardá el producto.');
}

// RECETAS

function openRecipeForm(recipe = null) {
  $('recipeForm')?.reset();

  $('recipeId').value = recipe?.id || '';
  $('recipeDialogTitle').textContent =
    recipe ? 'Editar receta' : 'Nueva receta';

  $('rName').value = recipe?.name || '';
  $('rServings').value = recipe?.servings || 4;
  $('rTime').value = recipe?.time || '';
  $('rDescription').value = recipe?.description || '';

  $('rIngredients').value = recipe
    ? recipe.ingredients.map(i =>
        `${i.name} | ${i.qty} | ${i.unit}`
      ).join('\n')
    : '';

  $('rSteps').value = recipe
    ? recipe.steps.join('\n')
    : '';

  $('recipeDialog')?.showModal();
}

$('addRecipe')?.addEventListener('click', () => openRecipeForm());

$('recipeForm')?.addEventListener('submit', event => {
  event.preventDefault();

  const ingredients = $('rIngredients').value
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean)
    .map(line => {
      const parts = line.split('|').map(x => x.trim());

      return {
        name: parts[0],
        qty: Number(parts[1]),
        unit: parts[2] || 'unidades'
      };
    });

  if (
    !ingredients.length ||
    ingredients.some(i =>
      !i.name || !Number.isFinite(i.qty) || i.qty <= 0
    )
  ) {
    toast('Usá: nombre | cantidad | unidad');
    return;
  }

  const steps = $('rSteps').value
    .split(/\r?\n/)
    .map(step => step.trim())
    .filter(Boolean);

  if (!steps.length) {
    toast('Agregá al menos un paso de preparación.');
    return;
  }

  const id = $('recipeId').value;

  const recipe = {
    id: id || newId(),
    name: $('rName').value.trim(),
    servings: Number($('rServings').value),
    time: $('rTime').value.trim(),
    description: $('rDescription').value.trim(),
    ingredients,
    steps
  };

  if (id) {
    recipes = recipes.map(r => r.id === id ? recipe : r);
  } else {
    recipes.push(recipe);
  }

  save();
  $('recipeDialog')?.close();
  renderRecipes();

  toast(id ? 'Receta actualizada' : 'Receta guardada');
});

function renderRecipes() {
  const query = ($('recipeSearch')?.value || '').toLowerCase();

  const list = recipes.filter(recipe =>
    recipe.name.toLowerCase().includes(query)
  );

  $('recipeList').classList.toggle('empty', !list.length);

  $('recipeList').innerHTML = list.length
    ? list.map(recipe => `
        <article class="product-card">
          <div class="product-main">
            <strong>🍲 ${esc(recipe.name)}</strong>
            <div class="product-meta">
              ${recipe.servings} porciones ·
              ${recipe.ingredients.length} ingredientes
              ${recipe.time ? ' · ' + esc(recipe.time) : ''}
            </div>
            <div class="product-meta">
              ${esc(recipe.description || 'Receta casera')}
            </div>
          </div>
          <div class="card-actions">
            <button class="icon-btn" data-recipe-open="${esc(recipe.id)}">Ver</button>
            <button class="icon-btn" data-recipe-edit="${esc(recipe.id)}">✏️</button>
            <button class="icon-btn" data-recipe-delete="${esc(recipe.id)}">🗑️</button>
          </div>
        </article>
      `).join('')
    : 'Todavía no hay recetas. Tocá + Crear para agregar la primera.';
}

$('recipeSearch')?.addEventListener('input', renderRecipes);

function showRecipeDetail(id) {
  const recipe = recipes.find(r => r.id === id);
  if (!recipe) return;

  const rows = recipe.ingredients.map(ingredient => {
    const found = products.some(p =>
      p.name.toLowerCase().trim() ===
      ingredient.name.toLowerCase().trim() &&
      p.qty > 0
    );

    return `
      <div class="recipe-ingredient">
        <span>
          <b>${esc(ingredient.name)}</b>
          <small>${ingredient.qty} ${esc(ingredient.unit)}</small>
        </span>
        <span class="pill ${found ? '' : 'warn'}">
          ${found ? 'Lo tenés' : 'Te falta'}
        </span>
      </div>
    `;
  }).join('');

  $('detailRecipeName').textContent = recipe.name;

  $('recipeDetail').innerHTML = `
    <p class="muted">
      ${esc(recipe.description || '')}
      · ${recipe.servings} porciones
      ${recipe.time ? ' · ' + esc(recipe.time) : ''}
    </p>

    <div class="section-head"><h3>Ingredientes</h3></div>
    ${rows}

    <div class="section-head"><h3>Preparación</h3></div>
    <ol class="recipe-steps">
      ${recipe.steps.map(step => `<li>${esc(step)}</li>`).join('')}
    </ol>

    <button class="primary full" id="recipeMissing">
      Agregar faltantes a Compras
    </button>
  `;

  $('recipeMissing')?.addEventListener('click', () => {
    let added = 0;

    recipe.ingredients.forEach(ingredient => {
      const found = products.some(p =>
        p.name.toLowerCase().trim() ===
        ingredient.name.toLowerCase().trim() &&
        p.qty > 0
      );

      const already = shopping.some(item =>
        item.name.toLowerCase() === ingredient.name.toLowerCase()
      );

      if (!found && !already) {
        shopping.push({
          id: newId(),
          name: `${ingredient.name} (${ingredient.qty} ${ingredient.unit})`,
          done: false
        });
        added++;
      }
    });

    save();
    renderShopping();
    $('recipeDetailDialog')?.close();

    toast(added
      ? `${added} ingrediente(s) agregados a Compras`
      : 'No hay ingredientes faltantes');
  });

  $('recipeDetailDialog')?.showModal();
}

// ACCIONES DE RECETAS

document.addEventListener('click', event => {
  const open = event.target.closest('[data-recipe-open]');
  const edit = event.target.closest('[data-recipe-edit]');
  const del = event.target.closest('[data-recipe-delete]');

  if (open) {
    showRecipeDetail(open.dataset.recipeOpen);
  }

  if (edit) {
    const recipe = recipes.find(r => r.id === edit.dataset.recipeEdit);
    if (recipe) openRecipeForm(recipe);
  }

  if (del && confirm('¿Eliminar esta receta?')) {
    recipes = recipes.filter(r => r.id !== del.dataset.recipeDelete);
    save();
    renderRecipes();
    toast('Receta eliminada');
  }
});

// ACTUALIZACIÓN Y ARRANQUE

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

render();
