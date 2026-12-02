type SidebarAppearance = 'floating' | 'docked'

const storageKey = 'triageflow:sidebar-appearance:v1'
const changeEvent = 'triageflow:sidebar-appearance-change'
let current: SidebarAppearance = 'floating'

export function getSidebarAppearance(): SidebarAppearance {
  try {
    const saved = window.localStorage.getItem(storageKey)

    if (saved === 'floating' || saved === 'docked') current = saved
  } catch {
    // Keep the in-memory preference when browser storage is unavailable.
  }

  return current
}

export function getServerSidebarAppearance(): SidebarAppearance {
  return 'floating'
}

export function subscribeSidebarAppearance(callback: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === storageKey || event.key === null) {
      current = 'floating'
      callback()
    }
  }

  window.addEventListener('storage', onStorage)
  window.addEventListener(changeEvent, callback)

  return () => {
    window.removeEventListener('storage', onStorage)
    window.removeEventListener(changeEvent, callback)
  }
}

export function setSidebarAppearance(value: SidebarAppearance) {
  current = value

  try {
    window.localStorage.setItem(storageKey, value)
  } catch {
    // The preference still applies for this session.
  }

  window.dispatchEvent(new Event(changeEvent))
}
