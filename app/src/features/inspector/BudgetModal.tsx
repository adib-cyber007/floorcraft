import React, { useMemo } from 'react';
import { CurrencyDollar, DownloadSimple, X } from '@phosphor-icons/react';
import { getMaterialDef } from '../../catalog/materials';
import { getCatalogItem } from '../../catalog/registry';
import { getNodeMap, getWallEndpoints, wallArcLength } from '../../core/geometry/planar';
import { formatArea, formatCurrency } from '../../core/geometry/units';
import { useFloorCraftStore } from '../../core/store/useFloorCraftStore';

const TIER_MULTIPLIER = {
  budget: 0.75,
  standard: 1.0,
  luxury: 1.65,
} as const;

export const BudgetModal: React.FC = () => {
  const open = useFloorCraftStore((s) => s.showBudgetModal);
  const project = useFloorCraftStore((s) => s.getActiveProject());
  const setModal = useFloorCraftStore((s) => s.setModal);
  const setBudgetTier = useFloorCraftStore((s) => s.setBudgetTier);
  const notify = useFloorCraftStore((s) => s.notify);

  const summary = useMemo(() => {
    if (!project) return null;
    const mult = TIER_MULTIPLIER[project.budgetTier];

    // Group furniture items by catalogId/name
    const itemRows = new Map<
      string,
      { name: string; domain: string; qty: number; unitPrice: number; total: number }
    >();
    let furnitureTotal = 0;

    for (const fl of project.floors) {
      for (const it of fl.items) {
        const def = getCatalogItem(it.catalogId);
        const basePrice = it.price ?? def?.price ?? 250;
        const unit = Math.round(basePrice * mult);
        const key = `${it.catalogId}:${it.name}`;
        const existing = itemRows.get(key);
        if (existing) {
          existing.qty += 1;
          existing.total += unit;
        } else {
          itemRows.set(key, {
            name: it.name,
            domain: def?.domain ?? 'custom',
            qty: 1,
            unitPrice: unit,
            total: unit,
          });
        }
        furnitureTotal += unit;
      }
    }

    // Structural surfaces (Flooring + Wall Finishes)
    let floorSqm = 0;
    let floorCost = 0;
    let wallSqm = 0;
    let wallCost = 0;

    for (const fl of project.floors) {
      for (const r of fl.rooms) {
        const mat = getMaterialDef(r.floorMaterial.materialId);
        floorSqm += r.area;
        floorCost += r.area * mat.pricePerSqm * mult;
      }
      const nodeMap = getNodeMap(fl.nodes);
      for (const w of fl.walls) {
        const ep = getWallEndpoints(w, nodeMap);
        if (!ep) continue;
        const len = wallArcLength(ep.start, ep.end, w.curveOffset);
        const faceArea = len * w.height;
        const mFront = getMaterialDef(w.frontMaterial.materialId);
        const mBack = getMaterialDef(w.backMaterial.materialId);
        wallSqm += faceArea * 2;
        wallCost += faceArea * (mFront.pricePerSqm + mBack.pricePerSqm) * mult;
      }
    }

    const itemsList = [...itemRows.values()].sort((a, b) => b.total - a.total);
    return {
      itemsList,
      furnitureTotal: Math.round(furnitureTotal),
      floorSqm,
      floorCost: Math.round(floorCost),
      wallSqm,
      wallCost: Math.round(wallCost),
      grandTotal: Math.round(furnitureTotal + floorCost + wallCost),
    };
  }, [project]);

  if (!open || !project || !summary) return null;

  const exportCsv = () => {
    const lines = [
      'Category,Item,Quantity,Unit Price (USD),Subtotal (USD)',
      ...summary.itemsList.map(
        (r) => `"${r.domain}","${r.name.replace(/"/g, '""')}",${r.qty},${r.unitPrice},${r.total}`
      ),
      `"finishes","Flooring (${summary.floorSqm.toFixed(1)} m2)",1,${summary.floorCost},${summary.floorCost}`,
      `"finishes","Wall Finishes (${summary.wallSqm.toFixed(1)} m2)",1,${summary.wallCost},${summary.wallCost}`,
      `"TOTAL","Project Grand Total",1,${summary.grandTotal},${summary.grandTotal}`,
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_budget.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Exported shopping list CSV', 'success');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
      <div className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#e2e5e9] bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#eceff2] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#e9f9ef] text-[#16a34a]">
              <CurrencyDollar size={20} weight="bold" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#111315]">Shopping List & Budget Estimator</h2>
              <p className="text-xs text-[#5f6670]">
                Live bill of materials across all floors, furnishings, and surface finishes
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setModal('budget', false)}
            className="rounded-lg p-1.5 text-[#5f6670] hover:bg-[#f1f3f5]"
          >
            <X size={18} />
          </button>
        </div>

        {/* Tier Selector & Summary KPIs */}
        <div className="grid grid-cols-1 gap-3 border-b border-[#eceff2] bg-[#f8f9fb] px-6 py-4 sm:grid-cols-4">
          <div className="sm:col-span-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 rounded-xl border border-[#e2e5e9] bg-white p-1">
              {(['budget', 'standard', 'luxury'] as const).map((tier) => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setBudgetTier(tier)}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold capitalize ${
                    project.budgetTier === tier
                      ? 'bg-[#111315] text-white'
                      : 'text-[#4b5563] hover:bg-[#f1f3f5]'
                  }`}
                >
                  {tier} ({TIER_MULTIPLIER[tier]}×)
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={exportCsv}
              className="flex items-center gap-1.5 rounded-xl bg-[#20bd57] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#199f47]"
            >
              <DownloadSimple size={14} weight="bold" />
              Export CSV
            </button>
          </div>

          <div className="rounded-xl border border-[#e2e5e9] bg-white p-3">
            <div className="text-xs text-[#5f6670]">Furnishings</div>
            <div className="fc-mono mt-1 text-lg font-bold text-[#111315]">
              {formatCurrency(summary.furnitureTotal)}
            </div>
          </div>
          <div className="rounded-xl border border-[#e2e5e9] bg-white p-3">
            <div className="text-xs text-[#5f6670]">
              Flooring ({formatArea(summary.floorSqm, project.units)})
            </div>
            <div className="fc-mono mt-1 text-lg font-bold text-[#111315]">
              {formatCurrency(summary.floorCost)}
            </div>
          </div>
          <div className="rounded-xl border border-[#e2e5e9] bg-white p-3">
            <div className="text-xs text-[#5f6670]">
              Wall Finishes ({formatArea(summary.wallSqm, project.units)})
            </div>
            <div className="fc-mono mt-1 text-lg font-bold text-[#111315]">
              {formatCurrency(summary.wallCost)}
            </div>
          </div>
          <div className="rounded-xl border border-[#20bd57] bg-[#e9f9ef] p-3">
            <div className="text-xs font-semibold text-[#116431]">Estimated Total</div>
            <div className="fc-mono mt-1 text-lg font-bold text-[#116431]">
              {formatCurrency(summary.grandTotal)}
            </div>
          </div>
        </div>

        {/* Itemized Table */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {summary.itemsList.length === 0 ? (
            <div className="py-10 text-center text-sm text-[#5f6670]">
              Place furniture or fixtures in your floor plan to populate the shopping list.
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#e2e5e9] text-[#5f6670]">
                <tr>
                  <th className="py-2 font-semibold">Item</th>
                  <th className="py-2 font-semibold">Domain</th>
                  <th className="py-2 text-right font-semibold">Qty</th>
                  <th className="py-2 text-right font-semibold">Unit</th>
                  <th className="py-2 text-right font-semibold">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f3f5]">
                {summary.itemsList.map((row) => (
                  <tr key={`${row.domain}:${row.name}`}>
                    <td className="py-2.5 font-semibold text-[#111315]">{row.name}</td>
                    <td className="py-2.5 capitalize text-[#5f6670]">{row.domain}</td>
                    <td className="fc-mono py-2.5 text-right">{row.qty}</td>
                    <td className="fc-mono py-2.5 text-right text-[#5f6670]">
                      {formatCurrency(row.unitPrice)}
                    </td>
                    <td className="fc-mono py-2.5 text-right font-semibold text-[#111315]">
                      {formatCurrency(row.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
