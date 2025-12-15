const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'data.json');

// Allowed categories
const CATEGORIES = new Set(['landscape', 'plants', 'animals', 'sky']);

// Load or initialize data
let data = { photos: [] };
try {
  if (fs.existsSync(DATA_FILE)) {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    data = JSON.parse(raw) || data;
    if (!Array.isArray(data.photos)) data.photos = [];
  } else {
    // initialize empty store
    data = { photos: [] };
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
  }
} catch (err) {
  console.error('Failed to load data file, starting with empty store:', err);
  data = { photos: [] };
}

// Simple id generator based on existing max id
let nextId = data.photos.reduce((max, p) => Math.max(max, p.id || 0), 0) + 1;

function persist() {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
  } catch (err) {
    console.error('Failed to persist data:', err);
  }
}

// Middleware
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// API: get photos by category
app.get('/api/:category', (req, res) => {
  const category = req.params.category;
  if (!CATEGORIES.has(category)) {
    return res.status(400).json({ detail: 'Invalid category' });
  }
  const rows = data.photos
    .filter(p => p.category === category)
    .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
  res.json(rows);
});

// API: create photo for category
app.post('/api/:category', (req, res) => {
  const category = req.params.category;
  if (!CATEGORIES.has(category)) {
    return res.status(400).json({ detail: 'Invalid category' });
  }
  const name = (req.body.name || '').toString().trim();
  const image_url = req.body.image_url ? req.body.image_url.toString().trim() : null;
  if (!name) return res.status(400).json({ detail: 'name is required' });

  const created_at = new Date().toISOString();
  const photo = { id: nextId++, name, category, image_url, created_at };
  data.photos.push(photo);
  persist();

  // Notify clients
  io.emit('photo_added', photo);

  res.status(201).json(photo);
});

// Health
app.get('/health', (req, res) => res.json({ ok: true }));

// Serve index.html for root (static already serves public/index.html)
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Socket.IO logging
io.on('connection', socket => {
  console.log('Client connected', socket.id);
  socket.on('disconnect', () => {
    console.log('Client disconnected', socket.id);
  });
});

server.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});