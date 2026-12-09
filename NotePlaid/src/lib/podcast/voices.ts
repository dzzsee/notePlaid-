import * as Speech from 'expo-speech';

export type HostVoices = { A: string | undefined; B: string | undefined };

const cache = new Map<string, Promise<HostVoices>>();

/**
 * Picks one device voice per host, preferring "Enhanced" quality.
 * If the device has only one voice for the language, both hosts share it and differ by pitch.
 */
export function hostVoices(lang: 'es' | 'en'): Promise<HostVoices> {
  let found = cache.get(lang);
  if (!found) {
    found = Speech.getAvailableVoicesAsync()
      .then((all) => {
        const own = all
          .filter((v) => v.language.toLowerCase().startsWith(lang))
          .sort((a, b) => Number(b.quality === 'Enhanced') - Number(a.quality === 'Enhanced'));
        return { A: own[0]?.identifier, B: own[1]?.identifier ?? own[0]?.identifier };
      })
      .catch(() => ({ A: undefined, B: undefined }));
    cache.set(lang, found);
  }
  return found;
}
