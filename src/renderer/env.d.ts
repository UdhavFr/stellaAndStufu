import type { PetBridge } from '../shared/types'

declare global {
  interface Window {
    petBridge: PetBridge
  }
}

export {}
