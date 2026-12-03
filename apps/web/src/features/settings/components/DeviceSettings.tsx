import { IntegrityCenter } from '../../../components/IntegrityCenter';
import { OfflineSettings } from '../../../components/OfflineSettings';
import { Devices } from '../../../components/Devices';
export function DeviceSettings() {
 return (
        <div className="space-y-4">
          <IntegrityCenter />
          <OfflineSettings />
          <Devices />
        </div>
 );
}
