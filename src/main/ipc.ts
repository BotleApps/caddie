import { BrowserWindow, ipcMain } from 'electron'
import * as repo from './db'
import * as browser from './browser'
import { listModels } from './llm'
import { runAssistant, stopAssistant } from './assistant'
import { locateOptions, lookup, watchOptionLocations } from './geo'
import { exportPdf } from './pdf'
import type { AttachmentInput, ChatEvent } from '../shared/types'

function broadcast(channel: string, payload: unknown): void {
  for (const win of BrowserWindow.getAllWindows()) win.webContents.send(channel, payload)
}

export function registerIpc(): void {
  const handlers: Record<string, (...args: never[]) => unknown> = {
    'trips:list': repo.listTrips,
    'trips:get': repo.getTrip,
    'trips:create': repo.createTrip,
    'trips:update': repo.updateTrip,
    'trips:remove': repo.removeTrip,
    'items:list': repo.listItems,
    'items:create': repo.createItem,
    'items:update': repo.updateItem,
    'items:remove': repo.removeItem,
    'stops:create': repo.addStop,
    'stops:update': repo.updateStop,
    'stops:remove': repo.removeStop,
    'options:list': repo.listOptions,
    'options:create': repo.createOption,
    'options:update': (id: string, patch: Parameters<typeof repo.updateOption>[1]) => repo.updateOption(id, patch, 'user'),
    'options:choose': repo.chooseOption,
    'options:remove': repo.removeOption,
    'chat:page': repo.pageMessages,
    'chat:clear': repo.clearMessages,
    'chat:stop': stopAssistant,
    'chat:send': (tripId: string, text: string, attachments: AttachmentInput[] = []) =>
      runAssistant(tripId, text, attachments, (e: ChatEvent) => broadcast('chat:event', e)),
    'settings:get': repo.getSettings,
    'settings:set': repo.setSettings,
    'settings:listModels': listModels,
    'browser:getState': browser.getBrowserState,
    'browser:navigate': browser.navigate,
    'browser:back': browser.goBack,
    'browser:forward': browser.goForward,
    'browser:reload': browser.reload,
    'browser:stop': browser.stop,
    'browser:setBounds': browser.setBrowserBounds,
    'geo:lookup': lookup,
    'geo:locateOptions': locateOptions,
    'export:pdf': (tripId: string, scope?: 'itinerary' | 'everything') =>
      exportPdf(tripId, BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0] ?? null, scope)
  }

  // Only the app's own UI may call the backend, never a page loaded into some other frame.
  const devUrl = process.env['ELECTRON_RENDERER_URL']
  const trusted = (url: string | undefined): boolean => !!url && (devUrl ? url.startsWith(devUrl) : url.startsWith('file://'))
  for (const [channel, fn] of Object.entries(handlers)) {
    ipcMain.handle(channel, (event, ...args) => {
      if (!trusted(event.senderFrame?.url)) throw new Error(`Blocked ${channel} from an untrusted frame`)
      return (fn as (...a: unknown[]) => unknown)(...args)
    })
  }

  repo.dataEvents.on('changed', (tripId: string) => broadcast('data:changed', tripId))
  watchOptionLocations()
}
