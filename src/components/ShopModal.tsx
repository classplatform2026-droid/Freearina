import React, { useEffect, useRef, useState } from 'react';
import { Coins, Cookie, CupSoda, Heart, ShoppingBag, Sparkles, X } from 'lucide-react';
import { SHOP_CATALOG, ShopCatalogItem, getShopItemCatalog } from '../shared/gameConfig';

interface ShopModalProps {
  open: boolean;
  coins: number;
  health: number;
  maxHealth: number;
  heldItemId: string | null;
  onBuyItem: (catalogId: string) => { ok: boolean; msg: string };
  onUseHeld: () => void;
  onDropHeld: () => void;
  onClose: () => void;
}

export const ShopModal: React.FC<ShopModalProps> = ({
  open,
  coins,
  health,
  maxHealth,
  heldItemId,
  onBuyItem,
  onUseHeld,
  onDropHeld,
  onClose,
}) => {
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) {
      setFeedback((prev) => (prev ? null : prev));
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (!open) return null;

  const heldCatalog = heldItemId ? getShopItemCatalog(heldItemId) : undefined;

  const handleBuy = (item: ShopCatalogItem) => {
    const res = onBuyItem(item.id);
    setFeedback({ ok: res.ok, text: res.msg });
  };

  const renderIcon = (cat: ShopCatalogItem['category']) => {
    if (cat === 'snack') return <Cookie className="w-5 h-5 text-amber-300" />;
    if (cat === 'drink') return <CupSoda className="w-5 h-5 text-sky-300" />;
    return <Sparkles className="w-5 h-5 text-fuchsia-300" />;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-2 sm:p-5">
      <div className="w-full max-w-2xl max-h-[92dvh] overflow-y-auto touch-pan-y rounded-2xl bg-slate-900 border-2 border-amber-400/70 shadow-2xl p-4 sm:p-6 text-white">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-amber-300">Chaos Mini Shop</h2>
              <p className="text-xs text-slate-300">Buy snacks, speed drinks &amp; funny prank toys</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="px-3 py-1.5 rounded-xl bg-slate-800 border border-emerald-400/40 flex items-center gap-1.5 text-xs font-bold">
              <Heart className="w-3.5 h-3.5 text-emerald-400" />
              <span className="tabular-nums">{Math.ceil(health)}/{maxHealth}</span>
            </div>
            <div className="px-3 py-1.5 rounded-xl bg-amber-400/15 border border-amber-400/50 flex items-center gap-1.5 text-sm font-bold text-amber-300">
              <Coins className="w-4 h-4" />
              <span className="tabular-nums">{coins}</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-11 h-11 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 flex items-center justify-center text-white"
              aria-label="Close Mini Shop"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Held Shelf Item Banner */}
        {heldCatalog && (
          <div className="mb-4 p-3 rounded-xl bg-indigo-950/75 border border-indigo-400/50 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              {renderIcon(heldCatalog.category)}
              <div>
                <div className="text-xs font-bold text-indigo-200 uppercase">Holding in Hand</div>
                <div className="text-sm font-bold text-white">{heldCatalog.name}</div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onUseHeld();
                  setFeedback({ ok: true, text: `Used ${heldCatalog.name}!` });
                }}
                className="min-h-[44px] px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs"
              >
                {heldCatalog.category === 'funny' ? 'Honk / Pop!' : `Pay ${heldCatalog.price} & Consume`}
              </button>
              <button
                type="button"
                onClick={onDropHeld}
                className="min-h-[44px] px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 text-white font-bold text-xs"
              >
                Toss
              </button>
            </div>
          </div>
        )}

        {/* Feedback */}
        {feedback && (
          <div
            className={`mb-3 px-3.5 py-2 rounded-xl text-xs font-bold border ${
              feedback.ok
                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                : 'bg-rose-500/20 border-rose-400/50 text-rose-200'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Catalog Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {SHOP_CATALOG.map((item) => {
            const canAfford = coins >= item.price;
            return (
              <div
                key={item.id}
                className="p-3.5 rounded-xl bg-slate-800/90 border border-white/15 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-8 h-8 rounded-lg flex items-center justify-center border border-white/20"
                        style={{ backgroundColor: `${item.color}28` }}
                      >
                        {renderIcon(item.category)}
                      </span>
                      <div>
                        <div className="font-bold text-sm text-white">{item.name}</div>
                        <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                          {item.category}
                        </div>
                      </div>
                    </div>
                    <div className="px-2.5 py-1 rounded-lg bg-slate-950/70 border border-amber-400/30 text-amber-300 font-bold text-xs tabular-nums flex items-center gap-1">
                      <Coins className="w-3.5 h-3.5" />
                      <span>{item.price}</span>
                    </div>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{item.desc}</p>
                </div>

                <button
                  type="button"
                  disabled={!canAfford}
                  onClick={() => handleBuy(item)}
                  className={`w-full min-h-[44px] rounded-xl font-bold text-xs transition-colors ${
                    canAfford
                      ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                      : 'bg-slate-700/60 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  {canAfford
                    ? item.category === 'funny'
                      ? `Buy & Hold (${item.price} Coins)`
                      : `Buy & Use (${item.price} Coins)`
                    : `Need ${item.price} Coins`}
                </button>
              </div>
            );
          })}
        </div>

        <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-xs text-slate-400">
          <span>Earn coins from KOs, Skateboard flips, and Arcade records!</span>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold"
          >
            Back to Store (Esc)
          </button>
        </div>
      </div>
    </div>
  );
};
