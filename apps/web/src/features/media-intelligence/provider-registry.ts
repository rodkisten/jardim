import type { MediaCapability, MediaIntelligenceProvider } from './contracts';

export interface ProviderPolicy {
  allowRemote?: boolean;
  preferredProviderId?: string;
}

/** Remote execution requires explicit permission for each selection. */
export class MediaProviderRegistry {
  private readonly providers = new Map<string, MediaIntelligenceProvider>();

  register(provider: MediaIntelligenceProvider): void {
    if (this.providers.has(provider.id)) {
      throw new Error(`Duplicate media provider: ${provider.id}`);
    }
    this.providers.set(provider.id, provider);
  }

  async resolve(
    capability: MediaCapability,
    policy: ProviderPolicy = {},
  ): Promise<MediaIntelligenceProvider> {
    const candidates = [...this.providers.values()]
      .filter((provider) => provider.capabilities.includes(capability))
      .filter((provider) => provider.execution === 'local' || policy.allowRemote === true)
      .sort((a, b) => this.priority(b, policy) - this.priority(a, policy));

    for (const provider of candidates) {
      if (await provider.isAvailable().catch(() => false)) return provider;
    }
    throw new Error(`No available media provider for ${capability}`);
  }

  private priority(provider: MediaIntelligenceProvider, policy: ProviderPolicy): number {
    return Number(provider.id === policy.preferredProviderId) * 2
      + Number(provider.execution === 'local');
  }
}
