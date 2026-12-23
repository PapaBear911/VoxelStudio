import React from 'react';
import { BookOpen, Layers } from 'lucide-react';
import type { StudioModule, VideoCompositionConfig } from '../../types/studio';
import type { ProductionState } from '../../types/pipeline';
import { PIPELINE_STAGE_ORDER } from '../../pipeline/validators';
import { getAnimationKitSpec } from '../../engine/animationKits';

interface StudioSidebarProps {
  activeModule: StudioModule;
  onSelectModule: (mod: StudioModule) => void;
  config: VideoCompositionConfig;
  production: ProductionState;
  targetDurationSec: number;
}

export const StudioSidebar: React.FC<StudioSidebarProps> = ({
  activeModule,
  onSelectModule,
  config,
  production,
  targetDurationSec,
}) => {
  const passedGates = PIPELINE_STAGE_ORDER.filter(
    (id) => production.gates[id].state === 'PASS' || production.gates[id].state === 'WARNING'
  ).length;

  const isFullyAutomated = production.mode === 'autonomous';
  const styleLabel = getAnimationKitSpec(config.templateStyle).shortLabel;
  const statusLabel =
    production.releaseStatus === 'RELEASE_APPROVED'
      ? 'Ready'
      : production.releaseStatus === 'RELEASE_PENDING_APPROVAL'
        ? 'Pending Review'
        : 'Needs Fix';

  const statusTone =
    production.releaseStatus === 'RELEASE_APPROVED'
      ? 'text-emerald-400'
      : production.releaseStatus === 'RELEASE_PENDING_APPROVAL'
        ? 'text-amber-300'
        : 'text-rose-400';

  const modules: Array<{
    id: StudioModule;
    label: string;
    description: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'story_auto',
      label: 'Story & Auto',
      description: 'Ideas, automation & script',
      icon: <BookOpen className="h-4 w-4 shrink-0" />,
    },
    {
      id: 'pipeline',
      label: 'Pipeline',
      description: 'Gates, assets, voice & export',
      icon: <Layers className="h-4 w-4 shrink-0" />,
    },
  ];

  return (
    <>
      {/* Desktop Left Modules Sidebar */}
      <aside
        aria-label="Modules Menu"
        data-testid="studio-sidebar"
        className="hidden lg:flex w-[224px] shrink-0 flex-col justify-between border-r border-white/10 bg-[#0F1219] p-3.5"
      >
        <div className="space-y-5">
          <div className="space-y-2">
            <p className="px-2 text-[11px] font-medium text-slate-400">Modules</p>
            <nav aria-label="Studio Modules" className="space-y-1">
              {modules.map((mod) => {
                const isActive = activeModule === mod.id;
                return (
                  <button
                    key={mod.id}
                    type="button"
                    data-testid={`sidebar-module-${mod.id}`}
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => onSelectModule(mod.id)}
                    className={`flex w-full items-start gap-2.5 rounded-lg px-3 py-2.5 text-left transition-colors ${
                      isActive
                        ? 'bg-amber-500/15 text-amber-300'
                        : 'text-slate-300 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <span className={`mt-0.5 ${isActive ? 'text-amber-400' : 'text-slate-400'}`}>
                      {mod.icon}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold leading-tight whitespace-nowrap">
                        {mod.label}
                      </span>
                      <span className="mt-0.5 block text-[11px] text-slate-400 leading-snug">
                        {mod.description}
                      </span>
                    </span>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Quiet Production Snapshot */}
          <div className="border-t border-white/10 pt-4 px-2 space-y-2.5">
            <p className="text-[11px] font-medium text-slate-400">Active Production</p>
            <p className="text-xs font-semibold text-white leading-snug line-clamp-2">
              {config.title}
            </p>
            <dl className="space-y-1.5 text-[11px]">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-400">Style</dt>
                <dd className="font-medium text-amber-300 truncate">{styleLabel}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-400">Format</dt>
                <dd className="font-mono text-slate-200 tabular-nums">
                  {targetDurationSec}s · {config.aspectRatio}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-400">Mode</dt>
                <dd className="text-slate-200">
                  {isFullyAutomated ? 'Fully Auto' : 'Manual Review'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-400">Gates</dt>
                <dd className={`font-mono font-semibold tabular-nums ${statusTone}`}>
                  {passedGates}/{PIPELINE_STAGE_ORDER.length} · {statusLabel}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-400">Assets</dt>
                <dd className="font-mono text-slate-200 tabular-nums">
                  {production.assets.length} synced
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </aside>

      {/* Mobile Compact 2-Module Bar */}
      <nav
        aria-label="Mobile Modules Menu"
        className="grid grid-cols-2 gap-1.5 lg:hidden shrink-0 border-b border-white/10 bg-[#0F1219] px-3 py-1.5"
      >
        {modules.map((mod) => {
          const isActive = activeModule === mod.id;
          return (
            <button
              key={mod.id}
              type="button"
              aria-current={isActive ? 'page' : undefined}
              onClick={() => onSelectModule(mod.id)}
              className={`flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-amber-500/15 text-amber-300'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {mod.icon}
              <span>{mod.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
};
