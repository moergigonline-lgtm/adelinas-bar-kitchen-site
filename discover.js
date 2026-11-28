(function (root) {
  'use strict';

  const valid = {
    protein: ['any', 'chicken', 'lamb', 'seafood', 'vegetarian', 'vegan'],
    heat: ['any', 'mild', 'medium', 'hot', 'very-hot'],
    flavour: ['any', 'creamy', 'garlic', 'tangy', 'tandoor'],
    course: ['any', 'starter', 'main', 'side']
  };
  const normalized = (value) => String(value || '').trim().toLowerCase().replace(/[ _]+/g, '-');
  const values = (value) => (Array.isArray(value) ? value : value ? [value] : []).map(normalized);
  const finitePrice = (price) => typeof price === 'number' && Number.isFinite(price) && price >= 0;

  function explicitProteins(value) {
    const text = String(value || '').toLowerCase();
    const proteins = [];
    if (/\bchicken\b/.test(text)) proteins.push('chicken');
    if (/\blamb\b/.test(text)) proteins.push('lamb');
    if (/\b(?:seafood|fish|prawns?|shrimps?|salmon|tilapia|seabass|sea bass|squid|mussels?|scallops?|lobster|crab|cod|tuna)\b/.test(text)) proteins.push('seafood');
    return proteins;
  }

  function itemCourses(item, sections) {
    const explicit = values(item.courses || item.course);
    if (explicit.length) return explicit;
    const section = sections.find((candidate) => candidate.id === item.sectionId);
    return values(section?.courses || section?.course);
  }

  function proteinVariants(variants, protein) {
    return variants.filter((variant) => {
      const tags = values(variant.proteins || variant.protein);
      return [...tags, ...explicitProteins(variant.name)].includes(protein);
    });
  }

  function editorialPriority(dish, criteria, courses) {
    const sections = {
      'adelinas-exclusive': 80, 'vegan-exclusives': 80, 'chef-specials': 70,
      grill: 60, 'traditional-mains': 50, 'vegan-traditional-mains': 50,
      biriyani: 45, 'vegan-biriyani': 45, 'balti-dishes': 40,
      starters: 30, 'vegan-starters': 30, appetizers: 15
    };
    return (criteria.course === 'any' && courses.includes('main') ? 100 : 0) + (sections[dish.sectionId] || 0);
  }

  /**
   * Deterministic source-menu matching. Every selected preference is required.
   * Empty dietary/heat metadata is unknown, never evidence of suitability.
   * Returned records retain the source item and identify applicable variants.
   */
  function rankDishes(data, requested = {}, limit = 3) {
    const items = Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : [];
    const sections = Array.isArray(data?.sections) ? data.sections : [];
    const criteria = {};
    for (const key of Object.keys(valid)) {
      criteria[key] = normalized(requested[key] || 'any');
      if (!valid[key].includes(criteria[key])) return [];
    }
    const maximum = Number.isInteger(limit) && limit > 0 ? Math.min(limit, items.length) : 3;
    const ranked = [];
    items.forEach((dish, index) => {
      if (!dish || !dish.id || !dish.name) return;
      const dietary = values(dish.dietary);
      const heat = values(dish.heat);
      const flavours = values(dish.flavours);
      const courses = itemCourses(dish, sections);
      const variants = Array.isArray(dish.variants) ? dish.variants : [];
      let matchingVariants = variants;
      const reasons = [];
      let score = 0;

      if (criteria.protein === 'vegan') {
        if (!dietary.includes('vegan')) return;
        reasons.push('Listed as vegan on the source menu.');
        score += 10;
      } else if (criteria.protein === 'vegetarian') {
        if (!dietary.includes('vegetarian') && !dietary.includes('vegan')) return;
        reasons.push(dietary.includes('vegan') ? 'A vegan menu choice for your vegetarian preference.' : 'Marked vegetarian on the source menu.');
        score += 10;
      } else if (criteria.protein !== 'any') {
        const selected = proteinVariants(variants, criteria.protein);
        const itemProteins = [...values(dish.proteins), ...explicitProteins(`${dish.name} ${dish.description || ''}`)];
        // Variant metadata can describe a whole curry family. Only the named,
        // matching variant supports an animal-protein recommendation there.
        if (variants.some((variant) => explicitProteins(variant.name).length || values(variant.proteins || variant.protein).length)) {
          if (!selected.length) return;
          matchingVariants = selected;
          reasons.push(`${selected.map((variant) => variant.name).join(' / ')} option listed on the menu.`);
        } else {
          if (!itemProteins.includes(criteria.protein)) return;
          reasons.push(`The menu names ${criteria.protein} in this dish.`);
        }
        score += 10;
      }

      if (criteria.heat !== 'any') {
        if (dish.heatConflict || !heat.includes(criteria.heat)) return;
        reasons.push(`The menu describes this as ${criteria.heat.replace('-', ' ')}.`);
        score += 10;
      }
      if (criteria.flavour !== 'any') {
        if (!flavours.includes(criteria.flavour)) return;
        const explanation = {
          creamy: 'The menu describes a creamy sauce or cream.',
          garlic: 'Garlic is mentioned in the menu description.',
          tangy: 'The menu describes a tangy flavour.',
          tandoor: 'Tandoor cooking is described on the menu.'
        };
        reasons.push(explanation[criteria.flavour]);
        score += 10;
      }
      if (criteria.course !== 'any') {
        if (!courses.includes(criteria.course)) return;
        reasons.push(`Listed in a ${criteria.course === 'main' ? 'main-course' : criteria.course} section.`);
        score += 10;
      }
      if (!reasons.length) {
        const section = sections.find((candidate) => candidate.id === dish.sectionId);
        reasons.push(section?.name ? `Explore ${section.name.toLowerCase()} from the menu.` : 'A choice from the restaurant’s published menu.');
      }
      ranked.push({ ...dish, dish, score, reasons, matchingVariants, sourceIndex: index, editorialPriority: editorialPriority(dish, criteria, courses) });
    });
    const ordered = ranked.sort((a, b) => b.score - a.score || b.editorialPriority - a.editorialPriority || a.sourceIndex - b.sourceIndex);
    const selected = [], usedSections = new Set();
    // Introduce a mix of menu sections, without implying sales or popularity.
    for (const match of ordered) {
      if (selected.length >= maximum) break;
      if (!usedSections.has(match.sectionId)) { selected.push(match); usedSections.add(match.sectionId); }
    }
    for (const match of ordered) {
      if (selected.length >= maximum) break;
      if (!selected.includes(match)) selected.push(match);
    }
    return selected;
  }

  const api = { rankDishes, explicitProteins };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.AdelinasDishFinder = api;
  if (!root.document) return;

  const document = root.document;
  const form = document.getElementById('dishFinder');
  const results = document.getElementById('finderResults');
  const dataElement = document.getElementById('dish-data');
  if (!form || !results || !dataElement) return;
  results.setAttribute('aria-live', 'polite');
  results.setAttribute('aria-relevant', 'additions');
  let data;
  try {
    data = JSON.parse(dataElement.textContent);
    if (!Array.isArray(data.items)) throw new Error('Missing source menu items');
  } catch {
    results.textContent = 'The dish finder is temporarily unavailable. Please explore our food menu or call 01792 475444 for help choosing.';
    return;
  }

  const shortlist = document.getElementById('finderShortlist');
  const byId = new Map(data.items.map((dish) => [dish.id, dish]));
  const storageKey = 'adelinas.dish-shortlist';
  let saved = [];
  let lastMatches = [];
  let hasSearched = false;
  try {
    const stored = JSON.parse(sessionStorage.getItem(storageKey) || '[]');
    if (Array.isArray(stored)) saved = [...new Set(stored.filter((id) => typeof id === 'string' && byId.has(id)))].slice(0, 6);
  } catch { /* Shortlisting also works in memory when session storage is unavailable. */ }

  const money = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' });
  const create = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  };
  let notice = document.getElementById('finderNotice');
  if (!notice) {
    notice = create('p', 'finder-notice');
    notice.id = 'finderNotice';
    notice.setAttribute('role', 'status');
    form.insertAdjacentElement('afterend', notice);
  }

  function persist() {
    try { sessionStorage.setItem(storageKey, JSON.stringify(saved)); } catch { /* Memory-only fallback. */ }
  }

  function toggleSaved(id) {
    if (saved.includes(id)) {
      saved = saved.filter((value) => value !== id);
      notice.textContent = 'Dish removed from your shortlist.';
    } else {
      if (saved.length >= 6) {
        notice.textContent = 'Your shortlist has six dishes. Remove one before adding another.';
        return;
      }
      saved.push(id);
      notice.textContent = 'Saved to your shortlist for this browser tab. This is not an order.';
    }
    persist();
    document.querySelectorAll('[data-finder-save]').forEach((button) => {
      const active = saved.includes(button.dataset.finderSave);
      button.setAttribute('aria-pressed', String(active));
      button.textContent = active ? 'Saved to shortlist' : 'Save dish';
      button.setAttribute('aria-label', `${active ? 'Remove' : 'Save'} ${button.dataset.finderName} ${active ? 'from' : 'to'} your shortlist`);
    });
    renderShortlist();
  }

  function prices(card, dish, variants) {
    const supplement = finitePrice(dish.priceSupplement) ? dish.priceSupplement : 0;
    if (variants.length) {
      const options = create('dl', 'finder-options');
      for (const variant of variants) {
        const row = create('div', 'finder-option');
        row.append(create('dt', '', variant.name));
        row.append(create('dd', '', finitePrice(variant.price) ? money.format(variant.price) : 'See menu'));
        options.append(row);
      }
      card.append(options);
    } else if (finitePrice(dish.price)) card.append(create('p', 'finder-price', money.format(dish.price)));
    else card.append(create('p', 'finder-price', 'See the menu for choices and prices.'));
    if (supplement) card.append(create('p', 'finder-price-note', `Prices shown include the listed ${money.format(supplement)} supplement.`));
  }

  function dishCard(match, isSaved = false) {
    const dish = match.dish || match;
    const card = create('article', 'finder-card');
    const type = dish.menu === 'vegan' ? 'Vegan menu' : 'Food menu';
    card.append(create('span', 'finder-menu-label', type));
    card.append(create('h3', '', dish.name));
    if (dish.description) card.append(create('p', 'finder-description', dish.description));
    if (!isSaved && match.reasons?.length) {
      const list = create('ul', 'finder-reasons');
      match.reasons.forEach((reason) => list.append(create('li', '', reason)));
      card.append(list);
    }
    const variants = !isSaved && match.matchingVariants ? match.matchingVariants : Array.isArray(dish.variants) ? dish.variants : [];
    prices(card, dish, variants);
    const actions = create('div', 'finder-card-actions');
    const link = create('a', 'text-link', 'View on the menu');
    link.href = `food-menu.html#dish-${encodeURIComponent(dish.id)}`;
    const save = create('button', 'finder-save', saved.includes(dish.id) ? 'Saved to shortlist' : 'Save dish');
    save.type = 'button';
    save.dataset.finderSave = dish.id;
    save.dataset.finderName = dish.name;
    save.setAttribute('aria-pressed', String(saved.includes(dish.id)));
    save.setAttribute('aria-label', `${saved.includes(dish.id) ? 'Remove' : 'Save'} ${dish.name} ${saved.includes(dish.id) ? 'from' : 'to'} your shortlist`);
    save.addEventListener('click', () => toggleSaved(dish.id));
    actions.append(link, save);
    card.append(actions);
    return card;
  }

  function renderShortlist() {
    if (!shortlist) return;
    shortlist.replaceChildren();
    const heading = create('div', 'finder-shortlist-heading');
    heading.append(create('h2', '', 'Your shortlist'));
    if (saved.length) {
      const clear = create('button', 'finder-clear', 'Clear shortlist');
      clear.type = 'button';
      clear.addEventListener('click', () => {
        saved = [];
        persist();
        notice.textContent = 'Your shortlist has been cleared.';
        renderShortlist();
        if (hasSearched) renderMatches(lastMatches);
      });
      heading.append(clear);
    }
    shortlist.append(heading);
    if (!saved.length) {
      shortlist.append(create('p', '', 'Save up to six dishes to revisit while you explore. Your shortlist stays in this browser tab and does not place an order.'));
      return;
    }
    const grid = create('div', 'finder-grid');
    saved.forEach((id) => grid.append(dishCard(byId.get(id), true)));
    shortlist.append(grid);
  }

  function readCriteria() {
    const criteria = {};
    for (const key of Object.keys(valid)) criteria[key] = form.elements.namedItem(key)?.value || 'any';
    return criteria;
  }

  function search() {
    if (!form.reportValidity()) return;
    hasSearched = true;
    lastMatches = rankDishes(data, readCriteria(), 3);
    notice.textContent = '';
    renderMatches(lastMatches);
  }

  function renderMatches(matches) {
    results.replaceChildren();
    if (!matches.length) {
      results.append(create('h2', '', 'Let’s find a different direction.'));
      results.append(create('p', '', 'No dishes have enough confirmed menu information to match every choice. We have kept your preferences — including any dietary choice.'));
      const actions = create('div', 'finder-empty-actions');
      const relax = create('button', 'button button-dark', 'Keep my food choice, broaden the rest');
      relax.type = 'button';
      relax.addEventListener('click', () => {
        ['heat', 'flavour', 'course'].forEach((key) => { const control = form.elements.namedItem(key); if (control) control.value = 'any'; });
        search();
      });
      const reset = create('button', 'button button-outline', 'Reset all choices');
      reset.type = 'button';
      reset.addEventListener('click', () => {
        for (const key of Object.keys(valid)) { const control = form.elements.namedItem(key); if (control) control.value = 'any'; }
        search();
      });
      actions.append(relax, reset);
      results.append(actions);
      results.append(create('p', 'finder-note', 'Reset all choices also clears your dietary selection. For allergies or dietary requirements, please speak to the restaurant before ordering.'));
      return;
    }
    results.append(create('h2', '', matches.length === 1 ? 'A dish to discover.' : 'Your next favourites could be…'));
    results.append(create('p', 'finder-note', 'Matched to our published menus, with a mix of sections where possible. These suggestions are not allergy advice or a guarantee of availability.'));
    const grid = create('div', 'finder-grid');
    matches.forEach((match) => grid.append(dishCard(match)));
    results.append(grid);
  }

  form.addEventListener('submit', (event) => { event.preventDefault(); search(); });
  form.addEventListener('reset', () => {
    hasSearched = false;
    lastMatches = [];
    notice.textContent = '';
    results.replaceChildren(create('p', 'finder-instruction', 'Choose what you’re in the mood for, then find a dish to discover.'));
  });
  if (!results.textContent.trim()) results.append(create('p', 'finder-instruction', 'Choose what you’re in the mood for, then find a dish to discover.'));
  renderShortlist();
})(typeof window !== 'undefined' ? window : globalThis);
