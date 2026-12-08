import { CacheDashboard } from './CacheDashboard';
import { IntegrityCenter } from './IntegrityCenter';
import { OfflineSettings } from './OfflineSettings';
import { Devices } from './Devices';
export function DeviceSettings() {
  return (
    <div className="space-y-4">
      <IntegrityCenter />
      <OfflineSettings />
      <CacheDashboard />
      <Devices />
    </div>
  );
}
