const DEFAULT_GATEWAY = 'http://localhost:8000'
const TONES = ['C', 'C#', 'Db', 'D', 'D#', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'G#', 'Ab', 'A', 'A#', 'Bb', 'B']
const PERMISSIONS = ['admin', 'editor', 'reader']

const SHARP_NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const FLAT_NOTES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']

function localNoteIndex(note) {
  let index = SHARP_NOTES.indexOf(note)
  if (index === -1) index = FLAT_NOTES.indexOf(note)
  return index
}

function localSemitones(fromTone, toTone) {
  const from = localNoteIndex(fromTone)
  const to = localNoteIndex(toTone)
  if (from === -1 || to === -1) return null
  return (to - from + 12) % 12
}

function localTransposeChord(chord, semitones, preferFlats = false) {
  const notes = preferFlats ? FLAT_NOTES : SHARP_NOTES

  return chord.split('/').map((part) => {
    const match = part.match(/^([A-G](?:#|b)?)(.*)$/)
    if (!match) return part

    const index = localNoteIndex(match[1])
    if (index === -1) return part

    return `${notes[(index + semitones + 12) % 12]}${match[2]}`
  }).join('/')
}

function localTransposeLyrics(lyrics, semitones, preferFlats = false) {
  return lyrics.replace(/\[([^\]]+)\]/g, (match, chord) =>
    `[${localTransposeChord(chord, semitones, preferFlats)}]`
  )
}
const state = {
  route: location.hash.replace(/^#/, '') || '/songs',
  token: localStorage.getItem('cl_token') || '',
  user: readJson(localStorage.getItem('cl_user')),
  gateway: localStorage.getItem('cl_gateway') || DEFAULT_GATEWAY,
  cache: {},
}

const app = document.querySelector('#app')

window.addEventListener('hashchange', () => {
  state.route = location.hash.replace(/^#/, '') || '/songs'
  render()
})

function readJson(value) {
  try { return value ? JSON.parse(value) : null } catch { return null }
}

function setRoute(route) {
  location.hash = route
}

function apiUrl(path) {
  const base = state.gateway.replace(/\/$/, '')
  return `${base}${path.startsWith('/api') ? path : `/api${path}`}`
}

async function request(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) }
  if (state.token) headers.Authorization = `Bearer ${state.token}`

  const response = await fetch(apiUrl(path), { ...options, headers })
  const text = await response.text()
  let data = null
  if (text) {
    try { data = JSON.parse(text) } catch { data = text }
  }

  if (data && typeof data.body === 'string' && data.status !== undefined) {
    const proxyStatus = data.status
    try { data = JSON.parse(data.body) } catch { data = data.body }
    if (proxyStatus >= 400) throw makeError(proxyStatus, data)
  }

  if (!response.ok) throw makeError(response.status, data)
  return data
}

function makeError(status, data) {
  const error = new Error(data?.message || data?.error || 'No se pudo completar la solicitud')
  error.status = status
  error.data = data
  if (status === 401) logout(false)
  return error
}

const api = {
  login: (email, password) => request('/api/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  register: (name, email, password) => request('/api/register', { method: 'POST', body: JSON.stringify({ name, email, password }) }),
  logout: () => request('/api/logout', { method: 'POST' }),
  songs: (search = '') => request(`/api/songs${search ? `?search=${encodeURIComponent(search)}` : ''}`),
  song: (id) => request(`/api/song/${id}`),
  createSong: (data) => request('/api/createSong', { method: 'POST', body: JSON.stringify(data) }),
  updateSong: (id, data) => request(`/api/updateSong/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteSong: (id) => request(`/api/deleteSong/${id}`, { method: 'DELETE' }),
  authors: () => request('/api/authors'),
  createAuthor: (name) => request('/api/createAuthor', { method: 'POST', body: JSON.stringify({ name }) }),
  collections: () => request('/api/collections'),
  collection: (id) => request(`/api/collection/${id}`),
  createCollection: (data) => request('/api/createCollection', { method: 'POST', body: JSON.stringify(data) }),
  updateCollection: (id, data) => request(`/api/updateCollection/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteCollection: (id) => request(`/api/deleteCollection/${id}`, { method: 'DELETE' }),
  addSongToCollection: (id, id_song) => request(`/api/collection/${id}/addSong`, { method: 'POST', body: JSON.stringify({ id_song }) }),
  removeSongFromCollection: (id, id_song) => request(`/api/collection/${id}/removeSong/${id_song}`, { method: 'DELETE' }),
  groups: () => request('/api/groups'),
  group: (id) => request(`/api/groups/${id}`),
  createGroup: (name) => request('/api/groups', { method: 'POST', body: JSON.stringify({ name }) }),
  deleteGroup: (id) => request(`/api/groups/${id}`, { method: 'DELETE' }),
  addMember: (group_id, email, permission) => request(`/api/groups/${group_id}/members`, { method: 'POST', body: JSON.stringify({ email, permission }) }),
  updateMember: (group_id, user_id, permission) => request(`/api/groups/${group_id}/members/${user_id}`, { method: 'PUT', body: JSON.stringify({ permission }) }),
  removeMember: (group_id, user_id) => request(`/api/groups/${group_id}/members/${user_id}`, { method: 'DELETE' }),
  groupCollections: (groupId) => request(`/api/collections/group/${groupId}`),
}

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;',
  }[char]))
}

function normalizeList(data, key) {
  if (Array.isArray(data)) return data
  if (Array.isArray(data?.[key])) return data[key]
  return []
}

function toast(message, type = '') {
  const existing = document.querySelector('.toast')
  if (existing) existing.remove()
  const el = document.createElement('div')
  el.className = `toast ${type}`
  el.textContent = message
  document.body.appendChild(el)
  setTimeout(() => el.remove(), 3400)
}

function render() {
  if (!state.token && state.route.startsWith('/register')) return renderAuth('register')
  if (!state.token) return renderAuth('login')
  renderShell()
}

function renderAuth(mode) {
  const isRegister = mode === 'register'
  app.innerHTML = `
    <main class="auth-shell">
      <section class="brand-panel">
        <div>
          <div class="brand-mark">♪</div>
          <h1 class="brand-title">ChordLyrics</h1>
          <p class="brand-copy">Gestiona canciones, colecciones y grupos desde la web usando el gateway del backend.</p>
        </div>
        <div class="brand-note">Gateway actual: ${escapeHtml(state.gateway)}</div>
      </section>
      <section class="auth-main">
        <form class="auth-card" id="authForm">
          <h2 class="form-title">${isRegister ? 'Crear cuenta' : 'Iniciar sesion'}</h2>
          <p class="form-subtitle">${isRegister ? 'Registra tu usuario para entrar a ChordLyrics.' : 'Entra con tu correo y contrasena.'}</p>
          ${isRegister ? field('name', 'Nombre', 'text', 'Tu nombre') : ''}
          ${field('email', 'Correo electronico', 'email', 'correo@ejemplo.com')}
          ${field('password', 'Contrasena', 'password', '********')}
          <div class="field">
            <label for="gateway">Gateway</label>
            <input id="gateway" name="gateway" value="${escapeHtml(state.gateway)}" />
          </div>
          <button class="btn primary full" type="submit">${isRegister ? 'Registrarme' : 'Entrar'}</button>
          <p>
            ${isRegister ? 'Ya tienes cuenta?' : 'No tienes cuenta?'}
            <button class="link-btn" type="button" id="switchAuth">${isRegister ? 'Inicia sesion' : 'Crea una'}</button>
          </p>
        </form>
      </section>
    </main>
  `

  document.querySelector('#switchAuth').onclick = () => setRoute(isRegister ? '/login' : '/register')
  document.querySelector('#authForm').onsubmit = async (event) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    state.gateway = String(form.get('gateway') || DEFAULT_GATEWAY).trim()
    localStorage.setItem('cl_gateway', state.gateway)
    const button = event.currentTarget.querySelector('button[type="submit"]')
    button.disabled = true
    try {
      const data = isRegister
        ? await api.register(form.get('name'), form.get('email'), form.get('password'))
        : await api.login(form.get('email'), form.get('password'))
      state.token = data.token
      state.user = data.user
      localStorage.setItem('cl_token', state.token)
      localStorage.setItem('cl_user', JSON.stringify(state.user))
      setRoute('/songs')
    } catch (error) {
      toast(error.message, 'error')
    } finally {
      button.disabled = false
    }
  }
}

function field(name, label, type = 'text', placeholder = '') {
  return `
    <div class="field">
      <label for="${name}">${label}</label>
      <input id="${name}" name="${name}" type="${type}" placeholder="${placeholder}" required />
    </div>
  `
}

function renderShell() {
  app.innerHTML = `
    <main class="workspace">
      <aside class="sidebar">
        <div class="sidebar-brand"><span class="mini-mark">♪</span> ChordLyrics</div>
        <nav class="nav">
          ${navButton('/songs', 'Canciones')}
          ${navButton('/collections', 'Colecciones')}
          ${navButton('/groups', 'Grupos')}
          ${navButton('/profile', 'Perfil')}
        </nav>
        <div class="gateway-box">
          <span>Gateway</span>
          <input class="inline-input" id="gatewayInput" value="${escapeHtml(state.gateway)}" />
          <button class="btn line" id="saveGateway">Guardar URL</button>
        </div>
      </aside>
      <section class="main" id="view"></section>
    </main>
  `
  bindRouteButtons()
  document.querySelector('#saveGateway').onclick = () => {
    state.gateway = document.querySelector('#gatewayInput').value.trim() || DEFAULT_GATEWAY
    localStorage.setItem('cl_gateway', state.gateway)
    toast('Gateway actualizado', 'ok')
  }

  const route = state.route
  if (route.startsWith('/song/new')) return renderSongForm()
  if (route.startsWith('/song/edit/')) return renderSongForm(route.split('/').pop())
  if (route.startsWith('/song/')) return renderSongDetail(route.split('/').pop())
  if (route.startsWith('/collection/')) return renderCollectionDetail(route.split('/').pop())
  if (route.startsWith('/collections')) return renderCollections()
  if (route.startsWith('/group/')) return renderGroupDetail(route.split('/').pop())
  if (route.startsWith('/groups')) return renderGroups()
  if (route.startsWith('/profile')) return renderProfile()
  renderSongs()
}

function navButton(route, label) {
  const active = state.route.startsWith(route) || (route === '/songs' && state.route.startsWith('/song'))
  return `<button class="${active ? 'active' : ''}" data-route="${route}">${label}</button>`
}

async function loadIntoView(loader) {
  const view = document.querySelector('#view')
  view.innerHTML = '<div class="panel">Cargando...</div>'
  try {
    await loader(view)
  } catch (error) {
    view.innerHTML = `<div class="empty">${escapeHtml(error.message)}</div>`
  }
}

function renderSongs() {
  loadIntoView(async (view) => {
    const search = state.cache.songSearch || ''
    const data = await api.songs(search)
    const songs = normalizeList(data, 'songs')
    view.innerHTML = `
      <header class="topbar">
        <div><h1>Canciones</h1><p>${songs.length} canciones disponibles</p></div>
        <button class="btn primary" data-route="/song/new">+ Nueva cancion</button>
      </header>
      <section class="panel">
        <div class="row">
          <input class="inline-input grow" id="songSearch" placeholder="Buscar canciones..." value="${escapeHtml(search)}" />
          <button class="btn line" id="searchBtn">Buscar</button>
        </div>
      </section>
      <section class="grid">
        ${songs.length ? songs.map(songCard).join('') : '<div class="empty">No hay canciones para mostrar.</div>'}
      </section>
    `
    bindRouteButtons()
    document.querySelector('#searchBtn').onclick = () => {
      state.cache.songSearch = document.querySelector('#songSearch').value.trim()
      renderSongs()
    }
    document.querySelector('#songSearch').onkeydown = (event) => {
      if (event.key === 'Enter') document.querySelector('#searchBtn').click()
    }
  })
}

function songCard(song) {
  const authors = song.authors?.map((a) => a.name).join(', ') || 'Sin autor'
  return `
    <article class="item">
      <div class="row">
        <div class="item-title grow">${escapeHtml(song.name)}</div>
        ${song.tone ? `<span class="badge">${escapeHtml(song.tone)}</span>` : ''}
      </div>
      <div class="item-meta">${escapeHtml(authors)}</div>
      <button class="btn line" data-route="/song/${song.id}">Ver detalle</button>
    </article>
  `
}

function renderSongDetail(id) {
  loadIntoView(async (view) => {
    const [song, collectionsData] = await Promise.all([
      api.song(id),
      api.collections().catch(() => ({ collections: [] })),
    ])
    const notes = TONES
    const collections = normalizeList(collectionsData, 'collections')
    const isOwner = song.id_user === state.user?.id
    view.innerHTML = `
      <header class="topbar">
        <div>
          <h1>${escapeHtml(song.name)}</h1>
          <p>${escapeHtml(song.authors?.map((a) => a.name).join(', ') || 'Sin autor')}</p>
        </div>
        <div class="row">
          ${isOwner ? `<button class="btn line" data-route="/song/edit/${song.id}">Editar</button><button class="btn danger" id="deleteSong">Eliminar</button>` : ''}
          <button class="btn line" data-route="/songs">Volver</button>
        </div>
      </header>
      <section class="two-col">
        <div class="panel">
          <div class="section-head">
            <h2>Letra</h2>
            <span class="badge" id="currentTone">${escapeHtml(song.tone || 'C')}</span>
          </div>
          <div class="lyrics" id="lyrics">${renderLyrics(song.lyric || '')}</div>
        </div>
        <aside class="panel">
          <h2>Acciones</h2>
          <div class="field">
            <label>Transponer a</label>
            <select id="targetTone">${notes.map((note) => `<option value="${escapeHtml(note)}">${escapeHtml(note)}</option>`).join('')}</select>
          </div>
          <button class="btn primary full" id="transposeSong">Transponer</button>
          <hr />
          <div class="field">
            <label>Agregar a coleccion</label>
            <select id="collectionPicker">
              <option value="">Seleccionar...</option>
              ${collections.map((col) => `<option value="${escapeHtml(col._id || col.id)}">${escapeHtml(col.name)}</option>`).join('')}
            </select>
          </div>
          <button class="btn ghost full" id="addToCollection">Agregar</button>
        </aside>
      </section>
    `
    bindRouteButtons()
    let currentTone = song.tone || 'C'
    let currentLyric = song.lyric || ''
    document.querySelector('#transposeSong').onclick = async () => {
      const targetTone = document.querySelector('#targetTone').value
      if (!targetTone || targetTone === currentTone) return
      try {
        const data = await api.transpose({ id_song: song.id, lyric: currentLyric, tone_origin: currentTone, tone_destiny: targetTone })
        currentLyric = data.letra_transpuesta || currentLyric
        currentTone = targetTone
        document.querySelector('#lyrics').innerHTML = renderLyrics(currentLyric)
        document.querySelector('#currentTone').textContent = currentTone
      } catch (error) { toast(error.message, 'error') }
    }
    document.querySelector('#addToCollection').onclick = async () => {
      const collectionId = document.querySelector('#collectionPicker').value
      if (!collectionId) return toast('Selecciona una coleccion', 'error')
      try {
        await api.addSongToCollection(collectionId, song.id)
        toast('Cancion agregada a la coleccion', 'ok')
      } catch (error) { toast(error.message, 'error') }
    }
    const deleteButton = document.querySelector('#deleteSong')
    if (deleteButton) deleteButton.onclick = async () => {
      if (!confirm('Eliminar esta cancion?')) return
      await api.deleteSong(song.id)
      toast('Cancion eliminada', 'ok')
      setRoute('/songs')
    }
  })
}

function renderLyrics(lyrics) {
  return escapeHtml(lyrics).split('\n').map((line) => {
    if (!line.includes('[')) return `<div class="lyric-line"><span class="word">${line || '&nbsp;'}</span></div>`
    const parts = []
    const first = line.indexOf('[')
    if (first > 0) parts.push({ chord: '', text: line.slice(0, first) })
    const regex = /\[([^\]]+)\]([^\[]*)/g
    let match
    while ((match = regex.exec(line)) !== null) parts.push({ chord: match[1], text: match[2] })
    return `<div class="lyric-line">${parts.map((part) => `<span class="lyric-part"><span class="chord">${part.chord}</span><span class="word">${part.text || ' '}</span></span>`).join('')}</div>`
  }).join('')
}

function renderSongForm(id = null) {
  loadIntoView(async (view) => {
    const [authorsData, song] = await Promise.all([
      api.authors().catch(() => []),
      id ? api.song(id) : Promise.resolve(null),
    ])
    const authors = normalizeList(authorsData, 'authors')
    const selected = new Set(song?.authors?.map((author) => String(author.id)) || [])
    view.innerHTML = `
      <header class="topbar">
        <div><h1>${id ? 'Editar cancion' : 'Nueva cancion'}</h1><p>Letra en formato ChordPro, ejemplo: [C]Hola [G]mundo</p></div>
        <button class="btn line" data-route="${id ? `/song/${id}` : '/songs'}">Cancelar</button>
      </header>
      <form class="panel" id="songForm">
        <div class="form-grid">
          <div class="field"><label>Nombre</label><input name="name" required value="${escapeHtml(song?.name || '')}" /></div>
          <div class="field"><label>Tono</label><select name="tone">${TONES.map((tone) => `<option ${tone === (song?.tone || 'C') ? 'selected' : ''}>${tone}</option>`).join('')}</select></div>
        </div>
        <div class="field">
          <label>Autores</label>
          <select name="author_ids" multiple size="5">${authors.map((author) => `<option value="${author.id}" ${selected.has(String(author.id)) ? 'selected' : ''}>${escapeHtml(author.name)}</option>`).join('')}</select>
        </div>
        <div class="row">
          <input class="inline-input grow" id="newAuthor" placeholder="Nuevo autor" />
          <button class="btn line" type="button" id="createAuthor">Crear autor</button>
        </div>
        <div class="field"><label>Letra</label><textarea name="lyric" required>${escapeHtml(song?.lyric || '')}</textarea></div>
        <button class="btn primary" type="submit">Guardar</button>
      </form>
    `
    bindRouteButtons()
    document.querySelector('#createAuthor').onclick = async () => {
      const name = document.querySelector('#newAuthor').value.trim()
      if (!name) return
      try { await api.createAuthor(name); toast('Autor creado', 'ok'); renderSongForm(id) } catch (error) { toast(error.message, 'error') }
    }
    document.querySelector('#songForm').onsubmit = async (event) => {
      event.preventDefault()
      const form = new FormData(event.currentTarget)
      const author_ids = [...event.currentTarget.querySelector('[name="author_ids"]').selectedOptions].map((option) => Number(option.value))
      const payload = { name: form.get('name').trim(), lyric: form.get('lyric').trim(), tone: form.get('tone'), author_ids }
      try {
        id ? await api.updateSong(id, payload) : await api.createSong(payload)
        toast('Cancion guardada', 'ok')
        setRoute(id ? `/song/${id}` : '/songs')
      } catch (error) { toast(error.message, 'error') }
    }
  })
}

function renderCollections() {
  loadIntoView(async (view) => {
    const data = await api.collections()
    const collections = normalizeList(data, 'collections')
    view.innerHTML = `
      <header class="topbar">
        <div><h1>Colecciones</h1><p>${collections.length} colecciones</p></div>
        <button class="btn primary" id="newCollection">+ Nueva coleccion</button>
      </header>
      <section class="grid">
        ${collections.length ? collections.map(collectionCard).join('') : '<div class="empty">No tienes colecciones.</div>'}
      </section>
    `
    bindRouteButtons()
    document.querySelector('#newCollection').onclick = () => openPromptModal('Nueva coleccion', 'Nombre', async (name) => {
      await api.createCollection({ name })
      renderCollections()
    })
  })
}

function collectionCard(collection) {
  const id = collection._id || collection.id
  return `
    <article class="item">
      <div class="item-title">${escapeHtml(collection.name)}</div>
      <div class="item-meta">${collection.id_group ? 'Coleccion de grupo' : 'Coleccion personal'}</div>
      <button class="btn line" data-route="/collection/${id}">Ver coleccion</button>
    </article>
  `
}

function renderCollectionDetail(id) {
  loadIntoView(async (view) => {
    const collectionData = await api.collection(id)
    const collection = collectionData.collection || collectionData
    const songRefs = collection.songs || []
    const songs = (await Promise.all(songRefs.map((ref) => api.song(ref.id_song).catch(() => null)))).filter(Boolean)
    view.innerHTML = `
      <header class="topbar">
        <div><h1>${escapeHtml(collection.name)}</h1><p>${songs.length} canciones</p></div>
        <div class="row"><button class="btn danger" id="deleteCollection">Eliminar</button><button class="btn line" data-route="/collections">Volver</button></div>
      </header>
      <section class="grid">
        ${songs.length ? songs.map((song) => `
          <article class="item">
            <div class="item-title">${escapeHtml(song.name)}</div>
            <div class="item-meta">${escapeHtml(song.authors?.map((a) => a.name).join(', ') || 'Sin autor')}</div>
            <div class="row"><button class="btn line" data-route="/song/${song.id}">Abrir</button><button class="btn danger" data-remove-song="${song.id}">Quitar</button></div>
          </article>
        `).join('') : '<div class="empty">Coleccion vacia. Agrega canciones desde el detalle de una cancion.</div>'}
      </section>
    `
    bindRouteButtons()
    document.querySelector('#deleteCollection').onclick = async () => {
      if (!confirm('Eliminar esta coleccion?')) return
      await api.deleteCollection(id)
      setRoute('/collections')
    }
    document.querySelectorAll('[data-remove-song]').forEach((button) => {
      button.onclick = async () => {
        await api.removeSongFromCollection(id, button.dataset.removeSong)
        renderCollectionDetail(id)
      }
    })
  })
}

function renderGroups() {
  loadIntoView(async (view) => {
    const data = await api.groups()
    const groups = normalizeList(data, 'groups')
    view.innerHTML = `
      <header class="topbar">
        <div><h1>Grupos</h1><p>${groups.length} grupos</p></div>
        <button class="btn primary" id="newGroup">+ Nuevo grupo</button>
      </header>
      <section class="grid">
        ${groups.length ? groups.map((group) => `
          <article class="item">
            <div class="row"><div class="item-title grow">${escapeHtml(group.name)}</div>${group.permission ? `<span class="badge">${escapeHtml(group.permission)}</span>` : ''}</div>
            <button class="btn line" data-route="/group/${group.id}">Ver grupo</button>
          </article>
        `).join('') : '<div class="empty">No tienes grupos.</div>'}
      </section>
    `
    bindRouteButtons()
    document.querySelector('#newGroup').onclick = () => openPromptModal('Nuevo grupo', 'Nombre', async (name) => {
      await api.createGroup(name)
      renderGroups()
    })
  })
}

function renderGroupDetail(id) {
  loadIntoView(async (view) => {
    const [groupData, collectionsData] = await Promise.all([api.group(id), api.groupCollections(id).catch(() => [])])
    const group = groupData.group || groupData
    const collections = normalizeList(collectionsData, 'collections')
    const myMember = group.members?.find((member) => member.id_user === state.user?.id)
    const isAdmin = myMember?.permission === 'admin'
    view.innerHTML = `
      <header class="topbar">
        <div><h1>${escapeHtml(group.name)}</h1><p>${group.members?.length || 0} miembros</p></div>
        <div class="row">${isAdmin ? '<button class="btn danger" id="deleteGroup">Eliminar</button>' : ''}<button class="btn line" data-route="/groups">Volver</button></div>
      </header>
      <section class="two-col">
        <div class="panel">
          <h2>Colecciones</h2>
          <div class="grid">${collections.length ? collections.map(collectionCard).join('') : '<div class="empty">No hay colecciones en este grupo.</div>'}</div>
        </div>
        <aside class="panel">
          <div class="section-head"><h2>Miembros</h2>${isAdmin ? '<button class="btn ghost" id="addMember">Agregar</button>' : ''}</div>
          ${group.members?.map((member) => `
            <div class="item">
              <div class="row"><div class="item-title grow">${escapeHtml(member.name || member.email || 'Usuario')}</div><span class="badge">${escapeHtml(member.permission)}</span></div>
              ${isAdmin && member.id_user !== state.user?.id ? `<div class="row"><button class="btn line" data-perm="${member.id_user}">Cambiar permiso</button><button class="btn danger" data-remove="${member.id_user}">Remover</button></div>` : ''}
            </div>
          `).join('') || '<div class="empty">Sin miembros.</div>'}
        </aside>
      </section>
    `
    bindRouteButtons()
    const deleteButton = document.querySelector('#deleteGroup')
    if (deleteButton) deleteButton.onclick = async () => {
      if (!confirm('Eliminar este grupo?')) return
      await api.deleteGroup(id)
      setRoute('/groups')
    }
    const addButton = document.querySelector('#addMember')
    if (addButton) addButton.onclick = () => openMemberModal(id)
    document.querySelectorAll('[data-remove]').forEach((button) => {
      button.onclick = async () => {
        await api.removeMember(id, button.dataset.remove)
        renderGroupDetail(id)
      }
    })
    document.querySelectorAll('[data-perm]').forEach((button) => {
      button.onclick = () => openPermissionModal(id, button.dataset.perm)
    })
  })
}

function renderProfile() {
  const user = state.user || {}
  document.querySelector('#view').innerHTML = `
    <header class="topbar">
      <div><h1>Perfil</h1><p>Sesion activa conectada al gateway</p></div>
      <button class="btn danger" id="logout">Cerrar sesion</button>
    </header>
    <section class="panel">
      <p><strong>Nombre:</strong> ${escapeHtml(user.name || 'Sin nombre')}</p>
      <p><strong>Correo:</strong> ${escapeHtml(user.email || 'Sin correo')}</p>
      <p><strong>Gateway:</strong> ${escapeHtml(state.gateway)}</p>
    </section>
  `
  document.querySelector('#logout').onclick = () => logout()
}

async function logout(callApi = true) {
  if (callApi) await api.logout().catch(() => {})
  state.token = ''
  state.user = null
  localStorage.removeItem('cl_token')
  localStorage.removeItem('cl_user')
  setRoute('/login')
}

function openPromptModal(title, label, onSave) {
  openModal(`
    <h3>${title}</h3>
    <div class="field"><label>${label}</label><input id="modalValue" required /></div>
    <div class="row"><button class="btn primary" id="modalSave">Guardar</button><button class="btn line" id="modalCancel">Cancelar</button></div>
  `)
  document.querySelector('#modalCancel').onclick = closeModal
  document.querySelector('#modalSave').onclick = async () => {
    const value = document.querySelector('#modalValue').value.trim()
    if (!value) return
    try { await onSave(value); closeModal(); toast('Guardado', 'ok') } catch (error) { toast(error.message, 'error') }
  }
}

function openMemberModal(groupId) {
  openModal(`
    <h3>Agregar miembro</h3>
    <div class="field"><label>Correo</label><input id="memberEmail" type="email" required /></div>
    <div class="field"><label>Permiso</label><select id="memberPerm">${PERMISSIONS.map((p) => `<option value="${p}">${p}</option>`).join('')}</select></div>
    <div class="row"><button class="btn primary" id="memberSave">Agregar</button><button class="btn line" id="modalCancel">Cancelar</button></div>
  `)
  document.querySelector('#modalCancel').onclick = closeModal
  document.querySelector('#memberSave').onclick = async () => {
    try {
      await api.addMember(groupId, document.querySelector('#memberEmail').value.trim(), document.querySelector('#memberPerm').value)
      closeModal()
      renderGroupDetail(groupId)
    } catch (error) { toast(error.message, 'error') }
  }
}

function openPermissionModal(groupId, userId) {
  openModal(`
    <h3>Cambiar permiso</h3>
    <div class="field"><label>Permiso</label><select id="memberPerm">${PERMISSIONS.map((p) => `<option value="${p}">${p}</option>`).join('')}</select></div>
    <div class="row"><button class="btn primary" id="memberSave">Guardar</button><button class="btn line" id="modalCancel">Cancelar</button></div>
  `)
  document.querySelector('#modalCancel').onclick = closeModal
  document.querySelector('#memberSave').onclick = async () => {
    try {
      await api.updateMember(groupId, userId, document.querySelector('#memberPerm').value)
      closeModal()
      renderGroupDetail(groupId)
    } catch (error) { toast(error.message, 'error') }
  }
}

function openModal(content) {
  closeModal()
  const modal = document.createElement('div')
  modal.className = 'modal'
  modal.innerHTML = `<div class="modal-card">${content}</div>`
  document.body.appendChild(modal)
}

function closeModal() {
  const modal = document.querySelector('.modal')
  if (modal) modal.remove()
}

function bindRouteButtons() {
  document.querySelectorAll('[data-route]').forEach((button) => {
    button.onclick = () => setRoute(button.dataset.route)
  })
}

render()
