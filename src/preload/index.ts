import { contextBridge, ipcRenderer } from 'electron'
import {
  IPC_CHANNELS,
  type AppSettings,
  type BehaviourCommand,
  type CursorPoint,
  type PetBridge
} from '../shared/types'

const bridge: PetBridge = {
  onCursor(cb: (point: CursorPoint) => void) {
    const listener = (_event: Electron.IpcRendererEvent, point: CursorPoint): void => {
      cb(point)
    }
    ipcRenderer.on(IPC_CHANNELS.cursor, listener)
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.cursor, listener)
    }
  },

  onSettings(cb: (settings: AppSettings) => void) {
    const listener = (_event: Electron.IpcRendererEvent, settings: AppSettings): void => {
      cb(settings)
    }
    ipcRenderer.on(IPC_CHANNELS.settings, listener)
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.settings, listener)
    }
  },

  onCommand(cb: (command: BehaviourCommand) => void) {
    const listener = (_event: Electron.IpcRendererEvent, command: BehaviourCommand): void => {
      cb(command)
    }
    ipcRenderer.on(IPC_CHANNELS.command, listener)
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.command, listener)
    }
  },

  setInteractive(interactive: boolean) {
    ipcRenderer.send(IPC_CHANNELS.setInteractive, interactive)
  },

  getSettings(): Promise<AppSettings> {
    return ipcRenderer.invoke(IPC_CHANNELS.getSettings) as Promise<AppSettings>
  },

  updateSettings(patch: Partial<AppSettings>) {
    ipcRenderer.send(IPC_CHANNELS.updateSettings, patch)
  }
}

contextBridge.exposeInMainWorld('petBridge', bridge)
