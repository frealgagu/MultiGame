// "Buy me a coffee": a voluntary tip with nothing in return inside the game.
//   - Google Play build: Google Play Billing, with consumable one-time products (so they can be bought again)
//     created in Play Console with these exact IDs.
//   - Web: a Ko-fi link, once KOFI_URL is set.
//   - Test APK: hidden (Google Play Billing only works in an app installed from Google Play).
import { h, toast } from './dom';
import { t } from './i18n';
import { showModal } from './modal';
import { isNative, isPlayStore } from './native';

export const TIPS = [
  { id: 'coffee', icon: '☕', name: 'tip.coffee' },
  { id: 'arepa', icon: '🫓', name: 'tip.arepa' },
  { id: 'lunch', icon: '🍲', name: 'tip.lunch' },
] as const;

export const KOFI_URL = '';
const PRODUCTS_TIMEOUT_MS = 20000;

export type TipMode = 'play' | 'web' | null;

export function tipMode(native = isNative(), playStore = isPlayStore(), kofi = KOFI_URL): TipMode {
  if (native) return playStore ? 'play' : null;
  return kofi ? 'web' : null;
}

export const withTimeout = <T>(promise: Promise<T>, ms: number): Promise<T> =>
  Promise.race([promise, new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))]);

// Keep the module, never the plugin object, in a promise: Capacitor plugin proxies answer to `then`,
// so awaiting one never resolves.
type Billing = typeof import('@capgo/native-purchases');
let billing: Billing | null = null;
async function store(): Promise<Billing> {
  billing ??= await import('@capgo/native-purchases');
  return billing;
}

/** Opens the tip dialog. */
export function showTip(mode: TipMode): void {
  if (!mode) return;
  const body = h('div', { class: 'tip' },
    h('div', { class: 'help-icon' }, '☕'),
    h('h2', {}, t('tip')),
    h('p', { class: 'muted' }, t('tipText')),
  );
  const options = h('div', { class: 'tip-options' });
  const msg = h('p', { class: 'tip-msg' });
  let close = () => {};
  body.append(options, msg, h('button', { class: 'btn ghost', onclick: () => close() }, t('close')));
  close = showModal(body);

  if (mode === 'web') {
    options.append(h('a', { class: 'btn primary', href: KOFI_URL, target: '_blank', rel: 'noopener' }, `☕ ${t('tipKofi')}`));
    return;
  }
  void showProducts();

  async function showProducts() {
    options.replaceChildren(h('p', { class: 'muted' }, t('loading')));
    let prices: Record<string, string> = {};
    try {
      const { NativePurchases, PURCHASE_TYPE } = await store();
      const query = NativePurchases.getProducts({ productIdentifiers: TIPS.map((tip) => tip.id), productType: PURCHASE_TYPE.INAPP });
      const { products } = await withTimeout(query, PRODUCTS_TIMEOUT_MS);
      prices = Object.fromEntries(products.map((p) => [p.identifier, p.priceString]));
    } catch {
      // Offline or Google Play unavailable: reported below.
    }
    const available = TIPS.filter((tip) => prices[tip.id]);
    if (!available.length) {
      options.replaceChildren(h('p', { class: 'muted' }, t('tipUnavailable')));
      return;
    }
    options.replaceChildren(...available.map((tip) => {
      const b = h('button', { class: 'btn primary' }, `${tip.icon} ${t(tip.name)} · ${prices[tip.id]}`);
      b.addEventListener('click', () => void buy(tip, b));
      return b;
    }));
  }

  async function buy(tip: (typeof TIPS)[number], b: HTMLButtonElement) {
    b.disabled = true;
    msg.textContent = '';
    try {
      const { NativePurchases, PURCHASE_TYPE } = await store();
      await NativePurchases.purchaseProduct({ productIdentifier: tip.id, productType: PURCHASE_TYPE.INAPP, isConsumable: true });
      close();
      toast(`${tip.icon} ${t('tipThanks')}`, 5000);
    } catch (err: any) {
      const text = String(err?.code ?? err?.message ?? '');
      if (/pending/i.test(text)) msg.textContent = t('tipPending');
      else if (!/cancel/i.test(text)) msg.textContent = t('tipFailed');
    }
    b.disabled = false;
  }
}

/**
 * A pending payment (e.g. paid in cash) can settle while the app is closed. If it is never consumed, Google
 * refunds it after three days and the product cannot be bought again, so consume those on launch.
 */
export async function settlePendingTips(): Promise<void> {
  if (tipMode() !== 'play') return;
  try {
    const { NativePurchases, PURCHASE_TYPE } = await store();
    const { purchases } = await NativePurchases.getPurchases({ productType: PURCHASE_TYPE.INAPP });
    for (const p of purchases) {
      if (p.purchaseState === '1' && p.purchaseToken) await NativePurchases.consumePurchase({ purchaseToken: p.purchaseToken });
    }
  } catch {
    // Tried again on the next launch.
  }
}
