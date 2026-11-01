import { useContext } from 'react'
import PluginContext, { type PluginContextType } from './PluginContext'

/**
 * Custom hook to access the PluginContext.
 * @returns {PluginContextType} The plugin context value.
 * @throws {Error} If used outside of a PluginProvider.
 */
const usePlugin = (): PluginContextType => {
  const context = useContext(PluginContext)
  if (!context) {
    throw new Error('usePlugin must be used within a PluginProvider')
  }
  return context
}

export default usePlugin
