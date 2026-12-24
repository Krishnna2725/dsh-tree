window.__ModuleLoader__.load({
  id: 'dsh-tree',
  factory(require) {
    const React = require('react')
    const createElement = React.createElement
    // List-style JSX arrays get stable positional keys here; React otherwise logs key warnings.
    const h = (type, props, ...children) => {
      if (children.length === 1 && Array.isArray(children[0])) {
        children = [children[0].map((child, index) => (
          React.isValidElement(child) && child.key == null
            ? React.cloneElement(child, { key: 'wc-' + index })
            : child
        ))]
      }
      return createElement(type, props, ...children)
    }
    const { useEffect, useRef, useState } = React
    const useLayoutEffect = React.useLayoutEffect || React.useEffect

    /*__THEME__*/
    /*__ENGINE__*/
    /*__CSS__*/

    const NS = 'dsh-tree'
    const PLUGIN_ID = 'dsh-tree'
    const STYLE_ID = 'dsh-tree-style'

    function resolveRootUrl() {
      const url = new URL(document.baseURI)
      if (!url.pathname.endsWith('/')) url.pathname = url.pathname.replace(/[^/]*$/, '')
      url.search = ''
      url.hash = ''
      return new URL('dsh-tree/', url)
    }

    const ROOT_URL = resolveRootUrl()
    const API_ROOT = new URL('api/', ROOT_URL).href
    const ASSET_BASE = new URL('assets/', ROOT_URL).href
    const REQUEST_TIMEOUT_MS = 45_000
    let requestTimeoutMessage = 'The request timed out. Please try again.'
    const NOTICE_KEYS = new Map([
      ['天气更新失败，正在显示上次缓存的数据', 'noticeStale'],
      ['自动定位失败，稍后会自动重试', 'noticeAutoLocation'],
      ['天气暂时无法获取，稍后会自动重试', 'noticeWeather'],
    ])

    const STRINGS = {
      zh: {
        'nav': '一棵树',
        'loading': '正在读取天气…',
        'loadFailed': '天气数据读取失败',
        'requestTimeout': '请求超时，请稍后重试',
        'noticeStale': '天气更新失败，正在显示上次缓存的数据',
        'noticeAutoLocation': '自动定位失败，稍后会自动重试',
        'noticeWeather': '天气暂时无法获取，稍后会自动重试',
        'retry': '重试',
        'refresh': '刷新',
        'refreshing': '刷新中…',
        'updatedAt': '更新于 {time}',
        'notUpdated': '尚未取得天气',
        'stale': '暂时显示上一次的天气数据。',
        'noWeatherData': '暂无实况天气',
        'noLocationShort': '未选择城市',
        'scene': '场景',
        'sceneAuto': '由实况决定',
        'scene.clear': '晴朗',
        'scene.rain': '下雨',
        'scene.snow': '下雪',
        'scene.dusk': '晚霞',
        'scene.night': '月夜',
        'appearance': '外观模式',
        'appearanceLight': '浅色',
        'appearanceDark': '深色',
        'appearanceNight': '月夜固定为深色',
        'tree': '树种',
        'tree.maple': '秋枫',
        'tree.bamboo': '青竹',
        'follow': '跟随实况',
        'followNote': '按实况天气和当地昼夜自动切景；关闭后可手动选景。',
        'followHelp': '跟随实况说明',
        'sunriseAt': '日出 {time}',
        'sunsetAt': '日落 {time}',
        'sunTimesUnavailable': '暂无日出日落时间',
        'showTree': '显示一棵树',
        'showTreeNote': '仅隐藏树，界面配色不受影响。',
        'font': '界面字体',
        'font.default': '默认',
        'font.serif': '宋体',
        'font.kai': '楷体',
        'font.custom': '自定义',
        'customFontPlaceholder': '输入本机字体名，如 思源宋体',
        'apply': '应用',
        'city': '城市与天气',
        'searchPlaceholder': '输入城市名',
        'search': '搜索',
        'searching': '搜索中…',
        'autoLocate': '自动定位',
        'locating': '定位中…',
        'noLocation': '还没有位置。请搜索城市，或使用自动定位。',
        'chooseCity': '选择城市',
        'noResults': '没有找到匹配的城市。',
        'autoLocateNote': '自动定位根据网络 IP 估算，可能不够精确。',
        'saving': '保存中…',
        'savingCity': '正在切换城市…',
        'treeUnavailable': '树暂时未能显示，天气与配色仍可使用。',
        'close': '关闭',
        'adjustTree': '调整位置和大小',
        'finishAdjust': '完成调整',
        'resetTreeLayout': '恢复默认位置和大小',
        'adjustHint': '拖动移动 · 拖四角缩放 · Esc 完成',
      },
      en: {
        'nav': 'dsh-tree',
        'loading': 'Reading the weather…',
        'loadFailed': 'Weather data is unavailable',
        'requestTimeout': 'The request timed out. Please try again.',
        'noticeStale': 'Weather update failed; showing the cached weather.',
        'noticeAutoLocation': 'Automatic location failed; it will retry automatically.',
        'noticeWeather': 'Weather is temporarily unavailable; it will retry automatically.',
        'retry': 'Retry',
        'refresh': 'Refresh',
        'refreshing': 'Refreshing…',
        'updatedAt': 'Updated {time}',
        'notUpdated': 'No weather fetched yet',
        'stale': 'Showing the previous weather for now.',
        'noWeatherData': 'No live weather',
        'noLocationShort': 'No city selected',
        'scene': 'Scene',
        'sceneAuto': 'Follows live conditions',
        'scene.clear': 'Clear',
        'scene.rain': 'Rain',
        'scene.snow': 'Snow',
        'scene.dusk': 'Dusk',
        'scene.night': 'Moonlit night',
        'appearance': 'Appearance',
        'appearanceLight': 'Light',
        'appearanceDark': 'Dark',
        'appearanceNight': 'Moonlit night stays dark',
        'tree': 'Tree',
        'tree.maple': 'Maple',
        'tree.bamboo': 'Bamboo',
        'follow': 'Follow live weather',
        'followNote': 'Switch scenes automatically from live weather and local daylight. Turn it off to choose a scene yourself.',
        'followHelp': 'About following live weather',
        'sunriseAt': 'Sunrise {time}',
        'sunsetAt': 'Sunset {time}',
        'sunTimesUnavailable': 'Sunrise and sunset unavailable',
        'showTree': 'Show tree',
        'showTreeNote': 'Hides the tree only; interface colors stay the same.',
        'font': 'Interface font',
        'font.default': 'Default',
        'font.serif': 'Serif',
        'font.kai': 'Kai',
        'font.custom': 'Custom',
        'customFontPlaceholder': 'Local font name, e.g. Songti SC',
        'apply': 'Apply',
        'city': 'City & weather',
        'searchPlaceholder': 'Type a city name',
        'search': 'Search',
        'searching': 'Searching…',
        'autoLocate': 'Locate me',
        'locating': 'Locating…',
        'noLocation': 'No location yet. Search for a city or use automatic location.',
        'chooseCity': 'Choose a city',
        'noResults': 'No matching city found.',
        'autoLocateNote': 'Automatic location uses your network IP and may be approximate.',
        'saving': 'Saving…',
        'savingCity': 'Switching city…',
        'treeUnavailable': 'The tree could not be displayed; weather and colors still work.',
        'close': 'Close',
        'adjustTree': 'Adjust position & size',
        'finishAdjust': 'Done adjusting',
        'resetTreeLayout': 'Reset position & size',
        'adjustHint': 'Drag to move · corners to resize · Esc to finish',
      },
    }

    // v2 stores nx against the main conversation column instead of the whole
    // viewport, so an older saved position would land in the wrong place.
    const TREE_LAYOUT_KEY = 'dsh-tree:tree-layout:v2'
    function clampNumber(value, min, max) {
      return Math.max(min, Math.min(max, value))
    }
    function readTreeLayout() {
      try {
        const raw = window.localStorage.getItem(TREE_LAYOUT_KEY)
        if (!raw) return null
        const parsed = JSON.parse(raw)
        if (!parsed || typeof parsed !== 'object') return null
        const scale = Number(parsed.scale)
        const nx = Number(parsed.nx)
        const ny = Number(parsed.ny)
        if (!Number.isFinite(scale) || !Number.isFinite(nx) || !Number.isFinite(ny)) return null
        return {
          scale: clampNumber(scale, 0.45, 2.4),
          nx: clampNumber(nx, 0, 1),
          ny: clampNumber(ny, 0, 1),
        }
      } catch (error) {
        return null
      }
    }
    function writeTreeLayout(layout) {
      try { window.localStorage.setItem(TREE_LAYOUT_KEY, JSON.stringify(layout)) } catch (error) { /* storage unavailable */ }
    }
    function clearTreeLayout() {
      try { window.localStorage.removeItem(TREE_LAYOUT_KEY) } catch (error) { /* storage unavailable */ }
    }
    function layoutFromFrame(frame) {
      const areaLeft = Number.isFinite(frame.areaLeft) ? frame.areaLeft : 0
      const areaWidth = Number.isFinite(frame.areaWidth) ? frame.areaWidth : frame.viewportWidth
      const maxX = areaWidth - frame.width
      const maxY = frame.viewportHeight - frame.height
      return {
        scale: frame.scale,
        nx: maxX > 0 ? clampNumber((frame.x - areaLeft) / maxX, 0, 1) : 0,
        ny: maxY > 0 ? clampNumber(frame.y / maxY, 0, 1) : 0,
      }
    }
    // The tree belongs to the main conversation column, not the window: find
    // that column from the host layout (rightbar's previous sibling).
    function findMainColumn(host) {
      if (!host || typeof host.closest !== 'function') return null
      const overlay = host.closest('[data-shell-overlay]')
      const frame = overlay && overlay.parentElement
      if (!frame) return null
      const rightbar = frame.querySelector(':scope > [data-rightbar-col]')
      return rightbar ? rightbar.previousElementSibling : null
    }

    function errorMessage(error) {
      if (error && typeof error.message === 'string' && error.message) return error.message
      return String(error)
    }

    async function requestApi(pathname, options) {
      const settings = options || {}
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
      const init = {
        method: settings.method || 'GET',
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      }
      if (settings.body !== undefined) {
        init.headers['Content-Type'] = 'application/json'
        init.body = JSON.stringify(settings.body)
      }
      let response
      let text
      try {
        response = await fetch(new URL(pathname, API_ROOT).href, init)
        text = await response.text()
      } catch (error) {
        if (error && error.name === 'AbortError') throw new Error(requestTimeoutMessage)
        throw new Error(errorMessage(error))
      } finally {
        clearTimeout(timeout)
      }
      let payload = null
      if (text) {
        try { payload = JSON.parse(text) } catch (error) { payload = null }
      }
      if (!response.ok) {
        const message = payload && payload.error && payload.error.message
          ? payload.error.message
          : 'HTTP ' + response.status
        const failure = new Error(message)
        failure.status = response.status
        throw failure
      }
      return payload
    }

    async function searchCities(query) {
      const payload = await requestApi('search?q=' + encodeURIComponent(query))
      return payload && Array.isArray(payload.results) ? payload.results : []
    }

    function createStore() {
      let snapshot = Object.freeze({
        state: null,
        loading: true,
        busy: null,
        error: null,
        treeError: null,
      })
      let disposed = false
      let queue = Promise.resolve()
      const listeners = new Set()

      function set(patch) {
        if (disposed) return
        snapshot = Object.freeze(Object.assign({}, snapshot, patch))
        for (const listener of Array.from(listeners)) {
          try { listener() } catch (error) { console.error('[dsh-tree] subscriber failed', error) }
        }
      }

      function subscribe(listener) {
        listeners.add(listener)
        return () => listeners.delete(listener)
      }

      function enqueue(task) {
        const next = queue.then(task, task)
        queue = next.catch(() => {})
        return next
      }

      async function runMutation(busy, run) {
        return enqueue(async () => {
          set({ busy, error: null })
          try {
            const state = await run()
            set({ state, busy: null })
            return state
          } catch (error) {
            set({ busy: null, error: errorMessage(error) })
            return null
          }
        })
      }

      function load() {
        return enqueue(async () => {
          set({ loading: true, error: null })
          try {
            const state = await requestApi('state')
            set({ state, loading: false })
            return state
          } catch (error) {
            set({ loading: false, error: errorMessage(error) })
            return null
          }
        })
      }

      function reload() {
        return enqueue(async () => {
          try {
            const state = await requestApi('state')
            set({ state, error: null })
            return state
          } catch (error) {
            set({ error: errorMessage(error) })
            return null
          }
        })
      }

      return {
        getSnapshot() { return snapshot },
        subscribe,
        load,
        reload,
        retry: load,
        setPreferences(patch) {
          return runMutation('preferences', () => requestApi('preferences', { method: 'POST', body: patch }))
        },
        chooseCity(city) {
          return runMutation('city', () => requestApi('city', { method: 'POST', body: { city } }))
        },
        useAutoLocation() {
          return runMutation('auto', () => requestApi('city', { method: 'POST', body: { auto: true } }))
        },
        refresh() {
          return runMutation('refresh', () => requestApi('refresh', { method: 'POST', body: {} }))
        },
        setTreeError(message) {
          if (snapshot.treeError === message) return
          set({ treeError: message })
        },
        poke() { set({}) },
        dispose() {
          disposed = true
          listeners.clear()
        },
      }
    }

    function formatClock(timestamp, timeZone) {
      try {
        const options = { hour: '2-digit', minute: '2-digit' }
        if (timeZone) options.timeZone = timeZone
        return new Intl.DateTimeFormat(undefined, options).format(new Date(timestamp))
      } catch (error) {
        const date = new Date(timestamp)
        return String(date.getHours()).padStart(2, '0') + ':' + String(date.getMinutes()).padStart(2, '0')
      }
    }

    function locationLabel(location, t) {
      if (!location || !location.name) return t('noLocation')
      const region = location.region && location.region !== location.name ? location.region : ''
      return region ? location.name + ' · ' + region : location.name
    }

    function busyLabel(busy, t) {
      if (busy === 'city') return t('savingCity')
      if (busy === 'auto') return t('locating')
      if (busy === 'refresh') return t('refreshing')
      if (busy === 'preferences') return t('saving')
      return ''
    }

    const TREES = ['maple', 'bamboo']
    const FONTS = ['default', 'serif', 'kai', 'custom']
    const FONT_STACKS = {
      serif: "'Source Han Serif SC', 'Source Han Serif CN', 'Noto Serif CJK SC', 'Songti SC', 'STSong', 'SimSun', 'NSimSun', Georgia, serif",
      kai: "'LXGW WenKai', 'LXGW WenKai Screen', 'Kaiti SC', 'STKaiti', 'KaiTi', 'FangSong', serif",
    }

    function sanitizeCustomFontName(raw) {
      if (typeof raw !== 'string') return ''
      return raw.replace(/[;{}<>\\"'`\u0000-\u001f\u007f]/g, '').trim().slice(0, 80)
    }

    function resolveFontStack(font, customFont) {
      if (font === 'serif') return FONT_STACKS.serif
      if (font === 'kai') return FONT_STACKS.kai
      if (font === 'custom') {
        const safe = sanitizeCustomFontName(customFont)
        return safe ? `"${safe}", ${FONT_STACKS.serif}` : null
      }
      return null
    }

    function fontName(font, t) {
      return t('font.' + (FONTS.includes(font) ? font : 'serif'))
    }

    function sceneName(scene, t) {
      return t('scene.' + (SCENES.includes(scene) ? scene : 'clear'))
    }

    function treeName(tree, t) {
      return t('tree.' + (TREES.includes(tree) ? tree : 'maple'))
    }

    function storeSignature(city, index) {
      return [city && city.name, city && city.region, city && city.country, city && city.latitude, city && city.longitude, index].join('|')
    }

    function cityLine(city) {
      const parts = []
      if (city.name) parts.push(city.name)
      if (city.region && city.region !== city.name) parts.push(city.region)
      else if (city.country && city.country !== city.name) parts.push(city.country)
      return parts.join(' · ')
    }

    function useSnapshot(rt) {
      const [snapshot, setSnapshot] = useState(() => rt.store.getSnapshot())
      useEffect(() => rt.store.subscribe(() => setSnapshot(rt.store.getSnapshot())), [])
      return snapshot
    }

    function Toggle({ checked, onChange, labelId, disabled }) {
      return h('button', {
        type: 'button',
        role: 'switch',
        'aria-checked': checked,
        'aria-labelledby': labelId,
        className: 'wc-toggle' + (checked ? ' is-on' : ''),
        disabled: Boolean(disabled),
        onClick: () => { if (!disabled) onChange(!checked) },
      }, h('span', { className: 'wc-toggle-thumb' }))
    }

    function TreeButtons({ t, value, disabled, onChange }) {
      return h('div', { className: 'wc-scenes', role: 'group', 'aria-label': t('tree') },
        TREES.map((tree) => h('button', {
          key: tree,
          type: 'button',
          className: 'wc-scene' + (value === tree ? ' is-active' : ''),
          'aria-pressed': value === tree,
          disabled: Boolean(disabled),
          onClick: () => { if (!disabled) onChange(tree) },
        }, treeName(tree, t))))
    }

    function FontButtons({ t, value, disabled, onChange }) {
      return h('div', { className: 'wc-scenes', role: 'group', 'aria-label': t('font') },
        FONTS.map((font) => h('button', {
          key: font,
          type: 'button',
          className: 'wc-scene' + (value === font ? ' is-active' : ''),
          'aria-pressed': value === font,
          disabled: Boolean(disabled),
          onClick: () => { if (!disabled) onChange(font) },
        }, fontName(font, t))))
    }

    function SceneButtons({ t, value, disabled, onChange }) {
      return h('div', { className: 'wc-scenes', role: 'group', 'aria-label': t('scene') },
        SCENES.map((scene) => h('button', {
          key: scene,
          type: 'button',
          className: 'wc-scene' + (value === scene ? ' is-active' : ''),
          'aria-pressed': value === scene,
          disabled: Boolean(disabled),
          onClick: () => { if (!disabled) onChange(scene) },
        }, sceneName(scene, t))))
    }

    function AppearanceButtons({ t, value, disabled, onChange }) {
      const choices = [
        ['light', t('appearanceLight')],
        ['dark', t('appearanceDark')],
      ]
      return h('div', { className: 'wc-scenes', role: 'group', 'aria-label': t('appearance') },
        choices.map(([id, label]) => h('button', {
          key: id,
          type: 'button',
          className: 'wc-scene' + (value === id ? ' is-active' : ''),
          'aria-pressed': value === id,
          disabled: Boolean(disabled),
          onClick: () => { if (!disabled && value !== id) onChange(id) },
        }, label)))
    }

    function SettingsSection({ rt }) {
      const snapshot = useSnapshot(rt)
      const t = rt.t
      const state = snapshot.state
      const busy = Boolean(snapshot.busy)
      const controlsDisabled = !state || busy
      const preferences = state ? state.preferences : { follow: true, scene: 'clear', showTree: true, tree: 'maple', font: 'serif', customFont: '' }
      const selectedTree = TREES.includes(preferences.tree) ? preferences.tree : 'maple'
      const selectedFont = FONTS.includes(preferences.font) ? preferences.font : 'serif'
      const selectedScene = state ? (preferences.follow ? state.resolvedScene : preferences.scene) : 'clear'
      const [customFontDraft, setCustomFontDraft] = useState(preferences.customFont || '')
      useEffect(() => {
        setCustomFontDraft(preferences.customFont || '')
      }, [preferences.customFont])
      const [query, setQuery] = useState('')
      const [results, setResults] = useState(null)
      const [searching, setSearching] = useState(false)
      const [searchError, setSearchError] = useState(null)
      const searchSeq = useRef(0)

      async function onSubmit(event) {
        event.preventDefault()
        const q = query.trim()
        if (!q || searching || busy) return
        const seq = ++searchSeq.current
        setSearching(true)
        setSearchError(null)
        try {
          const cities = await searchCities(q)
          if (searchSeq.current !== seq) return
          setResults(cities)
        } catch (error) {
          if (searchSeq.current !== seq) return
          setResults(null)
          setSearchError(errorMessage(error))
        } finally {
          if (searchSeq.current === seq) setSearching(false)
        }
      }

      function pickCity(city) {
        const seq = ++searchSeq.current
        setSearching(false)
        setSearchError(null)
        void rt.store.chooseCity(city).then((next) => {
          if (searchSeq.current !== seq) return
          if (next) {
            setResults(null)
            setQuery('')
          }
        })
      }

      function locate() {
        searchSeq.current += 1
        setSearching(false)
        setSearchError(null)
        setResults(null)
        setQuery('')
        void rt.store.useAutoLocation()
      }

      let headline
      if (!state) headline = snapshot.loading ? t('loading') : t('loadFailed')
      else if (!state.location) headline = t('noLocationShort')
      else {
        const parts = [locationLabel(state.location, t)]
        if (state.weather) {
          const temperature = typeof state.weather.temperature === 'number'
            ? ' ' + Math.round(state.weather.temperature) + '°C'
            : ''
          parts.push((state.weather.label || t('noWeatherData')) + temperature)
        } else {
          parts.push(t('noWeatherData'))
        }
        headline = parts.join(' · ')
      }

      const notes = []
      if (state && state.notice) notes.push(t(NOTICE_KEYS.get(state.notice) || state.notice))
      else if (state && state.dataStatus === 'stale') notes.push(t('stale'))
      if (state && state.weather && Number.isFinite(state.weather.fetchedAt)) {
        notes.push(t('updatedAt', { time: formatClock(state.weather.fetchedAt) }))
      } else if (state) notes.push(t('notUpdated'))

      const busyText = busyLabel(snapshot.busy, t)

      return h('section', { className: 'wc-settings', 'aria-labelledby': 'wc-settings-title' }, [
        h('div', { className: 'wc-head' }, [
          h('h2', { id: 'wc-settings-title', className: 'wc-title' }, t('nav')),
          h('span', { className: 'wc-scene-badge' }, sceneName(selectedScene, t)),
        ]),
        snapshot.error ? h('div', { className: 'wc-alert', role: 'alert' }, [
          h('span', { className: 'wc-alert-text' }, snapshot.error),
          !state ? h('button', {
            type: 'button',
            className: 'wc-btn wc-btn-small',
            disabled: snapshot.loading || busy,
            onClick: () => { void rt.store.retry() },
          }, t('retry')) : null,
        ]) : null,
        snapshot.treeError ? h('p', { className: 'wc-note wc-error-note' }, t('treeUnavailable')) : null,
        h('div', { className: 'wc-card wc-status-card' }, [
          h('div', { className: 'wc-status-text' }, [
            h('div', { className: 'wc-headline', 'aria-live': 'polite' }, headline),
            notes.length ? h('p', { className: 'wc-note' }, notes.join(' · ')) : null,
            busyText ? h('p', { className: 'wc-note wc-busy-text' }, busyText) : null,
          ]),
          h('button', {
            type: 'button',
            className: 'wc-btn wc-btn-small',
            disabled: !state || busy,
            onClick: () => { void rt.store.refresh() },
          }, snapshot.busy === 'refresh' ? t('refreshing') : t('refresh')),
        ]),
        h('div', { className: 'wc-card' }, [
          h('span', { className: 'wc-label' }, t('tree')),
          h(TreeButtons, {
            t,
            value: selectedTree,
            disabled: controlsDisabled,
            onChange: (tree) => { void rt.store.setPreferences({ tree }) },
          }),
          h('div', { className: 'wc-divider' }),
          h('div', { className: 'wc-row' }, [
            h('div', { className: 'wc-row-text' }, [
              h('span', { id: 'wc-follow-label', className: 'wc-label' }, t('follow')),
              h('p', { className: 'wc-note' }, t('followNote')),
            ]),
            h(Toggle, {
              checked: preferences.follow,
              labelId: 'wc-follow-label',
              disabled: controlsDisabled,
              onChange: (next) => { void rt.store.setPreferences({ follow: next }) },
            }),
          ]),
          h('div', { className: 'wc-divider' }),
          h('div', { className: 'wc-between' }, [
            h('span', { className: 'wc-label' }, t('scene')),
            state && preferences.follow ? h('span', { className: 'wc-note' }, t('sceneAuto')) : null,
          ]),
          h(SceneButtons, {
            t,
            value: selectedScene,
            disabled: controlsDisabled || preferences.follow,
            onChange: (scene) => { void rt.store.setPreferences({ scene }) },
          }),
        ]),
        h('div', { className: 'wc-card' }, [
          h('div', { className: 'wc-row' }, [
            h('div', { className: 'wc-row-text' }, [
              h('span', { id: 'wc-show-tree-label', className: 'wc-label' }, t('showTree')),
              h('p', { className: 'wc-note' }, t('showTreeNote')),
            ]),
            h(Toggle, {
              checked: preferences.showTree !== false,
              labelId: 'wc-show-tree-label',
              disabled: controlsDisabled,
              onChange: (next) => { void rt.store.setPreferences({ showTree: next }) },
            }),
          ]),
          h('div', { className: 'wc-divider' }),
          h('span', { className: 'wc-label' }, t('font')),
          h(FontButtons, {
            t,
            value: selectedFont,
            disabled: controlsDisabled,
            onChange: (font) => { void rt.store.setPreferences({ font }) },
          }),
          selectedFont === 'custom' ? h('form', {
            className: 'wc-search',
            onSubmit: (event) => {
              event.preventDefault()
              if (controlsDisabled) return
              const next = sanitizeCustomFontName(customFontDraft)
              setCustomFontDraft(next)
              void rt.store.setPreferences({ font: 'custom', customFont: next })
            },
          }, [
            h('input', {
              type: 'text',
              className: 'wc-input',
              value: customFontDraft,
              placeholder: t('customFontPlaceholder'),
              'aria-label': t('customFontPlaceholder'),
              autoComplete: 'off',
              spellCheck: false,
              maxLength: 80,
              disabled: controlsDisabled,
              onChange: (event) => setCustomFontDraft(event.target.value),
            }),
            h('button', {
              type: 'submit',
              className: 'wc-btn wc-btn-primary',
              disabled: controlsDisabled,
            }, t('apply')),
          ]) : null,
        ]),
        h('div', { className: 'wc-card' }, [
          h('h3', { className: 'wc-label wc-card-title' }, t('city')),
          h('p', { className: 'wc-location-line' }, state && state.location ? locationLabel(state.location, t) : t('noLocation')),
          h('form', { className: 'wc-search', role: 'search', onSubmit }, [
            h('input', {
              type: 'search',
              className: 'wc-input',
              value: query,
              placeholder: t('searchPlaceholder'),
              'aria-label': t('searchPlaceholder'),
              autoComplete: 'off',
              spellCheck: false,
              enterKeyHint: 'search',
              disabled: !state || busy,
              onChange: (event) => { setQuery(event.target.value); setSearchError(null) },
            }),
            h('button', {
              type: 'submit',
              className: 'wc-btn wc-btn-primary',
              disabled: !state || busy || searching || !query.trim(),
            }, searching ? t('searching') : t('search')),
            h('button', {
              type: 'button',
              className: 'wc-btn',
              disabled: !state || busy || searching,
              onClick: locate,
            }, snapshot.busy === 'auto' ? t('locating') : t('autoLocate')),
          ]),
          searchError ? h('p', { className: 'wc-inline-error', role: 'alert' }, searchError) : null,
          results !== null ? (results.length === 0
            ? h('p', { className: 'wc-note wc-results-note' }, t('noResults'))
            : h('div', { className: 'wc-results', role: 'group', 'aria-label': t('chooseCity') },
              results.map((city, index) => h('button', {
                key: storeSignature(city, index),
                type: 'button',
                className: 'wc-result',
                disabled: busy || searching,
                onClick: () => pickCity(city),
              }, cityLine(city))))) : null,
          h('p', { className: 'wc-note wc-card-footnote' }, t('autoLocateNote')),
        ]),
      ])
    }

    function createEnvironment(host) {
      const realDocument = document
      const elements = new Map()

      function remember(name, element) {
        elements.set(name, element)
        return element
      }

      function canvasFor(name, className) {
        const node = realDocument.createElement('canvas')
        node.className = className
        node.setAttribute('aria-hidden', 'true')
        return remember(name, node)
      }

      const rainWash = canvasFor('rain-wash', 'wc-canvas wc-rain-wash')
      const stage = realDocument.createElement('div')
      stage.className = 'wc-stage'
      remember('stage', stage)
      const air = canvasFor('air', 'wc-canvas wc-stage-canvas')
      const lightAir = canvasFor('canopy-light-air', 'wc-canvas wc-stage-canvas')
      const tree = canvasFor('tree', 'wc-canvas wc-stage-canvas')
      stage.appendChild(air)
      stage.appendChild(lightAir)
      stage.appendChild(tree)
      const foregroundLayer = canvasFor('foreground-layer', 'wc-canvas wc-foreground-layer')
      const lightLeaves = canvasFor('canopy-light-leaves', 'wc-canvas wc-canopy-light-leaves')
      const weatherLayer = canvasFor('weather-layer', 'wc-canvas wc-weather-layer')
      host.appendChild(rainWash)
      host.appendChild(stage)
      host.appendChild(foregroundLayer)
      host.appendChild(lightLeaves)
      host.appendChild(weatherLayer)

      // The preview's controls are not shown in the plugin, but the canvas
      // program still reads and writes their values while it paints. Real
      // detached elements give it the same behaviour without adding any UI.
      function control(name, tag, read, write) {
        const node = realDocument.createElement(tag)
        if (read) read(node)
        remember(name, node)
        if (write) write(node)
        return node
      }
      control('light', 'input', (node) => { node.type = 'checkbox'; node.checked = true })
      control('foreground', 'input', (node) => { node.type = 'checkbox'; node.checked = true })
      control('repeat', 'input', (node) => { node.type = 'checkbox'; node.checked = false })
      control('detail', 'input', (node) => { node.type = 'checkbox'; node.checked = true })
      control('guide', 'input', (node) => { node.type = 'checkbox'; node.checked = false })
      control('pause', 'button')
      control('replay', 'button')
      control('theme', 'button')
      control('seek', 'input', (node) => { node.type = 'range' })
      control('seek-value', 'output')
      control('status', 'span')
      control('light-option', 'div')
      control('size', 'input', (node) => { node.type = 'range'; node.value = '2' })
      control('size-value', 'output')

      const fakeDocument = {
        documentElement: realDocument.documentElement,
        get hidden() { return realDocument.hidden },
        getElementById(id) { return elements.get(id) || null },
        querySelector() { return null },
        querySelectorAll() { return [] },
        createElement(tag) { return realDocument.createElement(tag) },
      }

      return {
        window,
        document: fakeDocument,
        matchMedia: window.matchMedia.bind(window),
        Image: window.Image,
        requestAnimationFrame: (callback) => window.requestAnimationFrame(callback),
        cancelAnimationFrame: (id) => window.cancelAnimationFrame(id),
        assetBase: ASSET_BASE,
        cleanup() {
          try { host.replaceChildren() } catch (error) { /* the view may already be gone */ }
          try { delete realDocument.documentElement.dataset.weather } catch (error) { /* noop */ }
          try { realDocument.documentElement.style.removeProperty('--stage-h') } catch (error) { /* noop */ }
          elements.clear()
        },
      }
    }

    function ContextMenu({ rt, snapshot, t, menu, close, adjusting, onAdjust, onReset, onFinish }) {
      const ref = useRef(null)
      const helpRef = useRef(null)
      const [position, setPosition] = useState({ left: menu.x, top: menu.y })
      const [helpTooltip, setHelpTooltip] = useState(null)
      const state = snapshot.state
      const busy = Boolean(snapshot.busy)
      const controlsDisabled = !state || busy
      const preferences = state ? state.preferences : { follow: true, scene: 'clear', showTree: true, tree: 'maple', font: 'serif', customFont: '' }
      const selectedTree = TREES.includes(preferences.tree) ? preferences.tree : 'maple'
      const selectedScene = state ? (preferences.follow ? state.resolvedScene : preferences.scene) : 'clear'
      const nightLocked = selectedScene === 'night'
      const colorScheme = nightLocked ? 'dark' : (rt.colorScheme || 'light')

      useLayoutEffect(() => {
        const node = ref.current
        if (!node) return
        const width = node.offsetWidth || 248
        const height = node.offsetHeight || 320
        setPosition({
          left: Math.max(8, Math.min(menu.x, window.innerWidth - width - 8)),
          top: Math.max(8, Math.min(menu.y, window.innerHeight - height - 8)),
        })
        node.focus({ preventScroll: true })
      }, [menu])

      useEffect(() => {
        function onPointerDown(event) {
          if (ref.current && !ref.current.contains(event.target)) close()
        }
        function onKeyDown(event) {
          if (event.key === 'Escape') { event.preventDefault(); close() }
        }
        function onBlur() { close() }
        function onResize() { close() }
        function onScroll(event) {
          if (ref.current && event.target instanceof Node && ref.current.contains(event.target)) {
            setHelpTooltip(null)
            return
          }
          close()
        }
        window.addEventListener('pointerdown', onPointerDown, true)
        window.addEventListener('keydown', onKeyDown, true)
        window.addEventListener('blur', onBlur)
        window.addEventListener('resize', onResize)
        window.addEventListener('scroll', onScroll, true)
        return () => {
          window.removeEventListener('pointerdown', onPointerDown, true)
          window.removeEventListener('keydown', onKeyDown, true)
          window.removeEventListener('blur', onBlur)
          window.removeEventListener('resize', onResize)
          window.removeEventListener('scroll', onScroll, true)
        }
      }, [close])

      function changeScene(scene) {
        void rt.store.setPreferences({ scene })
      }

      function showFollowTooltip() {
        const node = helpRef.current
        if (!node) return
        const rect = node.getBoundingClientRect()
        const above = rect.bottom + 92 > window.innerHeight
        setHelpTooltip({
          left: Math.min(Math.max(8, rect.left - 8), Math.max(8, window.innerWidth - 296)),
          top: above ? rect.top - 8 : rect.bottom + 8,
          above,
        })
      }

      function hideFollowTooltip() {
        setHelpTooltip(null)
      }

      const location = state && state.location
      const weather = state && state.weather
      let weatherSummary = null
      if (state) {
        let condition = t('noWeatherData')
        if (weather) {
          const parts = []
          if (weather.label) parts.push(weather.label)
          if (Number.isFinite(weather.temperature)) parts.push(Math.round(weather.temperature) + '°C')
          if (parts.length) condition = parts.join(' ')
        }
        const hasSun = Boolean(location && state.sun
          && Number.isFinite(state.sun.sunrise) && Number.isFinite(state.sun.sunset))
        weatherSummary = h('div', { className: 'wc-menu-weather' }, [
          h('div', { className: 'wc-menu-weather-main' }, [
            h('span', { className: 'wc-menu-weather-place' }, location ? locationLabel(location, t) : t('noLocationShort')),
            h('span', { className: 'wc-menu-weather-value' }, condition),
          ]),
          hasSun
            ? h('div', { className: 'wc-menu-weather-sun' }, [
                h('span', null, t('sunriseAt', { time: formatClock(state.sun.sunrise, location.timezone) })),
                h('span', null, t('sunsetAt', { time: formatClock(state.sun.sunset, location.timezone) })),
              ])
            : location ? h('div', { className: 'wc-menu-weather-sun' }, t('sunTimesUnavailable')) : null,
        ])
      }

      return h(React.Fragment, null,
        h('div', {
          ref,
          className: 'wc-menu',
          role: 'dialog',
          'aria-label': t('nav'),
          tabIndex: -1,
          style: { left: position.left + 'px', top: position.top + 'px' },
        }, [
        h('div', { className: 'wc-menu-head' }, [
          h('span', { className: 'wc-menu-title' }, t('nav')),
          h('button', { type: 'button', className: 'wc-menu-x', 'aria-label': t('close'), onClick: close }, '×'),
        ]),
        h('span', { className: 'wc-label' }, t('tree')),
        h(TreeButtons, {
          t,
          value: selectedTree,
          disabled: controlsDisabled,
          onChange: (tree) => { void rt.store.setPreferences({ tree }) },
        }),
        h('div', { className: 'wc-divider' }),
        h('div', { className: 'wc-menu-row' }, [
          h('div', { className: 'wc-row-text' }, [
            h('span', { className: 'wc-menu-follow-line' }, [
              h('span', { id: 'wc-menu-follow-label', className: 'wc-label' }, t('follow')),
              h('button', {
                ref: helpRef,
                type: 'button',
                className: 'wc-help',
                'aria-label': t('followHelp'),
                'aria-describedby': helpTooltip ? 'wc-follow-tooltip' : undefined,
                onPointerEnter: showFollowTooltip,
                onPointerLeave: hideFollowTooltip,
                onFocus: showFollowTooltip,
                onBlur: hideFollowTooltip,
              }, '?'),
            ]),
          ]),
          h(Toggle, {
            checked: preferences.follow,
            labelId: 'wc-menu-follow-label',
            disabled: controlsDisabled,
            onChange: (next) => { void rt.store.setPreferences({ follow: next }) },
          }),
        ]),
        weatherSummary,
        h('div', { className: 'wc-divider' }),
        h('div', { className: 'wc-between' }, [
          h('span', { className: 'wc-label' }, t('scene')),
          state && preferences.follow ? h('span', { className: 'wc-note' }, t('sceneAuto')) : null,
        ]),
        h(SceneButtons, {
          t,
          value: selectedScene,
          disabled: controlsDisabled || preferences.follow,
          onChange: changeScene,
        }),
        h('div', { className: 'wc-divider' }),
        h('div', { className: 'wc-menu-row' }, [
          h('div', { className: 'wc-row-text' }, [
            h('span', { id: 'wc-menu-show-tree-label', className: 'wc-label' }, t('showTree')),
            h('p', { className: 'wc-note' }, t('showTreeNote')),
          ]),
          h(Toggle, {
            checked: preferences.showTree !== false,
            labelId: 'wc-menu-show-tree-label',
            disabled: controlsDisabled,
            onChange: (next) => { void rt.store.setPreferences({ showTree: next }) },
          }),
        ]),
        h('div', { className: 'wc-divider' }),
        h('div', { className: 'wc-between' }, [
          h('span', { className: 'wc-label' }, t('appearance')),
          nightLocked ? h('span', { className: 'wc-note' }, t('appearanceNight')) : null,
        ]),
        h(AppearanceButtons, {
          t,
          value: colorScheme,
          disabled: nightLocked,
          onChange: (scheme) => { rt.setColorScheme(scheme) },
        }),
        h('div', { className: 'wc-divider' }),
        h('div', { className: 'wc-actions' }, [
          h('button', {
            type: 'button',
            className: 'wc-action',
            disabled: !rt.engine || !rt.ready,
            onClick: () => {
              if (adjusting) onFinish()
              else onAdjust()
              close()
            },
          }, adjusting ? t('finishAdjust') : t('adjustTree')),
          h('button', {
            type: 'button',
            className: 'wc-action',
            disabled: !rt.engine || !rt.ready,
            onClick: () => { onReset(); close() },
          }, t('resetTreeLayout')),
        ]),
        snapshot.error ? h('p', { className: 'wc-menu-error', role: 'alert' }, snapshot.error) : null,
      ]),
      helpTooltip ? h('div', {
        id: 'wc-follow-tooltip',
        className: 'wc-menu-tooltip' + (helpTooltip.above ? ' is-above' : ''),
        role: 'tooltip',
        style: { left: helpTooltip.left + 'px', top: helpTooltip.top + 'px' },
      }, t('followNote')) : null)
    }

    function TreeAdjuster({ rt, frame, onFrame, onFinish, t }) {
      const drag = useRef(null)
      const frameRef = useRef(frame)
      frameRef.current = frame

      useEffect(() => {
        function onPointerDown(event) {
          const target = event.target
          if (target && target.closest && (target.closest('.wc-adjust-box') || target.closest('.wc-menu'))) return
          onFinish()
        }
        function onKeyDown(event) {
          if (event.key === 'Escape') onFinish()
        }
        window.addEventListener('pointerdown', onPointerDown, true)
        window.addEventListener('keydown', onKeyDown, true)
        return () => {
          window.removeEventListener('pointerdown', onPointerDown, true)
          window.removeEventListener('keydown', onKeyDown, true)
        }
      }, [onFinish])

      if (!frame) return null

      function applyLayout(next) {
        const engine = rt.engine
        if (!engine || !engine.setTreeLayout) return
        engine.setTreeLayout(next)
        const actual = engine.treeFrame ? engine.treeFrame() : null
        if (actual) onFrame(actual)
      }

      function startDrag(event, mode) {
        if (event.button !== 0) return
        const f = frameRef.current
        if (!f) return
        event.preventDefault()
        event.stopPropagation()
        const areaLeft = Number.isFinite(f.areaLeft) ? f.areaLeft : 0
        const areaWidth = Number.isFinite(f.areaWidth) ? f.areaWidth : f.viewportWidth
        const maxX = Math.max(1, areaWidth - f.width)
        const maxY = Math.max(1, f.viewportHeight - f.height)
        const west = mode === 'nw' || mode === 'sw'
        const north = mode === 'nw' || mode === 'ne'
        drag.current = {
          mode,
          pointerId: event.pointerId,
          startX: event.clientX,
          startY: event.clientY,
          frame: f,
          nx: clampNumber((f.x - areaLeft) / maxX, 0, 1),
          ny: clampNumber(f.y / maxY, 0, 1),
          scale: f.scale,
          fixedX: mode === 'move' ? 0 : west ? f.x + f.width : f.x,
          fixedY: mode === 'move' ? 0 : north ? f.y + f.height : f.y,
          startCornerX: mode === 'move' ? 0 : west ? f.x : f.x + f.width,
          startCornerY: mode === 'move' ? 0 : north ? f.y : f.y + f.height,
          west,
          north,
        }
        try { event.currentTarget.setPointerCapture(event.pointerId) } catch (error) { /* optional */ }
      }

      function onPointerMove(event) {
        const d = drag.current
        if (!d || event.pointerId !== d.pointerId) return
        event.preventDefault()
        const f = d.frame
        if (d.mode === 'move') {
          const areaWidth = Number.isFinite(f.areaWidth) ? f.areaWidth : f.viewportWidth
          const maxX = Math.max(1, areaWidth - f.width)
          const maxY = Math.max(1, f.viewportHeight - f.height)
          applyLayout({
            scale: d.scale,
            nx: clampNumber(d.nx + (event.clientX - d.startX) / maxX, 0, 1),
            ny: clampNumber(d.ny + (event.clientY - d.startY) / maxY, 0, 1),
          })
          return
        }
        const vx = d.startCornerX - d.fixedX
        const vy = d.startCornerY - d.fixedY
        const length2 = Math.max(1, vx * vx + vy * vy)
        const rawRatio = ((event.clientX - d.fixedX) * vx + (event.clientY - d.fixedY) * vy) / length2
        const ratio = clampNumber(rawRatio, 0.45 / d.scale, 2.4 / d.scale)
        const newW = f.width * ratio
        const newH = f.height * ratio
        const left = d.west ? d.fixedX - newW : d.fixedX
        const top = d.north ? d.fixedY - newH : d.fixedY
        const areaLeft = Number.isFinite(f.areaLeft) ? f.areaLeft : 0
        const areaWidth = Number.isFinite(f.areaWidth) ? f.areaWidth : f.viewportWidth
        const maxX = Math.max(1, areaWidth - newW)
        const maxY = Math.max(1, f.viewportHeight - newH)
        applyLayout({
          scale: d.scale * ratio,
          nx: clampNumber((left - areaLeft) / maxX, 0, 1),
          ny: clampNumber(top / maxY, 0, 1),
        })
      }

      function endDrag(event) {
        const d = drag.current
        if (!d || event.pointerId !== d.pointerId) return
        drag.current = null
        const engine = rt.engine
        const actual = engine && engine.treeFrame ? engine.treeFrame() : null
        if (!actual) return
        onFrame(actual)
        writeTreeLayout(layoutFromFrame(actual))
      }

      const corners = ['nw', 'ne', 'sw', 'se']
      return h('div', {
        className: 'wc-adjust-box',
        role: 'group',
        'aria-label': t('adjustTree'),
        tabIndex: -1,
        style: { left: frame.x + 'px', top: frame.y + 'px', width: frame.width + 'px', height: frame.height + 'px' },
        onPointerDown: (event) => startDrag(event, 'move'),
        onPointerMove,
        onPointerUp: endDrag,
        onPointerCancel: endDrag,
      }, [
        h('span', {
          className: 'wc-adjust-label' + (frame.y < 32 ? ' is-below' : ''),
        }, t('adjustHint')),
        ...corners.map((corner) => h('span', {
          key: corner,
          className: 'wc-adjust-handle wc-adjust-' + corner,
          onPointerDown: (event) => startDrag(event, corner),
        })),
      ])
    }

    function CanopyView({ rt, snapshot }) {
      const hostRef = useRef(null)
      const [menu, setMenu] = useState(null)
      const [adjusting, setAdjusting] = useState(false)
      const [frame, setFrame] = useState(null)
      const adjustingRef = useRef(false)
      const t = rt.t
      const closeMenu = React.useCallback(() => setMenu(null), [])
      const finishAdjust = React.useCallback(() => {
        adjustingRef.current = false
        setAdjusting(false)
        setFrame(null)
      }, [])
      adjustingRef.current = adjusting

      useEffect(() => {
        const host = hostRef.current
        if (!host) return undefined
        rt.visible = true
        rt.scheduleRefresh()
        const env = createEnvironment(host)
        const snapNow = rt.store.getSnapshot()
        const initialTree = snapNow.state && snapNow.state.preferences && TREES.includes(snapNow.state.preferences.tree)
          ? snapNow.state.preferences.tree
          : 'maple'
        env.initialTree = initialTree
        const engine = createCanopyEngine(env)
        let cancelled = false
        rt.engine = engine
        rt.ready = false
        rt.scene = null
        rt.tree = initialTree

        let observer = null
        let observedColumn = null
        const syncTreeAnchor = () => {
          const column = findMainColumn(host)
          if (observer && column && column !== observedColumn) {
            if (observedColumn) observer.unobserve(observedColumn)
            observer.observe(column)
            observedColumn = column
          }
          const rect = column && column.getBoundingClientRect()
          if (rt.engine && rt.engine.setTreeArea) {
            rt.engine.setTreeArea(rect && rect.width > 0 ? { left: rect.left, right: rect.right } : null)
          }
        }
        engine.ready.then(() => {
          if (cancelled) return
          syncTreeAnchor()
          rt.ready = true
          rt.tree = initialTree
          if (rt.agentLevel > 0 && typeof engine.setAgentWind === 'function') engine.setAgentWind(rt.agentLevel)
          const savedLayout = readTreeLayout()
          if (savedLayout && engine.setTreeLayout) engine.setTreeLayout(savedLayout)
          rt.refreshTheme()
          rt.applyScene()
          engine.resize()
        }).catch((error) => {
          if (cancelled) return
          console.error('[dsh-tree] canopy failed', error)
          rt.store.setTreeError(errorMessage(error))
          rt.ready = false
        })

        const onResize = () => {
          syncTreeAnchor()
          if (rt.engine) rt.engine.resize()
        }
        const onPointerMove = (event) => {
          if (event.pointerType === 'touch') return
          if (adjustingRef.current) {
            if (rt.engine) rt.engine.pointerLeave()
            return
          }
          if (event.buttons !== 0) {
            if (rt.engine) rt.engine.pointerLeave()
            return
          }
          if (rt.engine) rt.engine.pointerMove(event.clientX, event.clientY, event.timeStamp)
        }
        const onLeave = () => { if (rt.engine) rt.engine.pointerLeave() }
        const onPointerOut = (event) => { if (!event.relatedTarget) onLeave() }
        const onContextMenu = (event) => {
          if (event.button !== 2) return
          const target = event.target
          if (target && target.closest && target.closest('button, a, input, textarea, select, label, [role="button"], [role="link"], [role="menuitem"], [contenteditable="true"], .wc-menu')) return
          if (!rt.engine || !rt.ready) return
          const inAdjustBox = target && target.closest && target.closest('.wc-adjust-box')
          if (!inAdjustBox && !rt.engine.hitTest(event.clientX, event.clientY)) return
          event.preventDefault()
          event.stopPropagation()
          event.stopImmediatePropagation()
          setMenu({ x: event.clientX, y: event.clientY })
        }

        window.addEventListener('resize', onResize)
        window.addEventListener('pointermove', onPointerMove, { passive: true })
        window.addEventListener('blur', onLeave)
        window.addEventListener('contextmenu', onContextMenu, true)
        document.addEventListener('pointerout', onPointerOut, true)
        if (typeof ResizeObserver !== 'undefined') {
          observer = new ResizeObserver(onResize)
          observer.observe(document.documentElement)
        }
        syncTreeAnchor()

        return () => {
          cancelled = true
          window.removeEventListener('resize', onResize)
          window.removeEventListener('pointermove', onPointerMove)
          window.removeEventListener('blur', onLeave)
          window.removeEventListener('contextmenu', onContextMenu, true)
          document.removeEventListener('pointerout', onPointerOut, true)
          if (observer) observer.disconnect()
          if (rt.engine === engine) {
            rt.engine = null
            rt.ready = false
            rt.scene = null
            rt.tree = null
          }
          engine.destroy()
          rt.visible = false
          rt.scheduleRefresh()
        }
      }, [])

      useEffect(() => {
        if (!adjusting) return undefined
        const sync = () => {
          const engine = rt.engine
          const next = engine && engine.treeFrame ? engine.treeFrame() : null
          if (next) setFrame(next)
        }
        sync()
        window.addEventListener('resize', sync)
        let observer = null
        if (typeof ResizeObserver !== 'undefined') {
          const column = hostRef.current ? findMainColumn(hostRef.current) : null
          observer = new ResizeObserver(sync)
          observer.observe(document.documentElement)
          if (column) observer.observe(column)
        }
        return () => {
          window.removeEventListener('resize', sync)
          if (observer) observer.disconnect()
        }
      }, [adjusting, rt])

      function startAdjust() {
        const engine = rt.engine
        const next = engine && engine.treeFrame ? engine.treeFrame() : null
        if (!next) return
        adjustingRef.current = true
        setFrame(next)
        setAdjusting(true)
      }

      function resetTreeLayout() {
        clearTreeLayout()
        const engine = rt.engine
        if (engine && engine.setTreeLayout) engine.setTreeLayout(null)
        if (adjusting) {
          const next = engine && engine.treeFrame ? engine.treeFrame() : null
          if (next) setFrame(next)
        }
      }

      const engine = rt.engine
      if (!snapshot || !snapshot.state) {
        // The engine can still be getting its first state; menus are not
        // offered until there is a real preference object to edit.
      }

      return h('div', { ref: hostRef, className: 'wc-layer' },
        adjusting && frame ? h(TreeAdjuster, { rt, frame, onFrame: setFrame, onFinish: finishAdjust, t }) : null,
        menu ? h(ContextMenu, {
          rt, snapshot, t, menu, close: closeMenu, adjusting,
          onAdjust: startAdjust,
          onReset: resetTreeLayout,
          onFinish: finishAdjust,
        }) : null)
    }

    function CanopyLayer({ usePanelInfo, rt }) {
      const snapshot = useSnapshot(rt)
      const panelId = usePanelInfo((info) => info.activePanelId)
      const showTree = snapshot.state ? snapshot.state.preferences.showTree !== false : true
      if (panelId != null || !showTree) return null
      return h(CanopyView, { rt, snapshot })
    }

    // Only two agent signals move the tree: a run beginning, and reasoning
    // output. Both use the existing wind field, so bending and leaf fall follow it.
    const AGENT_WIND = {
      openingGust: .46,
      thoughtGain: .00032,
      thoughtMax: .28,
      thoughtIdleMs: 900,
    }

    function reasoningChars(text) {
      return typeof text === 'string' ? Array.from(text).length : 0
    }

    function createAgentWind(ctx, rt) {
      const cfg = AGENT_WIND
      let disposed = false
      let sessionId
      let offEvents = null
      let offSession = null
      let offCurrent = null
      let revision = -1
      let thoughtChars = 0
      let thoughtTimer = 0
      let wasRunning = false

      function emitLevel(value) {
        const next = Math.max(0, Math.min(cfg.thoughtMax, value))
        if (Math.abs(next - rt.agentLevel) < .00015) return
        rt.agentLevel = next
        if (rt.engine && rt.ready && typeof rt.engine.setAgentWind === 'function') rt.engine.setAgentWind(next)
      }

      function emitOpening() {
        if (!rt.engine || !rt.ready || typeof rt.engine.triggerAgentGust !== 'function') return
        rt.engine.triggerAgentGust(cfg.openingGust)
      }

      function clearThought() {
        clearTimeout(thoughtTimer)
        thoughtTimer = 0
        thoughtChars = 0
        emitLevel(0)
      }

      function resetThoughtSoon() {
        clearTimeout(thoughtTimer)
        thoughtTimer = setTimeout(() => {
          thoughtTimer = 0
          thoughtChars = 0
          emitLevel(0)
        }, cfg.thoughtIdleMs)
      }

      function receiveChunk(chunk) {
        if (disposed || document.hidden || !wasRunning || !chunk) return
        if (chunk.type === 'reasoning-delta') {
          const chars = reasoningChars(chunk.text)
          if (!chars) return
          thoughtChars += chars
          emitLevel(thoughtChars * cfg.thoughtGain)
          resetThoughtSoon()
        } else if ((chunk.type === 'block-end' && chunk.block && chunk.block.type === 'reasoning') || chunk.type === 'finish') {
          clearThought()
        }
      }

      function detachSession() {
        if (offEvents) offEvents()
        if (offSession) offSession()
        offEvents = null
        offSession = null
        sessionId = undefined
        revision = -1
        wasRunning = false
        clearThought()
      }

      function attachSession(id) {
        if (id === sessionId && offEvents) return
        detachSession()
        sessionId = id
        if (id === undefined || !ctx.sessions || typeof ctx.sessions.binding !== 'function') return
        const binding = ctx.sessions.binding(id)
        if (!binding) return
        const events = binding.eventSource
        const session = binding.session
        if (!events || !session) return
        revision = events.getSnapshot().revision
        offEvents = events.subscribe(() => {
          if (disposed) return
          const window = events.getSnapshot()
          if (window.revision === revision) return
          revision = window.revision
          const change = window.change
          if (change.kind === 'append') {
            for (const entry of change.entries) {
              if (entry.type !== 'transient') continue
              const event = entry.event
              if (!event || event.type !== 'assistant/live-chunk') continue
              receiveChunk(event.data && event.data.chunk)
            }
          } else if (change.kind === 'replace' || change.kind === 'settle-assistant') {
            clearThought()
          }
        })
        wasRunning = Boolean(session.getSnapshot() && session.getSnapshot().running)
        offSession = typeof session.subscribe === 'function'
          ? session.subscribe(() => {
            if (disposed) return
            const nowRunning = Boolean(session.getSnapshot() && session.getSnapshot().running)
            if (nowRunning && !wasRunning) {
              clearThought()
              if (!document.hidden) emitOpening()
            } else if (wasRunning && !nowRunning) {
              clearThought()
            }
            wasRunning = nowRunning
          })
          : null
      }

      const current = ctx.uiSession && ctx.uiSession.adapter && ctx.uiSession.adapter.current
      if (current && typeof current.subscribe === 'function') {
        const readCurrent = () => {
          if (disposed) return
          const snapshot = current.getSnapshot()
          const key = snapshot && typeof snapshot.key === 'string' ? snapshot.key : undefined
          attachSession(key)
        }
        offCurrent = current.subscribe(readCurrent)
        readCurrent()
      }

      const onVisibilityChange = () => {
        if (!disposed && document.hidden) clearThought()
      }
      document.addEventListener('visibilitychange', onVisibilityChange)

      return function disposeAgentWind() {
        if (disposed) return
        disposed = true
        if (offCurrent) offCurrent()
        offCurrent = null
        document.removeEventListener('visibilitychange', onVisibilityChange)
        detachSession()
      }
    }

    let styleOwner = 0

    function ensureStyle(owner) {
      let node = document.getElementById(STYLE_ID)
      if (!node) {
        node = document.createElement('style')
        node.id = STYLE_ID
        document.head.appendChild(node)
      }
      node.dataset.owner = owner
      node.textContent = CSS
      return node
    }

    function apply(ctx) {
      const t = ctx.locale.bind(NS)
      requestTimeoutMessage = t('requestTimeout')
      const store = createStore()
      const rt = {
        t,
        store,
        engine: null,
        ready: false,
        visible: false,
        scene: null,
        tree: null,
        appliedScene: null,
        colorScheme: ctx.theme.getTheme().active.colorScheme,
        agentLevel: 0,
        themeDisposer: null,
        scheduleRefresh() {},
        refreshTheme() {},
        applyScene() {},
        setColorScheme(next) {
          if (next !== 'light' && next !== 'dark') return
          if (next === ctx.theme.getTheme().active.colorScheme) return
          try {
            ctx.theme.setTheme(next)
          } catch (error) {
            console.error('[dsh-tree] color scheme failed', error)
          }
        },
      }
      let disposed = false
      let timer = 0

      function applyBodyScheme(night) {
        const scheme = ctx.theme.getTheme().active.colorScheme
        const dark = night || scheme === 'dark'
        document.body.toggleAttribute('data-ds-dark-theme', dark)
        document.documentElement.style.colorScheme = dark ? 'dark' : 'light'
        return { scheme, dark }
      }

      function clearAppearance() {
        try {
          delete document.documentElement.dataset.dshTreeFont
          document.documentElement.style.removeProperty('--dsh-tree-font')
        } catch (error) { /* the page is unloading */ }
      }

      function refreshAppearance() {
        if (disposed) return
        const snap = store.getSnapshot()
        const prefs = snap.state && snap.state.preferences
          ? snap.state.preferences
          : { font: 'serif', customFont: '' }
        const font = FONTS.includes(prefs.font) ? prefs.font : 'serif'
        const stack = resolveFontStack(font, prefs.customFont)
        if (stack) {
          document.documentElement.dataset.dshTreeFont = font
          document.documentElement.style.setProperty('--dsh-tree-font', stack)
        } else {
          delete document.documentElement.dataset.dshTreeFont
          document.documentElement.style.removeProperty('--dsh-tree-font')
        }
      }

      function refreshTheme() {
        if (disposed) return
        const snap = store.getSnapshot()
        if (!snap.state && snap.loading) return
        const scheme = ctx.theme.getTheme().active.colorScheme
        if (rt.colorScheme !== scheme) {
          rt.colorScheme = scheme
          queueMicrotask(() => { if (!disposed) store.poke() })
        }
        const scene = snap.state && SCENES.includes(snap.state.resolvedScene) ? snap.state.resolvedScene : 'clear'
        if (scene !== rt.appliedScene) {
          // overrideTokens() publishes synchronously; mark the scene before
          // that call so the theme/change listener does not enter this branch
          // again before the new disposer has been stored.
          rt.appliedScene = scene
          if (rt.themeDisposer) {
            try { rt.themeDisposer() } catch (error) { console.error('[dsh-tree] theme cleanup failed', error) }
            rt.themeDisposer = null
          }
          try {
            rt.themeDisposer = ctx.theme.overrideTokens(THEME_SOURCE, buildThemeOverrides(scene))
          } catch (error) {
            console.error('[dsh-tree] theme overlay failed', error)
            rt.themeDisposer = null
          }
        }
        const dark = scene === 'night' || scheme === 'dark'
        document.body.toggleAttribute('data-ds-dark-theme', dark)
        document.documentElement.style.colorScheme = dark ? 'dark' : 'light'
        if (rt.engine) rt.engine.setDark(dark)
      }

      function applyScene() {
        if (disposed) return
        const snap = store.getSnapshot()
        if (!snap.state && snap.loading) return
        if (!rt.engine || !rt.ready) return
        const scene = snap.state && SCENES.includes(snap.state.resolvedScene) ? snap.state.resolvedScene : 'clear'
        const tree = snap.state && snap.state.preferences && TREES.includes(snap.state.preferences.tree)
          ? snap.state.preferences.tree
          : 'maple'
        if (rt.tree !== tree && rt.engine.setTree) {
          rt.tree = tree
          rt.scene = scene
          rt.engine.setTree(tree, scene).catch((error) => {
            console.error('[dsh-tree] tree change failed', error)
          })
          return
        }
        if (rt.scene === scene) return
        rt.scene = scene
        rt.engine.start(scene).catch((error) => {
          console.error('[dsh-tree] scene change failed', error)
        })
      }

      function scheduleRefresh() {
        if (disposed) return
        clearTimeout(timer)
        timer = 0
        if (!rt.visible) return
        const snap = store.getSnapshot()
        if (snap.loading || snap.busy) return
        let delay = 60_000
        if (snap.state) {
          const next = Number(snap.state.nextRefreshAt)
          delay = Number.isFinite(next) ? next - Date.now() : 15 * 60_000
        }
        delay = Math.max(5_000, Math.min(delay, 15 * 60_000))
        timer = setTimeout(() => {
          timer = 0
          if (disposed || !rt.visible) return
          Promise.resolve(store.reload()).finally(scheduleRefresh)
        }, delay)
      }

      rt.refreshTheme = refreshTheme
      rt.applyScene = applyScene
      rt.scheduleRefresh = scheduleRefresh

      ctx.effect(() => ctx.locale.register(NS, STRINGS), 'dsh-tree: dictionaries')
      ctx.effect(() => createAgentWind(ctx, rt), 'dsh-tree: agent wind')

      ctx.slots.inject('shell.overlay', () => ctx.slots.register({
        name: 'shell.overlay',
        id: PLUGIN_ID,
        order: 2000,
      }, (props) => h(CanopyLayer, Object.assign({}, props, { rt }))))

      ctx.slots.inject('settings.section', () => ctx.slots.register({
        name: 'settings.section',
        id: PLUGIN_ID + '-settings',
        order: 100,
        label: () => t('nav'),
      }, () => h(SettingsSection, { rt })))

      // ThemePresenter (layout) and this listener both observe theme/change.
      // Re-assert our overlays in a microtask, after every synchronous host
      // listener has finished, so a forced night palette cannot be undone by
      // a later host write. overrideTokens() emits this event too, so never
      // call refreshTheme() synchronously here (it would re-enter).
      const offTheme = ctx.on('theme/change', () => {
        if (disposed) return
        queueMicrotask(() => { if (!disposed) refreshTheme() })
      })
      const offLocale = ctx.on('locale/change', () => { if (!disposed) store.poke() })
      const unsubscribe = store.subscribe(() => {
        if (disposed) return
        refreshTheme()
        refreshAppearance()
        applyScene()
        scheduleRefresh()
      })

      ctx.effect(() => {
        const owner = String(++styleOwner)
        const styleNode = ensureStyle(owner)
        refreshAppearance()
        void store.load()
        return () => {
          disposed = true
          clearTimeout(timer)
          timer = 0
          unsubscribe()
          try { offTheme && offTheme() } catch (error) { /* context is going away */ }
          try { offLocale && offLocale() } catch (error) { /* context is going away */ }
          store.dispose()
          if (rt.themeDisposer) {
            try { rt.themeDisposer() } catch (error) { /* best effort */ }
            rt.themeDisposer = null
          }
          clearAppearance()
          try {
            const scheme = ctx.theme.getTheme().active.colorScheme
            document.body.toggleAttribute('data-ds-dark-theme', scheme === 'dark')
            document.documentElement.style.colorScheme = scheme
          } catch (error) { /* the page is unloading */ }
          if (styleNode && styleNode.dataset.owner === owner) styleNode.remove()
        }
      }, 'dsh-tree: runtime')

      // Keep the palette honest if the host is still settling its own theme
      // before our first state arrives.
      ctx.effect(() => {
        const sync = () => {
          if (disposed) return
          const snap = store.getSnapshot()
          if (!snap.state && snap.loading) return
          refreshTheme()
        }
        // The theme hook above already runs on change; this effect only calls
        // once so the clear palette is present if state never arrives.
        const startup = setTimeout(sync, 1500)
        return () => clearTimeout(startup)
      }, 'dsh-tree: startup palette')
    }

    return {
      inject: ['slots', 'locale', 'theme', 'sessions', 'uiSession'],
      apply,
    }
  },
})
