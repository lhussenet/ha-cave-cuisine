// Existing backups and Home Assistant imports use a single string with one step per line.
function validSteps(value) {
  return typeof value === 'string' || (Array.isArray(value) && value.length > 0 &&
    value.every(step => step && typeof step.text === 'string' && step.text.trim() &&
      (step.photo == null || step.photo === '' || (typeof step.photo === 'string' &&
        /^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(step.photo)))))
}

function recipeSteps(value = '') {
  if (typeof value === 'string') {
    return value.split(/\r?\n/).filter(line => line.trim()).map(text => ({text}))
  }
  return value.map(({text, photo}) => ({text, photo: safePhoto(photo)}))
}

function stepList(value) {
  return recipeSteps(value).map(({text, photo}, index) =>
    '<li><span>' + e(text) + '</span>' +
    (photo ? '<img loading="lazy" alt="Illustration de l’étape ' + (index + 1) + '" src="' + e(photo) + '">' : '') +
    '</li>').join('')
}

async function resizePhoto(file) {
  const bitmap = await createImageBitmap(file)
  try {
    const scale = Math.min(1, 900 / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', .78)
  } finally {
    bitmap.close?.()
  }
}

function stepFields() {
  return '<section class="field wide"><h3>Préparation</h3>' +
    '<p class="helper">Glissez la poignée ou utilisez les flèches pour changer l’ordre des étapes.</p>' +
    '<div id="step-list"></div><button type="button" class="btn" id="add-step">' +
    icon('plus') + 'Ajouter une étape</button></section>'
}

function mountSteps(value) {
  const list = $('#step-list')
  const steps = recipeSteps(value)
  if (!steps.length) steps.push({text: ''})
  steps.forEach(add)
  numberSteps(list)
  $('#add-step').onclick = () => {
    const row = add({text: ''})
    numberSteps(list)
    row.querySelector('textarea').focus({preventScroll: true})
    row.scrollIntoView({block: 'nearest'})
  }

  function add(step) {
    const row = document.createElement('div')
    row.className = 'step-editor'
    row.innerHTML = `
      <div class="step-tools">
        <button type="button" class="handle" aria-label="Déplacer l’étape">⠿</button>
        <strong class="step-title"></strong>
        <button type="button" class="up" aria-label="Monter l’étape">↑</button>
        <button type="button" class="down" aria-label="Descendre l’étape">↓</button>
        <button type="button" class="remove" aria-label="Supprimer l’étape">×</button>
      </div>
      <textarea required rows="3" placeholder="Décrivez cette étape…"></textarea>
      <div class="step-image">
        <img hidden alt="Aperçu">
        <label>${icon('camera')}<span></span><input type="file" accept="image/*"></label>
        <button type="button" hidden>Retirer l’image</button>
      </div>`
    const get = selector => row.querySelector(selector)
    get('textarea').value = step.text
    list.append(row)
    const preview = get('img'), removePhoto = get('.step-image button'), input = get('input')
    function display(photo) {
      preview.hidden = removePhoto.hidden = !photo
      if (photo) preview.src = photo
      else preview.removeAttribute('src')
      get('.step-image span').textContent = photo ? 'Changer l’image' : 'Ajouter une image'
    }
    display(step.photo)
    removePhoto.onclick = () => display('')
    input.onchange = async () => {
      const file = input.files[0]
      if (!file) return
      row.dataset.loading = '1'
      input.disabled = removePhoto.disabled = true
      try {
        display(await resizePhoto(file))
      } catch {
        toast('Image illisible. Essayez un fichier JPG ou PNG.')
      } finally {
        input.value = ''
        input.disabled = removePhoto.disabled = false
        delete row.dataset.loading
      }
    }
    get('.remove').onclick = () => {
      row.remove()
      numberSteps(list)
    }
    const handle = get('.handle')
    function move(direction) {
      const other = direction < 0 ? row.previousElementSibling : row.nextElementSibling
      if (!other) return
      if (direction < 0) other.before(row)
      else other.after(row)
      numberSteps(list)
      handle.focus({preventScroll:true})
      row.scrollIntoView({block:'nearest'})
    }
    get('.up').onclick = () => move(-1)
    get('.down').onclick = () => move(1)
    handle.onkeydown = event => {
      if (!['ArrowUp','ArrowDown'].includes(event.key)) return
      event.preventDefault()
      move(event.key === 'ArrowUp' ? -1 : 1)
    }
    handle.onpointerdown = event => dragStep(event,list,row)
    return row
  }
}
function numberSteps(steps) {
  Array.from(steps.children).forEach((row, i) => {
    const title = 'Étape ' + (i + 1)
    row.querySelector('.step-title').textContent = title
    row.querySelector('textarea').setAttribute('aria-label', title)
    row.querySelector('.up').disabled = i === 0
    row.querySelector('.down').disabled = i === steps.children.length - 1
    row.querySelector('.remove').disabled = steps.children.length === 1
  })
}

function dragStep(event, steps, row) {
  if (event.button !== 0 || !event.isPrimary) return
  const handle = event.currentTarget
  handle.setPointerCapture(event.pointerId)
  let y = event.clientY,
    frame,
    before,
    after
  const rows = Array.from(steps.children)
  function clear() {
    before?.classList.remove('insertBefore')
    after?.classList.remove('insertAfter')
  }
  function mark() {
    clear()
    before = rows.find((item) => {
      const rect = item.getBoundingClientRect()
      return y < rect.top + rect.height / 2
    })
    after = before ? null : rows.at(-1)
    before?.classList.add('insertBefore')
    after?.classList.add('insertAfter')
  }
  function scroll() {
    const dlg = steps.closest('.modal')
    if (!dlg) return
    const rect = dlg.getBoundingClientRect()
    const delta = y < rect.top + 52 ? -10 : y > rect.bottom - 52 ? 10 : 0
    if (delta) {
      dlg.scrollTop += delta
      mark()
    }
    frame = requestAnimationFrame(scroll)
  }
  function finish() {
    cancelAnimationFrame(frame)
    clear()
    row.classList.remove('dragging')
    handle.onpointermove =
      handle.onpointerup =
      handle.onlostpointercapture =
        null
  }
  handle.onpointermove = (e) => {
    y = e.clientY
    if (!frame && Math.abs(y - event.clientY) > 4) {
      row.classList.add('dragging')
      scroll()
    }
    if (frame) mark()
  }
  handle.onlostpointercapture = finish
  handle.onpointerup = (e) => {
    if (frame) {
      y = e.clientY
      mark()
      steps.insertBefore(row, before || null)
      numberSteps(steps)
    }
    finish()
  }
}
