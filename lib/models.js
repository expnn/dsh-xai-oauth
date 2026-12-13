import { PiAiAdapter } from '@deepseek-ai/dsh-llm-pi-ai'
import { builtinModels } from '@earendil-works/pi-ai/providers/all'

// Keep the subscription separate from the user's configurable xai API route.
export const route = 'xai-subscription'
export function subscriptionAdapter(ctx, service) {
  const native = builtinModels().getProvider('xai')
  const models = native.getModels().filter(m => m.baseUrl === 'https://api.x.ai/v1')
    .map(m => ({ ...m, provider: route }))
  const profile = {
    provider: route, displayName: 'xAI 订阅',
    piProvider: { ...native, id: route, getModels: () => models, getAllModels: () => models },
    configuredMaxTokens: new Map(), modelErrors: new Map(),
    streamIdleTimeoutMs: 300000, maxRequestImageBytes: 20 * 1024 * 1024,
    maxRequestImages: 20, imageOffloadCountQuantum: 1,
    requestImagePixelBudget: 4000000, requestImageMaxBytes: 5 * 1024 * 1024,
  }
  const profiles = new Map([[route, profile]])
  return new class extends PiAiAdapter {
    async listModels(provider) {
      if (!(await service.readCredential())) return []
      return super.listModels(provider)
    }
  }({
    profiles: () => profiles,
    async resolveApiKey() {
      const token = await service.bearerToken()
      if (!token) throw new Error('请先在设置中登录 xAI 订阅')
      return token
    },
    resolveAttachments: () => ctx.get('attachments'),
  })
}
