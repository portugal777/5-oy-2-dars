(function () {
  var categories = [
    { key: 'landscape', label: 'Landscape' },
    { key: 'plants', label: 'Plants & Flowers' },
    { key: 'animals', label: 'Animals' },
    { key: 'sky', label: 'Sky' }
  ];
  var apiBase = '/api';
  var currentCategory = 'landscape';

  function el(sel) { return document.querySelector(sel); }

  function createCategoryTabs() {
    var nav = el('#categories');
    nav.innerHTML = '';
    categories.forEach(function(cat) {
      var btn = document.createElement('button');
      btn.className = 'tab' + (cat.key === currentCategory ? ' active' : '');
      btn.textContent = cat.label;
      btn.dataset.key = cat.key;
      btn.addEventListener('click', function () {
        if (currentCategory === cat.key) return;
        setCategory(cat.key);
      });
      nav.appendChild(btn);
    });
  }

  function setCategory(key) {
    currentCategory = key;
    document.querySelectorAll('#categories .tab').forEach(function(b) {
      b.classList.toggle('active', b.dataset.key === key);
    });
    var label = (categories.find(function(c){ return c.key === key; }) || {}).label || key;
    el('#currentTitle').textContent = label;
    el('#formMsg').textContent = '';
    el('#name').value = '';
    el('#image_url').value = '';
    fetchAndRender();
  }

  async function fetchAndRender() {
    var photosEl = el('#photos');
    photosEl.innerHTML = '<div class="small">Loading...</div>';
    try {
      var res = await fetch(apiBase + '/' + currentCategory);
      if (!res.ok) throw new Error('Server returned ' + res.status);
      var photos = await res.json();
      renderPhotos(photos);
    } catch (err) {
      photosEl.innerHTML = '<div class="small">Error: ' + err.message + '</div>';
    }
  }

  function renderPhotos(photos) {
    var photosEl = el('#photos');
    if (!Array.isArray(photos) || photos.length === 0) {
      photosEl.innerHTML = '<div class="small">No photos yet. Add the first one!</div>';
      return;
    }
    photosEl.innerHTML = '';
    photos.forEach(function(p) {
      var card = document.createElement('div');
      card.className = 'card';
      var img = document.createElement('img');
      img.alt = p.name || 'photo';
      img.src = p.image_url && p.image_url.length ? p.image_url : 'https://via.placeholder.com/400x300?text=' + encodeURIComponent((p.name || 'No Image'));
      var title = document.createElement('div');
      title.textContent = p.name || '(unnamed)';
      title.className = 'small';
      card.appendChild(img);
      card.appendChild(title);
      photosEl.appendChild(card);
    });
  }

  async function handleFormSubmit(e) {
    e.preventDefault();
    var name = el('#name').value.trim();
    var image_url = el('#image_url').value.trim();
    var msg = el('#formMsg');
    msg.style.color = '#d9534f';
    if (!name) {
      msg.textContent = 'Please enter a photo name.';
      return;
    }
    msg.textContent = 'Creating...';
    try {
      var payload = { name: name, image_url: image_url || null };
      var res = await fetch(apiBase + '/' + currentCategory, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) {
        var body = null;
        try { body = await res.json(); } catch (_) {}
        throw new Error((body && body.detail) ? body.detail : 'Server returned ' + res.status);
      }
      var created = await res.json();
      msg.style.color = '#155724';
      msg.textContent = 'Photo added.';
      el('#name').value = '';
      el('#image_url').value = '';
      // Re-fetch list (socket will also trigger refresh for other clients)
      fetchAndRender();
    } catch (err) {
      msg.style.color = '#d9534f';
      msg.textContent = 'Error: ' + err.message;
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    createCategoryTabs();
    el('#addForm').addEventListener('submit', handleFormSubmit);
    fetchAndRender();

    if (typeof io !== 'undefined') {
      var socket = io();
      socket.on('connect', function () { console.log('Connected to server'); });
      socket.on('photo_added', function (photo) {
        if (photo && photo.category === currentCategory) {
          fetchAndRender();
        }
      });
    } else {
      console.warn('Socket.IO client not available');
    }
  });
})();