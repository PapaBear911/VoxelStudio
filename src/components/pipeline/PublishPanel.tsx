import React, { useEffect, useState } from 'react';
import { Send, ShieldAlert, ShieldCheck, Trash2 } from 'lucide-react';
import type {
  PipelineServiceStatus,
  PublishJob,
  VideoCompositionConfig,
} from '../../types/studio';
import type { ReleaseStatus } from '../../types/pipeline';
import { hashCompositionSeed } from '../../engine/remotionCore';

interface PublishPanelProps {
  config: VideoCompositionConfig;
  serviceStatus: PipelineServiceStatus;
  jobs: PublishJob[];
  releaseStatus: ReleaseStatus;
  qualityScore: number;
  blockingFailureCount: number;
  onGoToProduction: () => void;
  onJobsChanged: () => void;
}

export const PublishPanel: React.FC<PublishPanelProps> = ({
  config,
  serviceStatus,
  jobs,
  releaseStatus,
  qualityScore,
  blockingFailureCount,
  onGoToProduction,
  onJobsChanged,
}) => {
  const [title, setTitle] = useState(config.title);
  const [description, setDescription] = useState(
    'Generated deterministically from story code in Voxel Drama Studio (React Three Fiber, Sculta, Remotion, Neural TTS, and Kinetic Captions).'
  );
  const [hashtagsText, setHashtagsText] = useState('#VoxelDrama #Roblox #Minecraft #Shorts #Remotion');
  const [privacy, setPrivacy] = useState<'public' | 'unlisted' | 'private'>('public');
  const [scheduledFor, setScheduledFor] = useState('');
  const [publishTikTok, setPublishTikTok] = useState(true);
  const [publishYouTube, setPublishYouTube] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const isReleaseBlocked = releaseStatus !== 'RELEASE_APPROVED';

  useEffect(() => {
    setTitle(config.title);
  }, [config.title]);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFeedback(null);

    if (isReleaseBlocked) {
      setFormError(
        `Release Gate is ${releaseStatus}. Resolve ${blockingFailureCount} blocking QA issue(s) or approve pending stages in Production before publishing.`
      );
      return;
    }

    if (title.trim().length < 3) {
      setFormError('Please enter a video title (at least 3 characters) before publishing.');
      return;
    }
    if (!publishTikTok && !publishYouTube) {
      setFormError('Select at least one publishing destination (TikTok or YouTube).');
      return;
    }

    const hashtags = hashtagsText
      .split(/[\s,]+/)
      .map((t) => t.trim())
      .filter(Boolean);
    const seedHash = hashCompositionSeed(config);
    const durationSec = Number((config.durationInFrames / config.fps).toFixed(1));

    setSubmitting(true);
    try {
      const requests: Array<Promise<Response>> = [];
      if (publishTikTok) {
        requests.push(
          fetch('/api/publish/tiktok', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              title: title.trim(),
              description: description.trim(),
              hashtags,
              aspectRatio: '9:16',
              privacy,
              scheduledFor: scheduledFor || undefined,
              seedHash,
              durationSec,
            }),
          })
        );
      }
      if (publishYouTube) {
        requests.push(
          fetch('/api/publish/youtube', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              title: title.trim(),
              description: description.trim(),
              hashtags,
              aspectRatio: config.aspectRatio,
              privacy,
              scheduledFor: scheduledFor || undefined,
              seedHash,
              durationSec,
            }),
          })
        );
      }

      const responses = await Promise.all(requests);
      const failed = responses.find((r) => !r.ok);
      if (failed) {
        const errData = await failed.json().catch(() => ({}));
        setFormError(errData.error || 'Publish request failed. Check platform credentials.');
      } else {
        setFeedback(
          `Dispatched ${responses.length} automated publish ${
            responses.length === 1 ? 'job' : 'jobs'
          } (Seed #${seedHash}).`
        );
      }
      onJobsChanged();
    } catch {
      setFormError('Network error while contacting publishing API.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemoveJob = async (jobId: string) => {
    try {
      await fetch(`/api/publish/jobs/${encodeURIComponent(jobId)}`, { method: 'DELETE' });
      onJobsChanged();
    } catch {
      // ignore
    }
  };

  return (
    <div className="flex h-full flex-col overflow-y-auto p-4 space-y-5">
      {/* Strict Release Gate Authorization Banner */}
      <div
        data-testid="publish-release-gate"
        className={`rounded-md border px-3 py-2.5 text-xs space-y-1.5 ${
          releaseStatus === 'RELEASE_APPROVED'
            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
            : releaseStatus === 'RELEASE_PENDING_APPROVAL'
              ? 'border-amber-500/30 bg-amber-500/10 text-amber-200'
              : 'border-rose-500/35 bg-rose-500/10 text-rose-200'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 font-semibold">
            {releaseStatus === 'RELEASE_APPROVED' ? (
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
            ) : (
              <ShieldAlert className="h-4 w-4 text-rose-400" />
            )}
            <span>Release Gate: {releaseStatus}</span>
          </span>
          <span className="font-mono text-[11px] tabular-nums">{qualityScore}/100</span>
        </div>
        {isReleaseBlocked && (
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <span className="text-[11px] opacity-90">
              {blockingFailureCount > 0
                ? `${blockingFailureCount} blocking QA failure(s) must be repaired.`
                : 'Approve held stages in Production.'}
            </span>
            <button
              type="button"
              onClick={onGoToProduction}
              className="rounded bg-white/10 px-2 py-1 text-[11px] font-semibold text-white hover:bg-white/20 shrink-0"
            >
              Fix in Pipeline
            </button>
          </div>
        )}
      </div>

      {/* Automated Publishing Form */}
      <form onSubmit={handlePublish} noValidate className="space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-white">Automated Platform Publishing</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Ship deterministic 9:16 Shorts and 16:9 widescreen videos to TikTok Content Posting API
            and YouTube Data API v3.
          </p>
        </div>

        {/* Clean Unboxed Server API Status Line (Zero Pills, Zero Pulsing Dots) */}
        <div className="rounded-md border border-white/10 bg-[#141822] px-3 py-2 text-[11px] text-slate-300 space-y-1">
          <div className="flex items-center justify-between">
            <span>TikTok API v2</span>
            <span className={serviceStatus.tiktokConfigured ? 'text-emerald-400' : 'text-slate-400'}>
              {serviceStatus.tiktokConfigured ? 'Live Token Connected' : 'Validated Sandbox'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span>YouTube Data API v3</span>
            <span className={serviceStatus.youtubeConfigured ? 'text-emerald-400' : 'text-slate-400'}>
              {serviceStatus.youtubeConfigured ? 'Live Token Connected' : 'Validated Sandbox'}
            </span>
          </div>
        </div>

        {/* Destinations */}
        <fieldset className="space-y-2">
          <legend className="text-xs font-medium text-slate-300 mb-1">Target Platforms</legend>
          <div className="grid grid-cols-2 gap-2">
            <label className="flex items-center gap-2 rounded-md border border-white/10 bg-[#181D29] px-3 py-2 text-xs text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={publishTikTok}
                onChange={(e) => setPublishTikTok(e.target.checked)}
                className="h-3.5 w-3.5 accent-amber-500"
              />
              <span>TikTok (9:16)</span>
            </label>
            <label className="flex items-center gap-2 rounded-md border border-white/10 bg-[#181D29] px-3 py-2 text-xs text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={publishYouTube}
                onChange={(e) => setPublishYouTube(e.target.checked)}
                className="h-3.5 w-3.5 accent-amber-500"
              />
              <span>
                {config.aspectRatio === '9:16' ? 'YouTube Shorts' : 'YouTube 16:9'}
              </span>
            </label>
          </div>
        </fieldset>

        <div>
          <label htmlFor="publish-title" className="block text-xs font-medium text-slate-300 mb-1.5">
            Video Title
          </label>
          <input
            id="publish-title"
            type="text"
            value={title}
            onChange={(e) => {
              setFormError(null);
              setTitle(e.target.value);
            }}
            placeholder="Enter hook title for TikTok & YouTube Shorts"
            className="w-full rounded-md border border-white/12 bg-[#181D29] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="publish-desc" className="block text-xs font-medium text-slate-300 mb-1.5">
            Caption / Description
          </label>
          <textarea
            id="publish-desc"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-md border border-white/12 bg-[#181D29] p-2.5 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="publish-tags" className="block text-xs font-medium text-slate-300 mb-1.5">
              Hashtags
            </label>
            <input
              id="publish-tags"
              type="text"
              value={hashtagsText}
              onChange={(e) => setHashtagsText(e.target.value)}
              className="w-full rounded-md border border-white/12 bg-[#181D29] px-2.5 py-2 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="publish-privacy" className="block text-xs font-medium text-slate-300 mb-1.5">
              Visibility
            </label>
            <select
              id="publish-privacy"
              value={privacy}
              onChange={(e) => setPrivacy(e.target.value as 'public' | 'unlisted' | 'private')}
              className="w-full rounded-md border border-white/12 bg-[#181D29] px-2.5 py-2 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
            >
              <option value="public">Public</option>
              <option value="unlisted">Unlisted / Friends</option>
              <option value="private">Private Draft</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="publish-schedule" className="block text-xs font-medium text-slate-300 mb-1.5">
            Schedule Auto-Post (Optional)
          </label>
          <input
            id="publish-schedule"
            type="datetime-local"
            value={scheduledFor}
            onChange={(e) => setScheduledFor(e.target.value)}
            className="w-full rounded-md border border-white/12 bg-[#181D29] px-3 py-2 font-mono text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
          />
        </div>

        {formError && (
          <p role="alert" className="text-xs font-medium text-rose-400">
            {formError}
          </p>
        )}
        {feedback && <p className="text-xs font-medium text-emerald-400">{feedback}</p>}

        <button
          type="submit"
          disabled={submitting || isReleaseBlocked}
          data-testid="publish-submit-btn"
          className="flex w-full items-center justify-center gap-2 rounded-md bg-amber-500 px-4 py-2.5 text-xs font-bold text-[#0B0D12] hover:bg-amber-400 disabled:opacity-40 transition-colors whitespace-nowrap"
        >
          <Send className="h-3.5 w-3.5" />
          <span>
            {submitting
              ? 'Dispatching...'
              : isReleaseBlocked
                ? `Blocked (${releaseStatus})`
                : 'Publish to Selected Platforms'}
          </span>
        </button>
      </form>

      {/* Live Dispatch Queue */}
      <div className="border-t border-white/10 pt-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-slate-200">
            Automated Dispatch Queue ({jobs.length})
          </h3>
          <span className="font-mono text-[11px] text-slate-400 tabular-nums">Server Synced</span>
        </div>

        {jobs.length === 0 ? (
          <p className="rounded-md border border-dashed border-white/10 bg-[#141822] px-3 py-4 text-center text-xs text-slate-400">
            No publish jobs in queue yet.
          </p>
        ) : (
          <div className="space-y-2" data-testid="publish-queue-list">
            {jobs.map((job) => (
              <article
                key={job.id}
                className="rounded-md border border-white/10 bg-[#161B26] p-3 space-y-1.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="truncate text-xs font-semibold text-white">{job.title}</h4>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-slate-400 tabular-nums">
                      <span>
                        {job.platform === 'tiktok'
                          ? 'TikTok'
                          : job.platform === 'youtube_shorts'
                            ? 'YouTube Shorts'
                            : 'YouTube 16:9'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{job.aspectRatio}</span>
                      <span aria-hidden="true">·</span>
                      <span>Seed {job.seedHash}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          job.status === 'published'
                            ? 'text-emerald-400'
                            : job.status === 'failed'
                              ? 'text-rose-400'
                              : 'text-amber-300'
                        }
                      >
                        {job.status === 'published'
                          ? 'Published'
                          : job.status === 'failed'
                            ? 'Failed'
                            : 'Queued Sandbox'}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveJob(job.id)}
                    aria-label={`Remove publish job ${job.title}`}
                    className="rounded p-1 text-slate-500 hover:bg-white/10 hover:text-rose-400 transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="text-[11px] leading-relaxed text-slate-400">{job.message}</p>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
