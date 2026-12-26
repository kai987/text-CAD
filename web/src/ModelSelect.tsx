import { useLanguage } from './LanguageContext';
import type { ModelId } from './model-state';
import { bridgeCopy, bridgeId, bridgeUrl } from './bridge-copy';
import { isLandmarkId, landmarkIds, landmarkModels, landmarkUrl, type LandmarkId } from './landmark-copy';
import { residentialUrl, riverCopy, riverUrl } from './river-copy';
import { templeId, templeNames, templeUrl } from './temple-model';

type Props = {
  value: ModelId | LandmarkId | 'river' | typeof bridgeId | typeof templeId;
  onResidentialChange?: (model: ModelId) => void;
};

// The two residential layouts share a viewer. Switching between them keeps
// its lighting and theme in memory. Other scenes have independent URLs.
export default function ModelSelect({ value, onResidentialChange }: Props) {
  const { locale, copy } = useLanguage();
  function choose(id: string) {
    if (id === value) return;
    const current = location.href;
    if (id === 'house' || id === 'apartment') {
      if (onResidentialChange) onResidentialChange(id);
      else location.assign(residentialUrl(current, id));
    } else if (id === templeId) location.assign(templeUrl(current));
    else if (id === bridgeId) location.assign(bridgeUrl(current, '3d'));
    else if (id === 'river') location.assign(riverUrl(current, '3d'));
    else if (isLandmarkId(id)) location.assign(landmarkUrl(current, id, '3d'));
  }

  return <select id="model-choice" value={value} onChange={event => choose(event.target.value)}>
    <option value="house">{copy.models.house}</option>
    <option value="apartment">{copy.models.apartment}</option>
    <option value="river">{riverCopy[locale].modelName}</option>
    {landmarkIds.map(id => <option key={id} value={id}>{landmarkModels[id].names[locale]}</option>)}
    <option value={bridgeId}>{bridgeCopy[locale].modelName}</option>
    <option value={templeId}>{templeNames[locale]}</option>
  </select>;
}
