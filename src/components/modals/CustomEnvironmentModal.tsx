import React, { useEffect, useState } from 'react';
import { Check, Loader2, Sparkles, Trash2, X } from 'lucide-react';
import type {
  AgentCliTool,
  AiProviderId,
  AiProviderStatus,
  CustomEnvironmentSpec,
} from '../../types/studio';
import { ENVIRONMENT_STARTER_PROMPTS } from '../../engine/customEnvironment';

interface CustomEnvironmentModalProps {
  open: boolean;
  onClose: () => void;
  activeEnvironment: CustomEnvironmentSpec | null | undefined;
  savedEnvironments: CustomEnvironmentSpec[];
  providerStatus: AiProviderStatus | null;
  selectedProvider: AiProviderId;
  selectedCliTool: AgentCliTool;
  onChangeProvider: (provider: AiProviderId) => void;
  onChangeCliTool: (cli: AgentCliTool) => void;
  onApplyEnvironment: (env: CustomEnvironmentSpec) => void;
  onDeleteEnvironment: (envId: string) => void;
  onClearEnvironment: () => void;
}

export const CustomEnvironmentModal: React.FC<CustomEnvironmentModalProps> = ({
  open,
  onClose,
  activeEnvironment,
  savedEnvironments,
  providerStatus,
  selectedProvider,
  selectedCliTool,
  onChangeProvider,
  onChangeCliTool,
  onApplyEnvironment,
  onDeleteEnvironment,
  onClearEnvironment,
}) => {
  const [prompt, setPrompt] = useState(
    activeEnvironment?.prompt ?? ENVIRONMENT_STARTER_PROMPTS[0].prompt
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const isSelectedProviderReady = (): { ready: boolean; note: string } => {
    if (!providerStatus) return { ready: true, note: 'Checking server providers...' };
    if (selectedProvider === 'auto') {
      const rec = providerStatus.recommendedProvider;
      return {
        ready: Boolean(rec),
        note: rec
          ? `Active auto route: ${rec.toUpperCase()}`
          : 'No live provider key detected (deterministic fallback active)',
      };
    }
    if (selectedProvider === 'gemini') {
      return providerStatus.geminiReady
        ? { ready: true, note: `Gemini API ready (${providerStatus.geminiModel})` }
        : { ready: false, note: 'Add GEMINI_API_KEY in Settings > Secrets' };
    }
    if (selectedProvider === 'openai') {
      return providerStatus.openaiReady
        ? { ready: true, note: `OpenAI API ready (${providerStatus.openaiModel})` }
        : { ready: false, note: 'Add OPENAI_API_KEY in Settings > Secrets' };
    }
    if (selectedProvider === 'anthropic') {
      return providerStatus.anthropicReady
        ? { ready: true, note: `Anthropic API ready (${providerStatus.anthropicModel})` }
        : { ready: false, note: 'Add ANTHROPIC_API_KEY in Settings > Secrets' };
    }
    const cliAvailable = providerStatus.agentClisAvailable.includes(selectedCliTool);
    return cliAvailable
      ? { ready: true, note: `${selectedCliTool} CLI detected on PATH` }
      : {
          ready: false,
          note: `${selectedCliTool} CLI not installed on this container (auto-fallback available)`,
        };
  };

  const readiness = isSelectedProviderReady();

  const handleGenerate = async () => {
    const trimmed = prompt.trim();
    if (trimmed.length < 4) {
      setErrorMsg('Describe the 3D voxel environment in at least 4 characters.');
      return;
    }
    setIsGenerating(true);
    setErrorMsg(null);
    setStatusMsg('Generating custom 3D voxel palette, terrain & lighting...');
    try {
      const res = await fetch('/api/ai/environment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: trimmed,
          provider: selectedProvider,
          cliTool: selectedCliTool,
        }),
      });
      const data = (await res.json()) as {
        environment?: CustomEnvironmentSpec;
        providerUsed?: string;
        fallbackUsed?: boolean;
        error?: string;
      };
      if (!res.ok || !data.environment) {
        setErrorMsg(data.error || 'Failed to generate custom environment.');
        setStatusMsg(null);
        return;
      }
      onApplyEnvironment(data.environment);
      setStatusMsg(
        `Applied "${data.environment.name}" via ${data.providerUsed ?? selectedProvider}${
          data.fallbackUsed ? ' (deterministic fallback)' : ''
        }.`
      );
    } catch (err) {
      setErrorMsg(
        `Environment request failed: ${err instanceof Error ? err.message : 'Network error'}`
      );
      setStatusMsg(null);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="custom-env-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-lg border border-white/15 bg-[#121620] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 bg-[#0F1219] px-4 py-3">
          <div>
            <h2 id="custom-env-modal-title" className="text-sm font-bold text-white">
              Custom 3D Environment Generator
            </h2>
            <p className="text-[11px] text-slate-400">
              Prompt custom terrain textures, foliage, cliffs, water, sky, and lighting live in 3D.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Custom Environment Modal"
            className="flex h-7 w-7 items-center justify-center rounded border border-white/10 bg-[#181D29] text-slate-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {/* Provider & Agent CLI Route Selector */}
          <div className="rounded-md border border-white/10 bg-[#161B26] p-3 space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor="env-provider-select"
                  className="block text-[10px] font-medium text-slate-400 mb-1"
                >
                  AI Provider / Agent CLI
                </label>
                <select
                  id="env-provider-select"
                  data-testid="env-provider-select"
                  value={selectedProvider}
                  onChange={(e) => onChangeProvider(e.target.value as AiProviderId)}
                  className="w-full rounded border border-white/12 bg-[#0F1219] px-2.5 py-1.5 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                >
                  <option value="auto">Auto (Best Configured)</option>
                  <option value="gemini">Google Gemini API</option>
                  <option value="openai">OpenAI-Compatible API</option>
                  <option value="anthropic">Anthropic Claude API</option>
                  <option value="agent_cli">Local Agent CLI</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="env-cli-select"
                  className="block text-[10px] font-medium text-slate-400 mb-1"
                >
                  Agent CLI Tool
                </label>
                <select
                  id="env-cli-select"
                  disabled={selectedProvider !== 'agent_cli'}
                  value={selectedCliTool}
                  onChange={(e) => onChangeCliTool(e.target.value as AgentCliTool)}
                  className="w-full rounded border border-white/12 bg-[#0F1219] px-2.5 py-1.5 text-xs text-slate-100 disabled:opacity-45 focus:border-amber-500 focus:outline-none"
                >
                  <option value="gemini">Gemini CLI</option>
                  <option value="claude">Claude Code CLI</option>
                  <option value="codex">OpenAI Codex CLI</option>
                  <option value="ollama">Ollama Local CLI</option>
                </select>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
              <span className={readiness.ready ? 'text-emerald-400' : 'text-amber-300'}>
                {readiness.note}
              </span>
              <span className="text-slate-500">
                API keys are managed safely in Settings &gt; Secrets
              </span>
            </div>
          </div>

          {/* Prompt Input + Starter Chips */}
          <div className="space-y-2">
            <label htmlFor="custom-env-prompt" className="block text-xs font-semibold text-white">
              Environment Prompt
            </label>
            <textarea
              id="custom-env-prompt"
              data-testid="custom-env-prompt"
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g., Bioluminescent crystal cavern with glowing teal pools, basalt spires, and purple nebula mist..."
              className="w-full rounded-md border border-white/12 bg-[#181D29] p-2.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
            />
            <div className="flex flex-wrap gap-1.5">
              {ENVIRONMENT_STARTER_PROMPTS.map((starter) => (
                <button
                  key={starter.label}
                  type="button"
                  onClick={() => setPrompt(starter.prompt)}
                  className="rounded border border-white/10 bg-[#181D29] px-2 py-1 text-[10px] font-medium text-slate-300 hover:border-amber-500/40 hover:text-amber-200 transition-colors"
                >
                  {starter.label}
                </button>
              ))}
            </div>
          </div>

          {/* Action Row */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isGenerating}
              data-testid="generate-custom-env-btn"
              onClick={handleGenerate}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-md bg-amber-500 px-3 py-2 text-xs font-bold text-[#0B0D12] hover:bg-amber-400 disabled:opacity-60 transition-colors"
            >
              {isGenerating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              <span>
                {isGenerating ? 'Generating 3D Environment...' : 'Generate & Apply 3D Environment'}
              </span>
            </button>
            {activeEnvironment && (
              <button
                type="button"
                onClick={onClearEnvironment}
                className="rounded-md border border-white/12 bg-[#181D29] px-3 py-2 text-xs font-medium text-slate-300 hover:text-white whitespace-nowrap"
              >
                Use Standard Biome
              </button>
            )}
          </div>

          {errorMsg && (
            <p role="alert" className="text-xs text-rose-400">
              {errorMsg}
            </p>
          )}
          {statusMsg && !errorMsg && (
            <p data-testid="custom-env-status" className="text-xs text-emerald-400">
              {statusMsg}
            </p>
          )}

          {/* Active Environment Palette Preview */}
          {activeEnvironment && (
            <div className="rounded-md border border-emerald-500/25 bg-[#151A25] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-white">
                  Active: {activeEnvironment.name}
                </span>
                <span className="font-mono text-[10px] text-emerald-400">
                  {activeEnvironment.weather.replace('_', ' ')} · {activeEnvironment.baseBiome.replace('_', ' ')}
                </span>
              </div>
              <p className="text-[11px] text-slate-300">{activeEnvironment.summary}</p>
              <div className="flex items-center gap-1.5 pt-1">
                {[
                  ['Sky', activeEnvironment.palette.sky],
                  ['Ground', activeEnvironment.palette.groundColors[0]],
                  ['Leaves', activeEnvironment.palette.leaves[0]],
                  ['Ore', activeEnvironment.palette.ore],
                  ['Water', activeEnvironment.palette.water],
                  ['Sun', activeEnvironment.palette.sunColor],
                ].map(([label, hex]) => (
                  <div key={label} className="flex items-center gap-1 text-[10px] text-slate-400">
                    <span
                      className="inline-block h-3.5 w-3.5 rounded border border-white/20"
                      style={{ backgroundColor: hex }}
                      title={`${label}: ${hex}`}
                    />
                    <span>{label}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Saved Custom Environments Library */}
          {savedEnvironments.length > 0 && (
            <div className="space-y-1.5 border-t border-white/10 pt-3">
              <h3 className="text-xs font-semibold text-slate-200">
                Saved Custom Environments ({savedEnvironments.length})
              </h3>
              <div className="divide-y divide-white/10 rounded-md border border-white/10 bg-[#141822]">
                {savedEnvironments.map((env) => {
                  const isCurrent = activeEnvironment?.id === env.id;
                  return (
                    <div
                      key={env.id}
                      className="flex items-center justify-between gap-2 px-3 py-2"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onApplyEnvironment(env);
                          setPrompt(env.prompt);
                        }}
                        className="flex min-w-0 flex-1 items-center gap-2 text-left"
                      >
                        <span
                          className="h-4 w-4 shrink-0 rounded border border-white/20"
                          style={{ backgroundColor: env.palette.sky }}
                        />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-medium text-slate-100">
                            {env.name}
                          </p>
                          <p className="truncate text-[10px] text-slate-400">{env.summary}</p>
                        </div>
                      </button>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {isCurrent && (
                          <span className="flex items-center gap-0.5 font-mono text-[10px] text-emerald-400">
                            <Check className="h-3 w-3" /> Active
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeleteEnvironment(env.id)}
                          aria-label={`Delete ${env.name}`}
                          className="rounded p-1 text-slate-500 hover:bg-white/5 hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
