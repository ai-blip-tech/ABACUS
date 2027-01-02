export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { startCabinetEuroRateRefresh } = await import('./lib/cabinet-euro-rate');
    startCabinetEuroRateRefresh();
    if (process.env.NEXT_PHASE !== 'phase-production-build') {
      const { startPublicFurnitureSnapshotRefresh } = await import('./lib/public-furniture-catalog-snapshot');
      startPublicFurnitureSnapshotRefresh();
      const { startGiovannettiRenderQueue } = await import('./lib/giovannetti-render-queue');
      startGiovannettiRenderQueue();
    }
  }
}
