import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import type { Api } from '../shared/api'
import type { BrowserState, ChatEvent } from '../shared/types'

const invoke = <T>(channel: string, ...args: unknown[]): Promise<T> => ipcRenderer.invoke(channel, ...args)

function subscribe<T>(channel: string, cb: (payload: T) => void): () => void {
  const listener = (_e: IpcRendererEvent, payload: T): void => cb(payload)
  ipcRenderer.on(channel, listener)
  return () => ipcRenderer.removeListener(channel, listener)
}

const api: Api = {
  trips: {
    list: () => invoke('trips:list'),
    get: (id) => invoke('trips:get', id),
    create: (input, seeds) => invoke('trips:create', input, seeds),
    update: (id, patch) => invoke('trips:update', id, patch),
    remove: (id) => invoke('trips:remove', id)
  },
  items: {
    list: (tripId) => invoke('items:list', tripId),
    create: (tripId, input) => invoke('items:create', tripId, input),
    update: (id, patch) => invoke('items:update', id, patch),
    remove: (id) => invoke('items:remove', id)
  },
  stops: {
    create: (tripId, input) => invoke('stops:create', tripId, input),
    update: (tripId, stopId, patch) => invoke('stops:update', tripId, stopId, patch),
    remove: (tripId, stopId) => invoke('stops:remove', tripId, stopId)
  },
  options: {
    list: (tripId) => invoke('options:list', tripId),
    create: (input) => invoke('options:create', input),
    update: (id, patch) => invoke('options:update', id, patch),
    choose: (id) => invoke('options:choose', id),
    remove: (id) => invoke('options:remove', id)
  },
  chat: {
    page: (tripId, request) => invoke('chat:page', tripId, request),
    send: (tripId, text, attachments) => invoke('chat:send', tripId, text, attachments),
    stop: (tripId) => invoke('chat:stop', tripId),
    clear: (tripId) => invoke('chat:clear', tripId),
    onEvent: (cb) => subscribe<ChatEvent>('chat:event', cb)
  },
  settings: {
    get: () => invoke('settings:get'),
    set: (input) => invoke('settings:set', input),
    listModels: (draft) => invoke('settings:listModels', draft)
  },
  browser: {
    getState: () => invoke('browser:getState'),
    navigate: (url) => invoke('browser:navigate', url),
    back: () => invoke('browser:back'),
    forward: () => invoke('browser:forward'),
    reload: () => invoke('browser:reload'),
    stop: () => invoke('browser:stop'),
    setBounds: (bounds) => invoke('browser:setBounds', bounds),
    onState: (cb) => subscribe<BrowserState>('browser:state', cb)
  },
  geo: {
    lookup: (query) => invoke('geo:lookup', query),
    locateOptions: (ids) => invoke('geo:locateOptions', ids)
  },
  exportPdf: (tripId, scope) => invoke('export:pdf', tripId, scope),
  onDataChanged: (cb) => subscribe<string>('data:changed', cb)
}

contextBridge.exposeInMainWorld('api', api)
